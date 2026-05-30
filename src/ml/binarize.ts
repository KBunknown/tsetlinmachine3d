/**
 * Booleanizer — turns the processed continuous/one-hot feature matrix into the
 * binary literals a Tsetlin Machine consumes.
 *
 * For every processed feature we create threshold bits from TRAIN quantiles:
 *   bit_b = (x >= threshold_b)
 * One-hot columns (already 0/1) collapse to a single 0.5 threshold. For each bit
 * we also expose its negation, so literals = [bits..., negated bits...].
 */
export interface Binarizer {
  /** thresholds[f] = list of thresholds for processed feature f */
  thresholds: number[][];
  /** human-readable name for each *bit* (before negation) */
  bitNames: string[];
  /** number of base bits (literals = 2 * numBits) */
  numBits: number;
  numLiterals: number;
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

/** Detect a (near) binary 0/1 column so we don't over-threshold one-hots. */
function isBinaryColumn(values: number[]): boolean {
  for (const v of values) {
    if (v !== 0 && v !== 1) return false;
  }
  return true;
}

export function fitBinarizer(
  xTrain: number[][],
  featureNames: string[],
  bitsPerFeature: number,
): Binarizer {
  const nFeatures = featureNames.length;
  const thresholds: number[][] = [];
  const bitNames: string[] = [];

  for (let f = 0; f < nFeatures; f++) {
    const col = xTrain.map((r) => r[f]);
    if (isBinaryColumn(col)) {
      thresholds.push([0.5]);
      bitNames.push(featureNames[f]);
      continue;
    }
    const sorted = [...col].sort((a, b) => a - b);
    const ths: number[] = [];
    const k = Math.max(1, bitsPerFeature);
    for (let b = 1; b <= k; b++) {
      const q = b / (k + 1);
      ths.push(quantile(sorted, q));
    }
    // Deduplicate identical thresholds (low-variance columns).
    const uniq = [...new Set(ths)];
    thresholds.push(uniq);
    uniq.forEach((t) => bitNames.push(`${featureNames[f]} ≥ ${t.toFixed(2)}`));
  }

  const numBits = bitNames.length;
  return { thresholds, bitNames, numBits, numLiterals: numBits * 2 };
}

/** Encode one processed row into a literal vector (bits then negated bits). */
export function encodeLiterals(b: Binarizer, row: number[]): Uint8Array {
  const lits = new Uint8Array(b.numLiterals);
  let bit = 0;
  for (let f = 0; f < b.thresholds.length; f++) {
    const ths = b.thresholds[f];
    for (let t = 0; t < ths.length; t++) {
      const on = row[f] >= ths[t] ? 1 : 0;
      lits[bit] = on;
      lits[b.numBits + bit] = on ^ 1; // negated literal
      bit++;
    }
  }
  return lits;
}

/** Encode a whole matrix once for fast repeated training/inference. */
export function encodeMatrix(b: Binarizer, x: number[][]): Uint8Array[] {
  return x.map((row) => encodeLiterals(b, row));
}

/** Literal display names: first the bits, then their negations. */
export function literalNames(b: Binarizer): string[] {
  return [...b.bitNames, ...b.bitNames.map((n) => `¬(${n})`)];
}
