import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bookmarks } from "@/db/schema";
import { handler, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";

export const POST = handler(async (req) => {
  const me = await requireUser();
  const { resourceId } = z.object({ resourceId: z.string().uuid() }).parse(await readJson(req));
  const existing = await db.select().from(bookmarks).where(and(eq(bookmarks.userId, me.id), eq(bookmarks.resourceId, resourceId)));
  if (existing.length) {
    await db.delete(bookmarks).where(and(eq(bookmarks.userId, me.id), eq(bookmarks.resourceId, resourceId)));
    return { bookmarked: false };
  }
  await db.insert(bookmarks).values({ userId: me.id, resourceId });
  return { bookmarked: true };
});
