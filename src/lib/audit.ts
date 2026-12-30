import { db } from "@/db";
import { activityEvents, auditLogs } from "@/db/schema";

export async function audit(
  actor: { id: string; email: string } | null,
  action: string,
  target?: { type?: string; id?: string },
  meta?: Record<string, unknown>,
) {
  await db.insert(auditLogs).values({
    actorId: actor?.id ?? null,
    actorEmail: actor?.email ?? null,
    action,
    targetType: target?.type,
    targetId: target?.id,
    meta: meta ?? null,
  });
}

export async function activity(userId: string, kind: string) {
  await db.insert(activityEvents).values({ userId, kind });
}
