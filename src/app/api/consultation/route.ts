import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { appointmentRequests, consultationNotes } from "@/db/schema";
import { handler, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const GET = handler(async () => {
  const me = await requireUser();
  const notes = await db.select().from(consultationNotes).where(eq(consultationNotes.userId, me.id)).orderBy(desc(consultationNotes.createdAt));
  const appointments = await db.select().from(appointmentRequests).where(eq(appointmentRequests.userId, me.id)).orderBy(desc(appointmentRequests.createdAt));
  return { notes, appointments };
});

export const POST = handler(async (req) => {
  const me = await requireUser();
  const body = z
    .discriminatedUnion("type", [
      z.object({ type: z.literal("note"), content: z.string().trim().min(1, { error: "required" }).max(4000) }),
      z.object({
        type: z.literal("appointment"),
        preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "required" }).refine((d) => d >= new Date().toISOString().slice(0, 10), { error: "past_date" }),
        mode: z.enum(["video", "in_person", "phone"]),
        reason: z.string().trim().min(5, { error: "required" }).max(1000),
      }),
    ])
    .parse(await readJson(req));
  if (body.type === "note") {
    const [n] = await db.insert(consultationNotes).values({ userId: me.id, content: body.content }).returning();
    return n;
  }
  // Recorded as a request only; no live scheduling/video provider is connected yet.
  const [a] = await db.insert(appointmentRequests).values({ userId: me.id, preferredDate: body.preferredDate, mode: body.mode, reason: body.reason }).returning();
  await audit({ id: me.id, email: me.email }, "appointment.requested", { type: "appointment", id: a.id });
  return a;
});

export const DELETE = handler(async (req) => {
  const me = await requireUser();
  const { id, type } = z.object({ id: z.string().uuid(), type: z.enum(["note", "appointment"]) }).parse(await readJson(req));
  if (type === "note") await db.delete(consultationNotes).where(and(eq(consultationNotes.id, id), eq(consultationNotes.userId, me.id)));
  else await db.delete(appointmentRequests).where(and(eq(appointmentRequests.id, id), eq(appointmentRequests.userId, me.id)));
  return { ok: true };
});
