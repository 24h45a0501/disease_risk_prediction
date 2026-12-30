import { count, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  activityEvents, assessments, auditLogs, chatMessages, healthResources, modelVersions, predictionResults, users,
} from "@/db/schema";
import { ApiError, handler, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { ensureSeed } from "@/lib/seed";
import { MODEL } from "@/ml/predict";

type P = { params: Promise<{ resource: string }> };

export const GET = handler<P>(async (_req, { params }) => {
  const admin = await requireAdmin();
  await ensureSeed();
  const { resource } = await params;
  switch (resource) {
    case "overview": {
      // Aggregate counts only — no individual health values are exposed here.
      const [u] = await db.select({ total: count(), verified: sql<number>`(count(*) filter (where ${users.emailVerified}))::int`, suspended: sql<number>`(count(*) filter (where ${users.status} = 'suspended'))::int` }).from(users);
      const [a] = await db.select({ n: count() }).from(assessments);
      const [m] = await db.select({ n: count() }).from(chatMessages);
      const since = new Date(Date.now() - 180 * 86400_000);
      const perMonth = await db.execute(sql`select to_char(date_trunc('month', created_at), 'YYYY-MM') as month, count(*)::int as n from assessments where created_at >= ${since} group by 1 order by 1`);
      const dist = await db.select({ category: predictionResults.riskCategory, n: count() }).from(predictionResults).groupBy(predictionResults.riskCategory);
      const since30 = new Date(Date.now() - 30 * 86400_000);
      const events = await db.select({ kind: activityEvents.kind, n: count() }).from(activityEvents).where(gte(activityEvents.createdAt, since30)).groupBy(activityEvents.kind);
      return { users: u, assessments: a.n, chatMessages: m.n, perMonth: perMonth.rows, distribution: dist, events, admin: admin.email };
    }
    case "users": {
      const rows = await db
        .select({
          id: users.id, email: users.email, role: users.role, status: users.status, emailVerified: users.emailVerified,
          createdAt: users.createdAt, lastLoginAt: users.lastLoginAt,
          assessments: sql<number>`(select count(*)::int from assessments a where a.user_id = ${users.id})`,
        })
        .from(users)
        .orderBy(desc(users.createdAt))
        .limit(500);
      return { items: rows };
    }
    case "models": {
      const versions = await db.select().from(modelVersions).orderBy(desc(modelVersions.trainedAt));
      return {
        versions,
        active: { version: MODEL.version, chosen: MODEL.chosen, dataset: MODEL.dataset, comparison: MODEL.comparison, test: MODEL.test, roc: MODEL.roc, thresholds: MODEL.thresholds, categoryValidation: MODEL.categoryValidation, protocol: MODEL.protocol },
      };
    }
    case "resources": {
      const items = await db.select().from(healthResources).orderBy(healthResources.category, healthResources.titleEn);
      return { items };
    }
    case "logs": {
      const items = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(200);
      return { items };
    }
    default:
      throw new ApiError(404, "not_found");
  }
});

const resourceSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().trim().regex(/^[a-z0-9-]{3,100}$/, { error: "invalid" }),
  category: z.enum(["disease", "symptoms", "prevention", "nutrition", "exercise", "mental", "lifestyle", "faq"]),
  titleEn: z.string().trim().min(3), titleTe: z.string().trim().min(3),
  summaryEn: z.string().trim().min(3), summaryTe: z.string().trim().min(3),
  bodyEn: z.string().trim().min(3), bodyTe: z.string().trim().min(3),
  tags: z.array(z.string()).default([]),
  source: z.string().trim().min(2), sourceUrl: z.string().url(),
  reviewedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  published: z.boolean().default(true),
});

export const POST = handler<P>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { resource } = await params;
  const body = await readJson(req);
  const actor = { id: admin.id, email: admin.email };
  if (resource === "users") {
    const b = z.object({ id: z.string().uuid(), status: z.enum(["active", "suspended"]).optional(), role: z.enum(["user", "doctor", "admin"]).optional() }).parse(body);
    if (b.id === admin.id) throw new ApiError(400, "cannot_modify_self");
    const patch: Partial<typeof users.$inferInsert> = {};
    if (b.status) patch.status = b.status;
    if (b.role) patch.role = b.role;
    await db.update(users).set(patch).where(eq(users.id, b.id));
    await audit(actor, "admin.user_update", { type: "user", id: b.id }, patch);
    return { ok: true };
  }
  if (resource === "resources") {
    const b = z.union([z.object({ delete: z.literal(true), id: z.string().uuid() }), resourceSchema]).parse(body);
    if ("delete" in b) {
      await db.delete(healthResources).where(eq(healthResources.id, b.id));
      await audit(actor, "admin.resource_delete", { type: "resource", id: b.id });
      return { ok: true };
    }
    const { id, ...vals } = b;
    if (id) {
      await db.update(healthResources).set(vals).where(eq(healthResources.id, id));
      await audit(actor, "admin.resource_update", { type: "resource", id });
    } else {
      const [r] = await db.insert(healthResources).values(vals).returning({ id: healthResources.id });
      await audit(actor, "admin.resource_create", { type: "resource", id: r.id });
    }
    return { ok: true };
  }
  throw new ApiError(404, "not_found");
});
