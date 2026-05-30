import type { ColumnStat, FeatureKind, RawTable } from './types';
import { RNG } from './rng';

/** Result of validating a candidate target column for regression. */
export interface TargetValidation {
  ok: boolean;
  reason?: string;
  distinct: number;
  numericRatio: number;
}

/** The fully processed, leakage-safe dataset ready for the RTM. */
export interface Dataset {
  /** Processed feature names after encoding (one-hot expands categoricals). */
  featureNames: string[];
  /** For each processed feature, the original source column name. */
  sourceColumn: string[];
  xTrain: number[][];
  xTest: number[][];
  yTrain: number[];
  yTest: number[];
  yMin: number;
  yMax: number;
  yMean: number;
  columnStats: ColumnStat[];
  targetName: string;
  nTrain: number;
  nTest: number;
}

function isNumeric(v: string | number | null): boolean {
  if (v === null || v === '') return false;
  if (typeof v === 'number') return Number.isFinite(v);
  const n = Number(String(v).trim());
  return !Number.isNaN(n) && String(v).trim() !== '';
}

function toNumber(v: string | number | null): number | null {
  if (v === null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const n = Number(String(v).trim());
  return Number.isNaN(n) ? null : n;
}

/** Decide whether a column is numeric or categorical from its values. */
export function inferKind(values: (string | number | null)[]): FeatureKind {
  let numeric = 0;
  let nonNull = 0;
  for (const v of values) {
    if (v === null || v === '') continue;
    nonNull++;
    if (isNumeric(v)) numeric++;
  }
  if (nonNull === 0) return 'categorical';
  return numeric / nonNull >= 0.9 ? 'numeric' : 'categorical';
}

/** Validate a target column is suitable for regression. */
export function validateTarget(raw: RawTable, targetIndex: number): TargetValidation {
  const col = raw.rows.map((r) => r[targetIndex]);
  let numeric = 0;
  let nonNull = 0;
  const seen = new Set<number>();
  for (const v of col) {
    if (v === null || v === '') continue;
    nonNull++;
    const n = toNumber(v);
    if (n !== null) {
      numeric++;
      seen.add(n);
    }
  }
  const numericRatio = nonNull === 0 ? 0 : numeric / nonNull;
  const distinct = seen.size;
  if (nonNull === 0) {
    return { ok: false, reason: 'Target column is empty.', distinct, numericRatio };
  }
  if (numericRatio < 0.9) {
    return {
      ok: false,
      reason: 'Target is mostly non-numeric — regression needs a numeric target.',
      distinct,
      numericRatio,
    };
  }
  if (distinct < 8) {
    return {
      ok: false,
      reason: `Target has only ${distinct} distinct values — this looks categorical, not a regression target.`,
      distinct,
      numericRatio,
    };
  }
  return { ok: true, distinct, numericRatio };
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export interface PreprocessConfig {
  testSplit: number; // fraction held out, e.g. 0.2
  seed: number;
}

/**
 * Build a leakage-safe regression dataset.
 *
 * Order of operations matters: we split FIRST, then fit every statistic
 * (median, mean/std, categories) on the TRAIN partition only and apply them to
 * test. This prevents test information from leaking into preprocessing.
 */
export function preprocess(
  raw: RawTable,
  targetIndex: number,
  config: PreprocessConfig,
): Dataset {
  const featureIdx = raw.columns.map((_, i) => i).filter((i) => i !== targetIndex);
  const targetName = raw.columns[targetIndex];

  // Keep only rows with a usable numeric target.
  const usable = raw.rows.filter((r) => toNumber(r[targetIndex]) !== null);

  // Seeded shuffle then split.
  const rng = new RNG(config.seed);
  const order = rng.shuffle(usable.map((_, i) => i));
  const nTest = Math.max(1, Math.round(order.length * config.testSplit));
  const testSet = new Set(order.slice(0, nTest));
  const trainRows: (string | number | null)[][] = [];
  const testRows: (string | number | null)[][] = [];
  order.forEach((i) => {
    (testSet.has(i) ? testRows : trainRows).push(usable[i]);
  });

  // Infer column kinds from the TRAIN partition.
  const kinds: FeatureKind[] = featureIdx.map((ci) =>
    inferKind(trainRows.map((r) => r[ci])),
  );

  // Fit per-column statistics on TRAIN only.
  const columnStats: ColumnStat[] = [];
  const featureNames: string[] = [];
  const sourceColumn: string[] = [];
  // Encoders capture how to turn a raw cell into processed feature values.
  type Encoder =
    | { kind: 'numeric'; median: number; mean: number; std: number; col: number }
    | { kind: 'categorical'; categories: string[]; mode: string; col: number };
  const encoders: Encoder[] = [];

  featureIdx.forEach((ci, k) => {
    const name = raw.columns[ci];
    const trainVals = trainRows.map((r) => r[ci]);
    const missing = trainVals.filter((v) => v === null || v === '').length;
    if (kinds[k] === 'numeric') {
      const nums = trainVals
        .map(toNumber)
        .filter((n): n is number => n !== null)
        .sort((a, b) => a - b);
      const median = quantile(nums, 0.5);
      const mean = nums.reduce((a, b) => a + b, 0) / Math.max(1, nums.length);
      const variance =
        nums.reduce((a, b) => a + (b - mean) * (b - mean), 0) / Math.max(1, nums.length);
      const std = Math.sqrt(variance) || 1;
      encoders.push({ kind: 'numeric', median, mean, std, col: ci });
      columnStats.push({
        name,
        kind: 'numeric',
        missing,
        min: nums[0],
        max: nums[nums.length - 1],
        mean,
        std,
      });
      featureNames.push(name);
      sourceColumn.push(name);
    } else {
      const counts = new Map<string, number>();
      for (const v of trainVals) {
        if (v === null || v === '') continue;
        const s = String(v);
        counts.set(s, (counts.get(s) ?? 0) + 1);
      }
      // Cap categories to keep dimensionality sane; keep the most frequent.
      const categories = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map((e) => e[0]);
      const mode = categories[0] ?? '';
      encoders.push({ kind: 'categorical', categories, mode, col: ci });
      columnStats.push({ name, kind: 'categorical', missing, categories });
      categories.forEach((c) => {
        featureNames.push(`${name}=${c}`);
        sourceColumn.push(name);
      });
    }
  });

  const encodeRow = (row: (string | number | null)[]): number[] => {
    const out: number[] = [];
    for (const enc of encoders) {
      if (enc.kind === 'numeric') {
        const n = toNumber(row[enc.col]) ?? enc.median;
        out.push((n - enc.mean) / enc.std);
      } else {
        const v = row[enc.col] === null || row[enc.col] === '' ? enc.mode : String(row[enc.col]);
        for (const c of enc.categories) out.push(v === c ? 1 : 0);
      }
    }
    return out;
  };

  const xTrain = trainRows.map(encodeRow);
  const xTest = testRows.map(encodeRow);
  const yTrain = trainRows.map((r) => toNumber(r[targetIndex]) as number);
  const yTest = testRows.map((r) => toNumber(r[targetIndex]) as number);

  const yMin = Math.min(...yTrain);
  const yMax = Math.max(...yTrain);
  const yMean = yTrain.reduce((a, b) => a + b, 0) / Math.max(1, yTrain.length);

  return {
    featureNames,
    sourceColumn,
    xTrain,
    xTest,
    yTrain,
    yTest,
    yMin,
    yMax: yMax === yMin ? yMin + 1 : yMax,
    yMean,
    columnStats,
    targetName,
    nTrain: trainRows.length,
    nTest: testRows.length,
  };
}
