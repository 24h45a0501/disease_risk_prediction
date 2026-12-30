import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { assessments, predictionResults } from "@/db/schema";
import { ApiError, handler } from "@/lib/api";
import { requireUser } from "@/lib/auth";

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export const GET = handler<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const me = await requireUser();
  const { id } = await params;
  if (!isUuid(id)) throw new ApiError(404, "not_found");
  const [row] = await db
    .select({ a: assessments, r: predictionResults })
    .from(assessments)
    .innerJoin(predictionResults, eq(predictionResults.assessmentId, assessments.id))
    .where(and(eq(assessments.id, id), eq(assessments.userId, me.id))); // ownership enforced
  if (!row) throw new ApiError(404, "not_found");
  return { id: row.a.id, createdAt: row.a.createdAt, inputs: row.a.inputs, modelVersion: row.a.modelVersion, result: row.r };
});

export const DELETE = handler<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const me = await requireUser();
  const { id } = await params;
  if (!isUuid(id)) throw new ApiError(404, "not_found");
  const del = await db.delete(assessments).where(and(eq(assessments.id, id), eq(assessments.userId, me.id))).returning({ id: assessments.id });
  if (!del.length) throw new ApiError(404, "not_found");
  return { ok: true };
});
