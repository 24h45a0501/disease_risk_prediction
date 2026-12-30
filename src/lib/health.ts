import model from "@/ml/model.json";
import { FIELDS } from "@/ml/features";

export const THRESHOLDS = model.thresholds as { low: number; high: number };
export const CATEGORY_VALIDATION = model.categoryValidation as { category: string; n: number; observedPositiveRate: number }[];
export const TYPICAL: Record<string, number> = {
  pregnancies: model.pre.medians[0], glucose: model.pre.medians[1], bloodPressure: model.pre.medians[2],
  bmi: model.pre.medians[3], pedigree: model.pre.medians[4], age: model.pre.medians[5],
};

export function paramStatus(key: string, value: number | undefined | null): "within" | "above" | "below" | null {
  const f = FIELDS.find((x) => x.key === key);
  if (!f?.reference || value === undefined || value === null) return null;
  if (f.reference.high !== undefined && value > f.reference.high) return "above";
  if (f.reference.low !== undefined && value < f.reference.low) return "below";
  return "within";
}
