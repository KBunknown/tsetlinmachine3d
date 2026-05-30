import type { HyperParams } from '../types';

/** Number of tunable dimensions, in this fixed order. */
export const DIMS = 5; // [clauses, T, s, epochs, bitsPerFeature]

/** One evaluated point in the normalised [0,1]^DIMS search space. */
export interface Candidate {
  position: number[]; // normalised [0,1]^DIMS
  fitness: number; // higher is better (we use -RMSE)
  hp: HyperParams;
  rmse: number;
}

/** Visual roles let the scene highlight special agents per algorithm. */
export type AgentRole = 'normal' | 'alpha' | 'beta' | 'delta' | 'best' | 'trial' | 'sample';

export interface Agent {
  id: number;
  position: number[];
  fitness: number;
  role: AgentRole;
}

export interface OptimizerSnapshot {
  iteration: number;
  agents: Agent[];
  best: Candidate;
  /** algorithm-specific scalars for the visuals (e.g. temperature, a, radius) */
  meta: Record<string, number>;
}

/** Common contract every metaheuristic implements. */
export interface Optimizer {
  readonly key: OptimizerKey;
  readonly displayName: string;
  /** Advance exactly one iteration; returns the new snapshot. */
  step(): OptimizerSnapshot;
  snapshot(): OptimizerSnapshot;
  readonly best: Candidate;
}

export type OptimizerKey =
  | 'baseline'
  | 'bat'
  | 'sa'
  | 'whale'
  | 'bayesian'
  | 'gwo'
  | 'de';

export type EvaluateFn = (position: number[]) => Candidate;

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function clampVec(v: number[]): number[] {
  return v.map(clamp01);
}
