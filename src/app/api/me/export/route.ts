import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  appointmentRequests, assessments, bookmarks, chatMessages, chatSessions, consultationNotes, notifications,
  predictionResults, profiles, reminders, userPreferences,
} from "@/db/schema";
import { handler } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

/** Personal data export (GDPR-style portability). Only the signed-in user's own records. */
export const GET = handler(async () => {
  const me = await requireUser();
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, me.id));
  const [prefs] = await db.select().from(userPreferences).where(eq(userPreferences.userId, me.id));
  const a = await db.select().from(assessments).where(eq(assessments.userId, me.id));
  const results = a.length ? await db.select().from(predictionResults).where(inArray(predictionResults.assessmentId, a.map((x) => x.id))) : [];
  const sessions = await db.select().from(chatSessions).where(eq(chatSessions.userId, me.id));
  const messages = sessions.length ? await db.select().from(chatMessages).where(inArray(chatMessages.sessionId, sessions.map((s) => s.id))) : [];
  const data = {
    exportedAt: new Date().toISOString(),
    account: { id: me.id, email: me.email, role: me.role, emailVerified: me.emailVerified },
    profile: { ...profile, avatarUrl: profile?.avatarUrl ? "[image omitted]" : null },
    preferences: prefs,
    assessments: a.map((x) => ({ ...x, result: results.find((r) => r.assessmentId === x.id) ?? null })),
    chat: sessions.map((s) => ({ ...s, messages: messages.filter((m) => m.sessionId === s.id) })),
    notifications: await db.select().from(notifications).where(eq(notifications.userId, me.id)),
    reminders: await db.select().from(reminders).where(eq(reminders.userId, me.id)),
    consultationNotes: await db.select().from(consultationNotes).where(eq(consultationNotes.userId, me.id)),
    appointmentRequests: await db.select().from(appointmentRequests).where(eq(appointmentRequests.userId, me.id)),
    bookmarks: await db.select().from(bookmarks).where(eq(bookmarks.userId, me.id)),
  };
  await audit({ id: me.id, email: me.email }, "user.export_data", { type: "user", id: me.id });
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="healthai-my-data.json"' },
  });
});
