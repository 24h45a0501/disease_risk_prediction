import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assessments, predictionResults, profiles, users } from "@/db/schema";
import { ApiError, handler } from "@/lib/api";
import { requireStaff } from "@/lib/auth";

type P = { params: Promise<{ id: string }> };

/** Patient screening history for the clinician console (staff only). */
export const GET = handler<P>(async (_req, { params }) => {
  await requireStaff();
  const { id } = await params;
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) throw new ApiError(404, "not_found");

  const [row] = await db
    .select({ u: users, p: profiles })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.id, id))
    .limit(1);
  if (!row || row.u.role !== "user") throw new ApiError(404, "not_found");

  const history = await db
    .select({ a: assessments, r: predictionResults })
    .from(assessments)
    .innerJoin(predictionResults, eq(predictionResults.assessmentId, assessments.id))
    .where(eq(assessments.userId, id))
    .orderBy(desc(assessments.createdAt))
    .limit(200);

  return {
    patient: {
      id: row.u.id,
      email: row.u.email,
      status: row.u.status,
      fullName: row.p?.fullName ?? row.u.email,
      dateOfBirth: row.p?.dateOfBirth ?? null,
      gender: row.p?.gender ?? null,
      heightCm: row.p?.heightCm ?? null,
      weightKg: row.p?.weightKg ?? null,
      conditions: row.p?.conditions ?? null,
    },
    items: history.map(({ a, r }) => ({
      id: a.id,
      createdAt: a.createdAt,
      modelVersion: a.modelVersion,
      inputs: a.inputs,
      result: {
        probability: r.probability,
        riskCategory: r.riskCategory,
        predictedLabel: r.predictedLabel,
        modelName: r.modelName,
        contributions: r.contributions,
        imputedFields: r.imputedFields,
      },
    })),
  };
});
