/** Shared machine-learning types used across preprocessing, the RTM and search. */

/** A raw parsed table straight from a CSV / Excel file. */
export interface RawTable {
  columns: string[];
  /** Row-major cells; values are string | number | null (null = missing). */
  rows: (string | number | null)[][];
}

export type FeatureKind = 'numeric' | 'categorical';

export interface ColumnStat {
  name: string;
  kind: FeatureKind;
  missing: number;
  /** numeric only */
  min?: number;
  max?: number;
  mean?: number;
  std?: number;
  /** categorical only */
  categories?: string[];
}

/** RTM hyperparameters tuned by the metaheuristics. */
export interface HyperParams {
  clauses: number;
  T: number;
  s: number;
  epochs: number;
  bitsPerFeature: number;
}

/** Min/max bounds for each tunable hyperparameter (used to map [0,1] -> real). */
export interface HyperBounds {
  clauses: [number, number];
  T: [number, number];
  s: [number, number];
  epochs: [number, number];
  bitsPerFeature: [number, number];
}

export interface RegressionMetrics {
  mae: number;
  mse: number;
  rmse: number;
  r2: number;
  /** MAPE is null when it is not appropriate (true values near zero). */
  mape: number | null;
  mapeNote?: string;
}

/** A snapshot of one clause for the 3D visualisation. */
export interface ClauseView {
  index: number;
  active: boolean;
  weight: number;
  /** literal index -> included? (true literals then negated literals) */
  includedLiterals: number[];
  /** numeric contribution to the (normalised) prediction on the current sample */
  contribution: number;
}

/** Full prediction breakdown for the visualisation of one sample. */
export interface PredictionView {
  /** booleanised literal values for the current sample (true then negated) */
  literals: number[];
  literalNames: string[];
  clauses: ClauseView[];
  predicted: number;
  trueValue: number;
  error: number;
  yMin: number;
  yMax: number;
}
