import { desc, eq, and } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assessments, notifications, predictionResults, reminders } from "@/db/schema";
import { handler, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { activity } from "@/lib/audit";
import { ensureSeed } from "@/lib/seed";
import { assessmentSchema } from "@/ml/features";
import { runPrediction } from "@/ml/predict";

/** Schema for client-side heuristic assessments (non-diabetes diseases). */
const heuristicSchema = z.object({
  disease: z.enum(["heart", "kidney", "lung"]),
  inputs: z.record(z.unknown()),
  clientProbability: z.number().min(0).max(1),
  clientRiskCategory: z.enum(["low", "moderate", "high"]),
});

export const GET = handler(async () => {
  const me = await requireUser();
  const rows = await db
    .select({ a: assessments, r: predictionResults })
    .from(assessments)
    .innerJoin(predictionResults, eq(predictionResults.assessmentId, assessments.id))
    .where(eq(assessments.userId, me.id))
    .orderBy(desc(assessments.createdAt));
  return {
    items: rows.map(({ a, r }) => ({
      id: a.id,
      createdAt: a.createdAt,
      inputs: a.inputs,
      modelVersion: a.modelVersion,
      disease: a.disease,
      result: r,
    })),
  };
});

export const POST = handler(async (req) => {
  const me = await requireUser();
  await ensureSeed();

  const raw = await readJson(req);

  // Detect if this is a heuristic (non-diabetes) submission
  const isHeuristic = raw && typeof raw === "object" && "disease" in (raw as object) && (raw as Record<string, unknown>).disease !== "diabetes";

  if (isHeuristic) {
    // Non-diabetes: store heuristic values, skip the ML model
    const input = heuristicSchema.parse(raw);
    const [a] = await db
      .insert(assessments)
      .values({
        userId: me.id,
        disease: input.disease,
        inputs: input.inputs as Record<string, unknown>,
        modelVersion: "heuristic-v1",
      })
      .returning();
    const [r] = await db
      .insert(predictionResults)
      .values({
        assessmentId: a.id,
        probability: input.clientProbability,
        rawScore: input.clientProbability,
        predictedLabel: input.clientProbability >= 0.5 ? 1 : 0,
        riskCategory: input.clientRiskCategory,
        modelName: `${input.disease}-heuristic`,
        contributions: [],
        imputedFields: [],
      })
      .returning();
    await db.insert(notifications).values({
      userId: me.id,
      kind: "assessment_done",
      level: "info",
      data: { id: a.id, category: input.clientRiskCategory, disease: input.disease },
    });
    await activity(me.id, "assessment");
    // follow-up reminder (only one pending assessment reminder at a time)
    const [pending] = await db
      .select()
      .from(reminders)
      .where(and(eq(reminders.userId, me.id), eq(reminders.kind, "assessment"), eq(reminders.done, false)));
    if (!pending) {
      const due = new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10);
      await db.insert(reminders).values({ userId: me.id, title: "reminderRetake", kind: "assessment", dueOn: due });
    }
    return { id: a.id, createdAt: a.createdAt, inputs: a.inputs, modelVersion: a.modelVersion, disease: a.disease, result: r };
  }

  // Diabetes: original ML-model path
  const input = assessmentSchema.parse(raw);
  const p = runPrediction(input);
  const [a] = await db
    .insert(assessments)
    .values({ userId: me.id, disease: "diabetes", inputs: input, modelVersion: p.modelVersion })
    .returning();
  const [r] = await db
    .insert(predictionResults)
    .values({
      assessmentId: a.id,
      probability: p.probability,
      rawScore: p.rawScore,
      predictedLabel: p.predictedLabel,
      riskCategory: p.category,
      modelName: p.modelName,
      contributions: p.contributions,
      imputedFields: p.imputedFields,
    })
    .returning();
  await db.insert(notifications).values({
    userId: me.id,
    kind: "assessment_done",
    level: "info",
    data: { id: a.id, category: p.category },
  });
  await activity(me.id, "assessment");
  const [pending] = await db
    .select()
    .from(reminders)
    .where(and(eq(reminders.userId, me.id), eq(reminders.kind, "assessment"), eq(reminders.done, false)));
  if (!pending) {
    const due = new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10);
    await db.insert(reminders).values({ userId: me.id, title: "reminderRetake", kind: "assessment", dueOn: due });
  }
  return { id: a.id, createdAt: a.createdAt, inputs: a.inputs, modelVersion: a.modelVersion, disease: "diabetes", result: r };
});
