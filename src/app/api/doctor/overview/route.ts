import { count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { appointmentRequests, assessments, predictionResults, profiles, users } from "@/db/schema";
import { handler } from "@/lib/api";
import { requireStaff } from "@/lib/auth";

/**
 * Clinician console overview. Staff (doctor/admin) see patient-level screening
 * records; this is an academic demonstration, not a clinical records system.
 */
export const GET = handler(async () => {
  const staff = await requireStaff();

  const patients = await db
    .select({
      id: users.id,
      email: users.email,
      status: users.status,
      fullName: profiles.fullName,
      dateOfBirth: profiles.dateOfBirth,
      gender: profiles.gender,
      assessments: sql<number>`(select count(*)::int from assessments a where a.user_id = ${users.id})`,
      lastAssessmentAt: sql<string | null>`(select max(a.created_at)::text from assessments a where a.user_id = ${users.id})`,
      latestProbability: sql<number | null>`(select r.probability from prediction_results r join assessments a on a.id = r.assessment_id where a.user_id = ${users.id} order by a.created_at desc limit 1)`,
      latestCategory: sql<string | null>`(select r.risk_category from prediction_results r join assessments a on a.id = r.assessment_id where a.user_id = ${users.id} order by a.created_at desc limit 1)`,
    })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.role, "user"))
    .orderBy(desc(users.createdAt))
    .limit(500);

  const requests = await db
    .select({
      id: appointmentRequests.id,
      email: users.email,
      fullName: profiles.fullName,
      preferredDate: appointmentRequests.preferredDate,
      mode: appointmentRequests.mode,
      reason: appointmentRequests.reason,
      status: appointmentRequests.status,
      createdAt: appointmentRequests.createdAt,
    })
    .from(appointmentRequests)
    .innerJoin(users, eq(users.id, appointmentRequests.userId))
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .orderBy(desc(appointmentRequests.createdAt))
    .limit(200);

  const [totals] = await db
    .select({ patients: count() })
    .from(users)
    .where(eq(users.role, "user"));
  const [assessmentsTotal] = await db.select({ n: count() }).from(assessments);
  const distribution = await db
    .select({ category: predictionResults.riskCategory, n: count() })
    .from(predictionResults)
    .groupBy(predictionResults.riskCategory);

  return {
    staff: { email: staff.email, role: staff.role },
    patients,
    requests,
    totals: { patients: totals.patients, assessments: assessmentsTotal.n, distribution },
  };
});
