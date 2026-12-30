import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assessments, bookmarks, healthResources, predictionResults } from "@/db/schema";
import { handler } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export const GET = handler(async () => {
  const me = await requireUser();
  await ensureSeed();
  const items = await db.select().from(healthResources).where(eq(healthResources.published, true)).orderBy(healthResources.category, healthResources.titleEn);
  const marks = await db.select().from(bookmarks).where(eq(bookmarks.userId, me.id));
  const marked = new Set(marks.map((m) => m.resourceId));

  // personalised education from the latest saved assessment
  const [latest] = await db
    .select({ a: assessments, r: predictionResults })
    .from(assessments)
    .innerJoin(predictionResults, eq(predictionResults.assessmentId, assessments.id))
    .where(eq(assessments.userId, me.id))
    .orderBy(desc(assessments.createdAt))
    .limit(1);
  const tags = new Set<string>();
  if (latest) {
    const inputs = latest.a.inputs as Record<string, number | undefined>;
    for (const c of latest.r.contributions as { key: string; contribution: number }[]) if (c.contribution > 0.15) tags.add(c.key);
    if ((inputs.bmi ?? 0) >= 25) tags.add("bmi");
    if ((inputs.glucose ?? 0) >= 140) tags.add("glucose");
    if ((inputs.bloodPressure ?? 0) >= 80 || (inputs.systolic ?? 0) >= 130) tags.add("bloodPressure");
    if ((inputs.cholesterol ?? 0) >= 200) tags.add("cholesterol");
  }
  const withMarks = items.map((r) => ({ ...r, bookmarked: marked.has(r.id) }));
  const recommended = latest
    ? withMarks
        .map((r) => ({ r, score: (r.tags as string[]).filter((t) => tags.has(t)).length }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map((x) => x.r.id)
    : [];
  return { items: withMarks, recommended };
});
