import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles, users } from "@/db/schema";
import { ApiError } from "@/lib/api";

export const SESSION_COOKIE = "healthai_session";

/* ---------- password hashing (scrypt, per-user salt) ---------- */
export function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string) {
  const [alg, saltHex, hashHex] = stored.split("$");
  if (alg !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(expected, actual);
}

export function sha256(v: string) {
  return createHash("sha256").update(v).digest("hex");
}
export function newToken() {
  return randomBytes(32).toString("hex");
}

/* ---------- sessions (signed JWT in an httpOnly cookie) ---------- */
function secret() {
  const g = globalThis as typeof globalThis & { __healthaiSecret?: string };
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 16) return new TextEncoder().encode(s);
  if (!g.__healthaiSecret) {
    console.warn("[auth] AUTH_SECRET missing or too short — using a random per-process secret (sessions reset on restart).");
    g.__healthaiSecret = randomBytes(32).toString("hex");
  }
  return new TextEncoder().encode(g.__healthaiSecret);
}

/**
 * Creates the session cookie. When the app is served over HTTPS (e.g. the preview
 * proxy, possibly inside an iframe) the cookie must be SameSite=None + Secure,
 * otherwise browsers treat it as a blocked third-party cookie and the session is
 * never stored — login then appears to "do nothing".
 */
export async function createSession(userId: string, remember: boolean, req?: Request) {
  const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 8;
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${maxAge}s`)
    .sign(secret());
  const proto = req?.headers.get("x-forwarded-proto") ?? (req?.headers.get("host")?.startsWith("localhost") ? "http" : "https");
  const https = process.env.COOKIE_SECURE === "true" || proto === "https";
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: https ? "none" : "lax",
    secure: https,
    path: "/",
    ...(remember ? { maxAge } : {}),
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export type SessionUser = {
  id: string;
  email: string;
  role: string;
  status: string;
  emailVerified: boolean;
  profile: typeof profiles.$inferSelect | null;
};

/** Returns the signed-in user, or null. Always re-checks the DB so suspended/deleted accounts lose access. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    const [row] = await db
      .select({ u: users, p: profiles })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(eq(users.id, payload.sub))
      .limit(1);
    if (!row || row.u.status !== "active") return null;
    return {
      id: row.u.id,
      email: row.u.email,
      role: row.u.role,
      status: row.u.status,
      emailVerified: row.u.emailVerified,
      profile: row.p,
    };
  } catch {
    return null;
  }
}

export async function requireUser() {
  const u = await getSessionUser();
  if (!u) throw new ApiError(401, "unauthorized");
  return u;
}

/** Doctors and administrators both staff-level access to the clinician console. */
export async function requireStaff() {
  const u = await requireUser();
  if (u.role !== "doctor" && u.role !== "admin") throw new ApiError(403, "forbidden");
  return u;
}

export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== "admin") throw new ApiError(403, "forbidden");
  return u;
}


/* ---------- tiny in-memory rate limiter ---------- */
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) {
    hits.set(key, arr);
    throw new ApiError(429, "rate_limited");
  }
  arr.push(now);
  hits.set(key, arr);
}
