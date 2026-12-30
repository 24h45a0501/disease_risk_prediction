/**
 * HealthAI ML core: preprocessing + four algorithms (logistic regression, decision tree,
 * random forest, linear SVM) + Platt calibration + occlusion-based explanations.
 * The SAME functions are used for training (ml/train.ts) and for serving predictions
 * (src/ml/predict.ts), so the training and inference preprocessing are identical.
 */

export const FEATURES = ["pregnancies", "glucose", "bloodPressure", "bmi", "pedigree", "age"] as const;
export type FeatureKey = (typeof FEATURES)[number];

export type Row = (number | null)[];
export type Preprocessor = { medians: number[]; means: number[]; stds: number[] };
export type TreeNode = { f: number; t: number; l: TreeNode; r: TreeNode } | { p: number };
export type ModelSpec =
  | { type: "logistic" | "svm"; w: number[]; b: number }
  | { type: "tree"; tree: TreeNode }
  | { type: "forest"; trees: TreeNode[] };
export type Calibrator = { a: number; b: number };

export function sigmoid(z: number) {
  return 1 / (1 + Math.exp(-z));
}
export function logit(p: number) {
  const c = Math.min(1 - 1e-4, Math.max(1e-4, p));
  return Math.log(c / (1 - c));
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function median(v: number[]) {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Median imputation + standardisation, fitted on training data only. */
export function fitPreprocessor(rows: Row[]): Preprocessor {
  const d = rows[0].length;
  const medians: number[] = [];
  const means: number[] = [];
  const stds: number[] = [];
  for (let j = 0; j < d; j++) {
    const col = rows.map((r) => r[j]).filter((v): v is number => v !== null && Number.isFinite(v));
    const med = median(col);
    medians.push(med);
    const filled = rows.map((r) => (r[j] === null ? med : (r[j] as number)));
    const mean = filled.reduce((a, b) => a + b, 0) / filled.length;
    const variance = filled.reduce((a, b) => a + (b - mean) ** 2, 0) / filled.length;
    means.push(mean);
    stds.push(Math.sqrt(variance) || 1);
  }
  return { medians, means, stds };
}

export function transform(row: Row, pre: Preprocessor): number[] {
  return row.map((v, j) => ((v === null || !Number.isFinite(v) ? pre.medians[j] : v) - pre.means[j]) / pre.stds[j]);
}

function predictTree(node: TreeNode, x: number[]): number {
  let n = node;
  while (!("p" in n)) n = x[n.f] <= n.t ? n.l : n.r;
  return n.p;
}

/** Raw decision score: log-odds-like, > 0 means predicted positive. */
export function rawScore(model: ModelSpec, x: number[]): number {
  switch (model.type) {
    case "logistic":
    case "svm": {
      let z = model.b;
      for (let j = 0; j < x.length; j++) z += model.w[j] * x[j];
      return z;
    }
    case "tree":
      return logit(predictTree(model.tree, x));
    case "forest": {
      let s = 0;
      for (const t of model.trees) s += predictTree(t, x);
      return logit(s / model.trees.length);
    }
  }
}

export function calibrate(score: number, c: Calibrator) {
  return sigmoid(c.a * score + c.b);
}

/* ------------------------------ training ------------------------------ */

export function trainLogistic(X: number[][], y: number[], lambda = 1): ModelSpec {
  const n = X.length;
  const d = X[0].length;
  const w = new Array(d).fill(0);
  let b = 0;
  const lr = 0.2;
  for (let it = 0; it < 1500; it++) {
    const gw = new Array(d).fill(0);
    let gb = 0;
    for (let i = 0; i < n; i++) {
      let z = b;
      for (let j = 0; j < d; j++) z += w[j] * X[i][j];
      const err = sigmoid(z) - y[i];
      for (let j = 0; j < d; j++) gw[j] += err * X[i][j];
      gb += err;
    }
    for (let j = 0; j < d; j++) w[j] -= lr * (gw[j] / n + (lambda / n) * w[j]);
    b -= lr * (gb / n);
  }
  return { type: "logistic", w, b };
}

/** Linear SVM trained with Pegasos (hinge loss, averaged iterates). */
export function trainSVM(X: number[][], y: number[], seed = 7, lambda = 0.01, epochs = 60): ModelSpec {
  const rng = mulberry32(seed);
  const n = X.length;
  const d = X[0].length;
  let w = new Array(d).fill(0);
  let b = 0;
  const wAvg = new Array(d).fill(0);
  let bAvg = 0;
  let cnt = 0;
  let t = 0;
  for (let e = 0; e < epochs; e++) {
    for (let k = 0; k < n; k++) {
      const i = Math.floor(rng() * n);
      t++;
      const eta = 1 / (lambda * t);
      const yi = y[i] === 1 ? 1 : -1;
      let z = b;
      for (let j = 0; j < d; j++) z += w[j] * X[i][j];
      w = w.map((v) => (1 - eta * lambda) * v);
      if (yi * z < 1) {
        for (let j = 0; j < d; j++) w[j] += eta * yi * X[i][j] * 1;
        b += eta * yi * 0.1;
      }
      if (e >= epochs / 2) {
        for (let j = 0; j < d; j++) wAvg[j] += w[j];
        bAvg += b;
        cnt++;
      }
    }
  }
  return { type: "svm", w: wAvg.map((v) => v / cnt), b: bAvg / cnt };
}

function gini(pos: number, n: number) {
  if (n === 0) return 0;
  const p = pos / n;
  return 2 * p * (1 - p);
}

function buildTree(
  X: number[][],
  y: number[],
  idx: number[],
  depth: number,
  maxDepth: number,
  minLeaf: number,
  mtry: number,
  rng: () => number,
): TreeNode {
  const n = idx.length;
  const pos = idx.reduce((a, i) => a + y[i], 0);
  const leaf: TreeNode = { p: (pos + 1) / (n + 2) };
  if (depth >= maxDepth || n < 2 * minLeaf || pos === 0 || pos === n) return leaf;
  const d = X[0].length;
  const feats = Array.from({ length: d }, (_, j) => j);
  for (let j = d - 1; j > 0; j--) {
    const k = Math.floor(rng() * (j + 1));
    [feats[j], feats[k]] = [feats[k], feats[j]];
  }
  const chosen = feats.slice(0, Math.min(mtry, d));
  let best = { gain: 1e-9, f: -1, t: 0 };
  const parent = gini(pos, n);
  for (const f of chosen) {
    const sorted = [...idx].sort((a, b) => X[a][f] - X[b][f]);
    let lp = 0;
    for (let k = 0; k < n - 1; k++) {
      lp += y[sorted[k]];
      const ln = k + 1;
      if (X[sorted[k]][f] === X[sorted[k + 1]][f]) continue;
      if (ln < minLeaf || n - ln < minLeaf) continue;
      const g = parent - (ln / n) * gini(lp, ln) - ((n - ln) / n) * gini(pos - lp, n - ln);
      if (g > best.gain) best = { gain: g, f, t: (X[sorted[k]][f] + X[sorted[k + 1]][f]) / 2 };
    }
  }
  if (best.f < 0) return leaf;
  const l = idx.filter((i) => X[i][best.f] <= best.t);
  const r = idx.filter((i) => X[i][best.f] > best.t);
  return {
    f: best.f,
    t: best.t,
    l: buildTree(X, y, l, depth + 1, maxDepth, minLeaf, mtry, rng),
    r: buildTree(X, y, r, depth + 1, maxDepth, minLeaf, mtry, rng),
  };
}

export function trainTree(X: number[][], y: number[], seed = 1): ModelSpec {
  const rng = mulberry32(seed);
  return {
    type: "tree",
    tree: buildTree(X, y, X.map((_, i) => i), 0, 4, 10, X[0].length, rng),
  };
}

export function trainForest(X: number[][], y: number[], seed = 3, nTrees = 200): ModelSpec {
  const rng = mulberry32(seed);
  const n = X.length;
  const trees: TreeNode[] = [];
  for (let t = 0; t < nTrees; t++) {
    const idx = Array.from({ length: n }, () => Math.floor(rng() * n));
    trees.push(buildTree(X, y, idx, 0, 6, 5, 2, rng));
  }
  return { type: "forest", trees };
}

/** Platt scaling: fit p = sigmoid(a * score + b). */
export function fitPlatt(scores: number[], y: number[]): Calibrator {
  let a = 1;
  let b = 0;
  const n = scores.length;
  const lr = 0.05;
  for (let it = 0; it < 4000; it++) {
    let ga = 0;
    let gb = 0;
    for (let i = 0; i < n; i++) {
      const err = sigmoid(a * scores[i] + b) - y[i];
      ga += err * scores[i];
      gb += err;
    }
    a -= (lr * ga) / n;
    b -= (lr * gb) / n;
  }
  return { a, b };
}

/* ------------------------------ metrics ------------------------------ */

export function rocAuc(scores: number[], y: number[]) {
  const idx = scores.map((_, i) => i).sort((a, b) => scores[a] - scores[b]);
  const ranks = new Array(scores.length).fill(0);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && scores[idx[j + 1]] === scores[idx[i]]) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[idx[k]] = r;
    i = j + 1;
  }
  const nPos = y.reduce((a, b) => a + b, 0);
  const nNeg = y.length - nPos;
  let sum = 0;
  y.forEach((v, k) => {
    if (v === 1) sum += ranks[k];
  });
  return (sum - (nPos * (nPos + 1)) / 2) / (nPos * nNeg);
}

