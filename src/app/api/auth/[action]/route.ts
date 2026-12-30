import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { authTokens, notifications, profiles, userPreferences, users } from "@/db/schema";
import { ApiError, baseUrl, handler, readJson } from "@/lib/api";
import {
  createSession, destroySession, getSessionUser, hashPassword, newToken, rateLimit, requireUser, sha256, verifyPassword,
} from "@/lib/auth";
import { audit, activity } from "@/lib/audit";
import { devLinksAllowed, emailConfigured, mailTemplate, sendMail } from "@/lib/email";

const password = z
  .string({ error: "required" })
  .min(8, { error: "weak_password" })
  .max(128, { error: "weak_password" })
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), { error: "weak_password" });

const registerSchema = z
  .object({
    fullName: z.string({ error: "required" }).trim().min(2, { error: "required" }).max(120),
    email: z.string({ error: "required" }).trim().toLowerCase().email({ error: "invalid_email" }).max(255),
    password,
    confirmPassword: z.string({ error: "required" }),
    dateOfBirth: z
      .string({ error: "required" })
      .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "required" })
      .refine((d) => {
        const age = (Date.now() - new Date(d).getTime()) / 31557600000;
        return age >= 13 && age <= 120;
      }, { error: "invalid_dob" }),
    gender: z.enum(["female", "male", "other"]).optional().nullable(),
    language: z.enum(["en", "te"]).default("en"),
    consent: z.literal(true, { error: "consent_required" }),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], error: "password_mismatch" });

async function issueToken(userId: string, type: "verify" | "reset") {
  await db.delete(authTokens).where(and(eq(authTokens.userId, userId), eq(authTokens.type, type)));
  const token = newToken();
  await db.insert(authTokens).values({
    userId,
    type,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + (type === "verify" ? 24 : 1) * 3600 * 1000),
  });
  return token;
}

async function sendVerification(req: Request, userId: string, email: string, lang: string) {
  const token = await issueToken(userId, "verify");
  const link = `${baseUrl(req)}/verify-email?token=${token}`;
  const te = lang === "te";
  const m = mailTemplate(
    te ? "మీ ఇమెయిల్‌ను నిర్ధారించండి" : "Verify your email",
    te ? "HealthAI ఖాతాను సక్రియం చేయడానికి క్రింది బటన్ నొక్కండి. లింక్ 24 గంటలు చెల్లుతుంది." : "Click the button below to verify your HealthAI account. This link is valid for 24 hours.",
    link,
    te ? "ఇమెయిల్ నిర్ధారించండి" : "Verify email",
  );
  const sent = await sendMail(email, te ? "HealthAI ఇమెయిల్ నిర్ధారణ" : "Verify your HealthAI email", m.html, m.text);
  return { sent, devLink: devLinksAllowed() ? link : undefined };
}

