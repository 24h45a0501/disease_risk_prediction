import { z } from "zod";

/** Clinical input fields. `model: true` fields are used by the trained model; others are stored for display only. */
export type FieldMeta = {
  key: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  required: boolean;
  model: boolean;
  integer?: boolean;
  /** Typical reference range used in the indicator panels (informational, not diagnostic). */
  reference?: { low?: number; high?: number; note: string };
};

export const FIELDS: FieldMeta[] = [
  { key: "age", unit: "years", min: 21, max: 90, step: 1, required: true, model: true, integer: true },
  { key: "pregnancies", unit: "count", min: 0, max: 20, step: 1, required: true, model: true, integer: true },
  { key: "glucose", unit: "mg/dL", min: 40, max: 400, step: 1, required: true, model: true,
    reference: { low: 70, high: 140, note: "refGlucose" } },
  { key: "bloodPressure", unit: "mmHg", min: 30, max: 140, step: 1, required: true, model: true,
    reference: { low: 60, high: 80, note: "refDiastolic" } },
  { key: "bmi", unit: "kg/m²", min: 10, max: 70, step: 0.1, required: true, model: true,
    reference: { low: 18.5, high: 24.9, note: "refBmi" } },
  { key: "pedigree", unit: "index", min: 0.05, max: 2.5, step: 0.001, required: false, model: true },
  { key: "systolic", unit: "mmHg", min: 70, max: 250, step: 1, required: false, model: false, integer: true,
    reference: { low: 90, high: 120, note: "refSystolic" } },
  { key: "cholesterol", unit: "mg/dL", min: 80, max: 400, step: 1, required: false, model: false,
    reference: { high: 200, note: "refCholesterol" } },
  { key: "heartRate", unit: "bpm", min: 30, max: 220, step: 1, required: false, model: false, integer: true,
    reference: { low: 60, high: 100, note: "refHeartRate" } },
];

export const MODEL_KEYS = ["pregnancies", "glucose", "bloodPressure", "bmi", "pedigree", "age"] as const;

const mk = (key: string) => {
  const f = FIELDS.find((x) => x.key === key)!;
  let s = z.number({ error: "invalid" }).min(f.min, { error: "min" }).max(f.max, { error: "max" });
  if (f.integer) s = s.int({ error: "integer" });
  return s;
};

/** Server-side validation schema (mirrors the form rules). */
export const assessmentSchema = z.object({
  age: mk("age"),
  pregnancies: mk("pregnancies"),
  glucose: mk("glucose"),
  bloodPressure: mk("bloodPressure"),
  bmi: mk("bmi"),
  pedigree: mk("pedigree").optional(),
  systolic: mk("systolic").optional(),
  cholesterol: mk("cholesterol").optional(),
  heartRate: mk("heartRate").optional(),
  gender: z.enum(["female", "male", "other"]).optional(),
});

export type AssessmentInput = z.infer<typeof assessmentSchema>;