export function rocCurve(scores: number[], y: number[], points = 40) {
  const nPos = y.reduce((a, b) => a + b, 0);
  const nNeg = y.length - nPos;
  const sorted = [...new Set(scores)].sort((a, b) => b - a);
  const out: { fpr: number; tpr: number }[] = [{ fpr: 0, tpr: 0 }];
  const step = Math.max(1, Math.floor(sorted.length / points));
  for (let k = 0; k < sorted.length; k += step) {
    const th = sorted[k];
    let tp = 0;
    let fp = 0;
    scores.forEach((s, i) => {
      if (s >= th) y[i] === 1 ? tp++ : fp++;
    });
    out.push({ fpr: fp / nNeg, tpr: tp / nPos });
  }
  out.push({ fpr: 1, tpr: 1 });
  return out;
}

export function classMetrics(scores: number[], y: number[], threshold = 0) {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  scores.forEach((s, i) => {
    const p = s > threshold ? 1 : 0;
    if (p && y[i]) tp++;
    else if (p && !y[i]) fp++;
    else if (!p && !y[i]) tn++;
    else fn++;
  });
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  return {
    accuracy: (tp + tn) / y.length,
    precision,
    recall,
    f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0,
    rocAuc: rocAuc(scores, y),
    confusion: { tp, fp, tn, fn },
  };
}