export const POST = handler<{ params: Promise<{ action: string }> }>(async (req, { params }) => {
  const { action } = await params;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";

  switch (action) {
    case "register": {
      rateLimit(`reg:${ip}`, 10, 3600_000);
      const body = registerSchema.parse(await readJson(req));
      const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, body.email));
      if (exists) throw new ApiError(409, "email_taken", { email: "email_taken" });
      const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      const [u] = await db
        .insert(users)
        .values({ email: body.email, passwordHash: hashPassword(body.password), role: adminEmail && adminEmail === body.email ? "admin" : "user" })
        .returning();
      await db.insert(profiles).values({
        userId: u.id, fullName: body.fullName, dateOfBirth: body.dateOfBirth, gender: body.gender ?? null,
        language: body.language, consentAcceptedAt: new Date(),
      });
      await db.insert(userPreferences).values({ userId: u.id });
      await db.insert(notifications).values([
        { userId: u.id, kind: "welcome", level: "info" },
        { userId: u.id, kind: "safety", level: "safety", essential: true },
      ]);
      await audit({ id: u.id, email: u.email }, "user.register", { type: "user", id: u.id });
      const v = await sendVerification(req, u.id, u.email, body.language);
      const verificationRequired = emailConfigured();
      if (!verificationRequired) await createSession(u.id, true, req);
      return { ok: true, verificationRequired, emailSent: v.sent, devLink: v.devLink, language: body.language };
    }

    case "login": {
      const body = z
        .object({ email: z.string().trim().toLowerCase().email({ error: "invalid_email" }), password: z.string().min(1, { error: "required" }), remember: z.boolean().optional() })
        .parse(await readJson(req));
      rateLimit(`login:${ip}:${body.email}`, 8, 15 * 60_000);
      const [u] = await db.select().from(users).where(eq(users.email, body.email));
      if (!u || !verifyPassword(body.password, u.passwordHash)) throw new ApiError(401, "invalid_credentials");
      if (u.status !== "active") throw new ApiError(403, "account_suspended");
      if (emailConfigured() && !u.emailVerified) throw new ApiError(403, "email_not_verified");
      await createSession(u.id, body.remember ?? false, req);
      await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, u.id));
      await activity(u.id, "login");
      const [p] = await db.select().from(profiles).where(eq(profiles.userId, u.id));
      return { ok: true, role: u.role, language: p?.language ?? "en" };
    }

    case "logout": {
      await destroySession();
      return { ok: true };
    }

    case "verify": {
      const { token } = z.object({ token: z.string().min(10) }).parse(await readJson(req));
      const [t] = await db
        .select()
        .from(authTokens)
        .where(and(eq(authTokens.tokenHash, sha256(token)), eq(authTokens.type, "verify"), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())));
      if (!t) throw new ApiError(400, "token_invalid");
      await db.update(users).set({ emailVerified: true }).where(eq(users.id, t.userId));
      await db.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, t.id));
      return { ok: true };
    }

    case "resend": {
      const { email } = z.object({ email: z.string().trim().toLowerCase().email({ error: "invalid_email" }) }).parse(await readJson(req));
      rateLimit(`resend:${ip}:${email}`, 3, 15 * 60_000);
      const [u] = await db.select().from(users).where(eq(users.email, email));
      let devLink: string | undefined;
      if (u && !u.emailVerified) {
        const [p] = await db.select().from(profiles).where(eq(profiles.userId, u.id));
        devLink = (await sendVerification(req, u.id, u.email, p?.language ?? "en")).devLink;
      }
      // Same response whether or not the account exists (avoids account enumeration).
      return { ok: true, devLink };
    }

    case "forgot": {
      const { email } = z.object({ email: z.string().trim().toLowerCase().email({ error: "invalid_email" }) }).parse(await readJson(req));
      rateLimit(`forgot:${ip}:${email}`, 3, 15 * 60_000);
      const [u] = await db.select().from(users).where(eq(users.email, email));
      let devLink: string | undefined;
      if (u && u.status === "active") {
        const [p] = await db.select().from(profiles).where(eq(profiles.userId, u.id));
        const te = p?.language === "te";
        const token = await issueToken(u.id, "reset");
        const link = `${baseUrl(req)}/reset-password?token=${token}`;
        const m = mailTemplate(
          te ? "పాస్‌వర్డ్ రీసెట్" : "Reset your password",
          te ? "మీ పాస్‌వర్డ్ రీసెట్ చేయడానికి క్రింది బటన్ నొక్కండి. లింక్ 1 గంట మాత్రమే చెల్లుతుంది. మీరు అడగకపోతే ఈ ఇమెయిల్‌ను విస్మరించండి." : "Click the button below to reset your password. The link is valid for 1 hour. If you did not request this, ignore this email.",
          link,
          te ? "పాస్‌వర్డ్ రీసెట్ చేయండి" : "Reset password",
        );
        await sendMail(u.email, te ? "HealthAI పాస్‌వర్డ్ రీసెట్" : "Reset your HealthAI password", m.html, m.text);
        if (devLinksAllowed()) devLink = link;
        await audit({ id: u.id, email: u.email }, "auth.password_reset_requested", { type: "user", id: u.id });
      }
      return { ok: true, devLink };
    }

    case "reset": {
      const body = z
        .object({ token: z.string().min(10), password, confirmPassword: z.string() })
        .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], error: "password_mismatch" })
        .parse(await readJson(req));
      const [t] = await db
        .select()
        .from(authTokens)
        .where(and(eq(authTokens.tokenHash, sha256(body.token)), eq(authTokens.type, "reset"), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())));
      if (!t) throw new ApiError(400, "token_invalid");
      await db.update(users).set({ passwordHash: hashPassword(body.password) }).where(eq(users.id, t.userId));
      await db.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, t.id));
      await audit(null, "auth.password_reset_completed", { type: "user", id: t.userId });
      return { ok: true };
    }

    case "change-password": {
      const me = await requireUser();
      const body = z
        .object({ currentPassword: z.string().min(1, { error: "required" }), password, confirmPassword: z.string() })
        .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], error: "password_mismatch" })
        .parse(await readJson(req));
      const [u] = await db.select().from(users).where(eq(users.id, me.id));
      if (!verifyPassword(body.currentPassword, u.passwordHash)) throw new ApiError(400, "validation", { currentPassword: "invalid_credentials" });
      await db.update(users).set({ passwordHash: hashPassword(body.password) }).where(eq(users.id, me.id));
      await audit({ id: me.id, email: me.email }, "auth.password_changed", { type: "user", id: me.id });
      return { ok: true };
    }

    default:
      throw new ApiError(404, "not_found");
  }
});

export const GET = handler(async () => {
  const u = await getSessionUser();
  return { authenticated: Boolean(u) };
});
