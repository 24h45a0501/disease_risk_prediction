/**
 * Database seed: creates the demo accounts — user (demo@healthai.local / Demo1234),
 * doctor (doctor@healthai.local / Doctor1234) and admin (admin@healthai.local /
 * Admin1234) — with saved assessments produced by the REAL trained model for
 * realistic inputs, plus one appointment request so the doctor console has content.
 * Idempotent: safe to run repeatedly.
 *
 * Run:  npx tsx src/db/seed.ts
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  appointmentRequests, assessments, notifications, predictionResults, profiles, userPreferences, users,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { runPrediction } from "@/ml/predict";
import type { AssessmentInput } from "@/ml/features";

const DEMO_EMAIL = "demo@healthai.local";
const DEMO_PASSWORD = "Demo1234";
const DOCTOR_EMAIL = "doctor@healthai.local";
const DOCTOR_PASSWORD = "Doctor1234";
const ADMIN_EMAIL = "admin@healthai.local";
const ADMIN_PASSWORD = "Admin1234";

async function ensureAccount(opts: {
  email: string; password: string; role: "user" | "doctor" | "admin"; fullName: string;
  dob?: string; gender?: string; heightCm?: number; weightKg?: number;
}) {
  let [u] = await db.select().from(users).where(eq(users.email, opts.email));
  if (!u) {
    [u] = await db
      .insert(users)
      .values({ email: opts.email, passwordHash: hashPassword(opts.password), role: opts.role, emailVerified: true })
      .returning();
    await db.insert(profiles).values({
      userId: u.id, fullName: opts.fullName, dateOfBirth: opts.dob ?? null, gender: opts.gender ?? null,
      language: "en", heightCm: opts.heightCm ?? null, weightKg: opts.weightKg ?? null, consentAcceptedAt: new Date(),
    });
    await db.insert(userPreferences).values({ userId: u.id });
    if (opts.role === "user") {
      await db.insert(notifications).values([
        { userId: u.id, kind: "welcome", level: "info" },
        { userId: u.id, kind: "safety", level: "safety", essential: true },
      ]);
    }
    console.log(`${opts.role} account created: ${opts.email}`);
  } else {
    console.log(`${opts.role} account already exists: ${opts.email}`);
  }
  return u;
}

async function seedAssessments(userId: string, samples: AssessmentInput[]) {
  const existing = await db.select().from(assessments).where(eq(assessments.userId, userId));
  if (existing.length > 0) {
    console.log(`assessments already exist (${existing.length})`);
    return;
  }
  for (const input of samples) {
    const p = runPrediction(input);
    const [a] = await db.insert(assessments).values({ userId, disease: "diabetes", inputs: input, modelVersion: p.modelVersion }).returning();
    await db.insert(predictionResults).values({
      assessmentId: a.id,
      probability: p.probability,
      rawScore: p.rawScore,
      predictedLabel: p.predictedLabel,
      riskCategory: p.category,
      modelName: p.modelName,
      contributions: p.contributions,
      imputedFields: p.imputedFields,
    });
    console.log(`assessment: ${p.category} ${(p.probability * 100).toFixed(0)}%`);
  }
}

async function main() {
  await ensureSeed();

  const demo = await ensureAccount({ email: DEMO_EMAIL, password: DEMO_PASSWORD, role: "user", fullName: "Demo User", dob: "1988-04-12", gender: "female", heightCm: 162, weightKg: 68 });
  await ensureAccount({ email: DOCTOR_EMAIL, password: DOCTOR_PASSWORD, role: "doctor", fullName: "Dr. Demo (demo clinician)" });
  await ensureAccount({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: "admin", fullName: "Administrator" });

  // Realistic check-up values; predictions come from the trained model.
  await seedAssessments(demo.id, [
    { age: 34, pregnancies: 2, glucose: 92, bloodPressure: 70, bmi: 24.1, pedigree: 0.31, systolic: 112, cholesterol: 168, heartRate: 68, gender: "female" },
    { age: 36, pregnancies: 2, glucose: 118, bloodPressure: 76, bmi: 26.8, pedigree: 0.42, systolic: 122, cholesterol: 189, heartRate: 74, gender: "female" },
    { age: 38, pregnancies: 3, glucose: 141, bloodPressure: 82, bmi: 29.4, pedigree: 0.55, systolic: 131, cholesterol: 207, heartRate: 79, gender: "female" },
  ]);

  const requests = await db.select().from(appointmentRequests).where(eq(appointmentRequests.userId, demo.id));
  if (requests.length === 0) {
    await db.insert(appointmentRequests).values({
      userId: demo.id,
      preferredDate: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
      mode: "video",
      reason: "Discuss the latest diabetes risk screening result and next steps.",
      status: "requested",
    });
    console.log("appointment request created");
  } else {
    console.log("appointment request already exists");
  }
  console.log("seed complete");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