export function brier(probs: number[], y: number[]) {
  return probs.reduce((a, p, i) => a + (p - y[i]) ** 2, 0) / y.length;
}

export function stratifiedFolds(y: number[], k: number, seed: number): number[] {
  const rng = mulberry32(seed);
  const fold = new Array(y.length).fill(0);
  for (const cls of [0, 1]) {
    const ids = y.map((v, i) => (v === cls ? i : -1)).filter((i) => i >= 0);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    ids.forEach((id, n) => (fold[id] = n % k));
  }
  return fold;
}

/* ------------------------- inference + explanation ------------------------- */

export type ModelBundle = {
  pre: Preprocessor;
  model: ModelSpec;
  calibrator: Calibrator;
  thresholds: { low: number; high: number };
};

export function predictRow(bundle: ModelBundle, row: Row) {
  const x = transform(row, bundle.pre);
  const score = rawScore(bundle.model, x);
  const probability = calibrate(score, bundle.calibrator);
  const category = probability < bundle.thresholds.low ? "low" : probability >= bundle.thresholds.high ? "high" : "moderate";
  // Occlusion explanation: change in log-odds when a feature is replaced by the training median.
  const contributions = row.map((_, j) => {
    const x2 = [...x];
    x2[j] = (bundle.pre.medians[j] - bundle.pre.means[j]) / bundle.pre.stds[j];
    return (score - rawScore(bundle.model, x2)) * bundle.calibrator.a;
  });
  return { score, probability, category: category as "low" | "moderate" | "high", predictedLabel: probability >= 0.5 ? 1 : 0, contributions };
}
