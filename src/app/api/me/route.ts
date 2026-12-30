import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications, profiles, userPreferences, users } from "@/db/schema";
import { ApiError, handler, readJson } from "@/lib/api";
import { destroySession, requireUser, verifyPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { emailConfigured } from "@/lib/email";

async function loadPrefs(userId: string) {
  let [prefs] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId));
  if (!prefs) [prefs] = await db.insert(userPreferences).values({ userId }).returning();
  return prefs;
}

export const GET = handler(async () => {
  const me = await requireUser();
  const prefs = await loadPrefs(me.id);
  const [{ unread }] = await db
    .select({ unread: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, me.id), eq(notifications.read, false)));
  return {
    user: { id: me.id, email: me.email, role: me.role, emailVerified: me.emailVerified },
    profile: me.profile,
    prefs,
    unread,
    emailConfigured: emailConfigured(),
  };
});

const optionalNum = (min: number, max: number) => z.number({ error: "invalid" }).min(min, { error: "min" }).max(max, { error: "max" }).nullable().optional();

const patchSchema = z.object({
  profile: z
    .object({
      fullName: z.string().trim().min(2, { error: "required" }).max(120).optional(),
      dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "required" }).optional(),
      gender: z.enum(["female", "male", "other"]).nullable().optional(),
      language: z.enum(["en", "te"]).optional(),
      phone: z.string().trim().max(32).nullable().optional(),
      heightCm: optionalNum(50, 260),
      weightKg: optionalNum(10, 400),
      conditions: z.string().max(1000).nullable().optional(),
      emergencyContact: z.string().max(160).nullable().optional(),
      avatarUrl: z.string().max(300_000).startsWith("data:image/", { error: "invalid" }).nullable().optional(),
    })
    .optional(),
  prefs: z
    .object({
      largeText: z.boolean().optional(),
      highContrast: z.boolean().optional(),
      notifyAssessment: z.boolean().optional(),
      notifyFollowup: z.boolean().optional(),
      notifyEducation: z.boolean().optional(),
      notifyProfile: z.boolean().optional(),
      reminderIntervalDays: z.number().int().min(7).max(365).optional(),
      allowUsageAnalytics: z.boolean().optional(),
    })
    .optional(),
});

export const PATCH = handler(async (req) => {
  const me = await requireUser();
  const body = patchSchema.parse(await readJson(req));
  if (body.profile && Object.keys(body.profile).length) {
    await db.update(profiles).set(body.profile).where(eq(profiles.userId, me.id));
  }
  if (body.prefs && Object.keys(body.prefs).length) {
    await loadPrefs(me.id);
    await db.update(userPreferences).set(body.prefs).where(eq(userPreferences.userId, me.id));
  }
  return { ok: true };
});

export const DELETE = handler(async (req) => {
  const me = await requireUser();
  const { password } = z.object({ password: z.string().min(1, { error: "required" }) }).parse(await readJson(req));
  const [u] = await db.select().from(users).where(eq(users.id, me.id));
  if (!verifyPassword(password, u.passwordHash)) throw new ApiError(400, "validation", { password: "invalid_credentials" });
  await audit({ id: me.id, email: me.email }, "user.delete_account", { type: "user", id: me.id });
  await db.delete(users).where(eq(users.id, me.id)); // cascades to all personal records
  await destroySession();
  return { ok: true };
});
