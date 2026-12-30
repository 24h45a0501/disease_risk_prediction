import { and, desc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assessments, notifications, userPreferences } from "@/db/schema";
import { handler, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";

/** Creates data-driven notifications (deduplicated) that respect the user's preferences. */
async function sync(me: Awaited<ReturnType<typeof requireUser>>) {
  const [prefs] = await db.select().from(userPreferences).where(eq(userPreferences.userId, me.id));
  if (!prefs) return;
  const weekAgo = new Date(Date.now() - 7 * 86400_000);
  const recent = await db.select().from(notifications).where(and(eq(notifications.userId, me.id), gt(notifications.createdAt, weekAgo)));
  const has = (kind: string) => recent.some((n) => n.kind === kind);
  const p = me.profile;

  if (prefs.notifyProfile && p && (!p.gender || !p.heightCm || !p.weightKg) && !has("profile")) {
    await db.insert(notifications).values({ userId: me.id, kind: "profile", level: "info" });
  }
  const [last] = await db.select().from(assessments).where(eq(assessments.userId, me.id)).orderBy(desc(assessments.createdAt)).limit(1);
  const ageDays = last ? (Date.now() - last.createdAt.getTime()) / 86400_000 : Infinity;
  if (prefs.notifyAssessment && ageDays > prefs.reminderIntervalDays && !has("assessment_reminder")) {
    await db.insert(notifications).values({ userId: me.id, kind: "assessment_reminder", level: "info", data: { never: !last } });
  }
  if (prefs.notifyEducation && last && !has("education")) {
    await db.insert(notifications).values({ userId: me.id, kind: "education", level: "info" });
  }
}

export const GET = handler(async () => {
  const me = await requireUser();
  await sync(me);
  const items = await db.select().from(notifications).where(eq(notifications.userId, me.id)).orderBy(desc(notifications.createdAt)).limit(100);
  return { items };
});

export const PATCH = handler(async (req) => {
  const me = await requireUser();
  const body = z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() }).parse(await readJson(req));
  if (body.all) await db.update(notifications).set({ read: true }).where(eq(notifications.userId, me.id));
  else if (body.id) await db.update(notifications).set({ read: true }).where(and(eq(notifications.id, body.id), eq(notifications.userId, me.id)));
  return { ok: true };
});

export const DELETE = handler(async (req) => {
  const me = await requireUser();
  const { id } = z.object({ id: z.string().uuid() }).parse(await readJson(req));
  // essential safety notifications cannot be deleted
  await db.delete(notifications).where(and(eq(notifications.id, id), eq(notifications.userId, me.id), eq(notifications.essential, false)));
  return { ok: true };
});
