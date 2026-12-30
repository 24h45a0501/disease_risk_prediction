import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reminders } from "@/db/schema";
import { handler, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";

export const GET = handler(async () => {
  const me = await requireUser();
  const items = await db.select().from(reminders).where(eq(reminders.userId, me.id)).orderBy(asc(reminders.done), asc(reminders.dueOn));
  return { items };
});

export const POST = handler(async (req) => {
  const me = await requireUser();
  const body = z
    .object({
      title: z.string().trim().min(2, { error: "required" }).max(160),
      dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "required" }),
      kind: z.enum(["followup", "custom"]).default("custom"),
    })
    .parse(await readJson(req));
  const [r] = await db.insert(reminders).values({ userId: me.id, ...body }).returning();
  return r;
});

export const PATCH = handler(async (req) => {
  const me = await requireUser();
  const { id, done } = z.object({ id: z.string().uuid(), done: z.boolean() }).parse(await readJson(req));
  await db.update(reminders).set({ done }).where(and(eq(reminders.id, id), eq(reminders.userId, me.id)));
  return { ok: true };
});

export const DELETE = handler(async (req) => {
  const me = await requireUser();
  const { id } = z.object({ id: z.string().uuid() }).parse(await readJson(req));
  await db.delete(reminders).where(and(eq(reminders.id, id), eq(reminders.userId, me.id)));
  return { ok: true };
});
