import modelJson from "./model.json";
import { FEATURES, predictRow, type ModelBundle, type Row } from "./core";
import type { AssessmentInput } from "./features";

export const MODEL = modelJson as unknown as ModelBundle & {
  version: string;
  trainedAt: string;
  chosen: string;
  disease: string;
  dataset: Record<string, unknown> & { name: string; records: number; limitations: string };
  comparison: {
    name: string;
    accuracy: { mean: number; sd: number };
    precision: { mean: number; sd: number };
    recall: { mean: number; sd: number };
    f1: { mean: number; sd: number };
    rocAuc: { mean: number; sd: number };
    trainAccuracy: number;
  }[];
  categoryValidation: { category: string; n: number; observedPositiveRate: number }[];
  test: { accuracy: number; precision: number; recall: number; f1: number; rocAuc: number; brier: number; n: number; confusion: Record<string, number> };
  roc: { fpr: number; tpr: number }[];
  protocol: string;
};

export type Contribution = { key: string; value: number | null; contribution: number };

export function runPrediction(input: AssessmentInput) {
  const row: Row = FEATURES.map((k) => {
    const v = input[k];
    return v === undefined ? null : v;
  });
  const imputedFields = FEATURES.filter((_, j) => row[j] === null);
  const r = predictRow(MODEL, row);
  const contributions: Contribution[] = FEATURES.map((k, j) => ({
    key: k,
    value: row[j],
    contribution: +r.contributions[j].toFixed(4),
  })).sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
  return {
    probability: +r.probability.toFixed(4),
    rawScore: +r.score.toFixed(4),
    category: r.category,
    predictedLabel: r.predictedLabel,
    contributions,
    imputedFields: imputedFields as string[],
    modelName: MODEL.chosen,
    modelVersion: MODEL.version,
  };
}
