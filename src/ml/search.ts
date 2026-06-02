import type { Dataset } from './preprocess';
import type { HyperBounds, HyperParams } from './types';
import { fitBinarizer, encodeMatrix, type Binarizer } from './binarize';
import { RTM } from './rtm';
import { RNG } from './rng';
import { regressionMetrics } from './metrics';
import {
  type Candidate,
  type EvaluateFn,
  type Optimizer,
  type OptimizerKey,
} from './optimizers/types';
import { BatOptimizer } from './optimizers/bat';
import { SimulatedAnnealing } from './optimizers/simulatedAnnealing';
import { WhaleOptimizer } from './optimizers/whale';
import { GreyWolfOptimizer } from './optimizers/greyWolf';
import { DifferentialEvolution } from './optimizers/differentialEvolution';
import { BayesianOptimizer } from './optimizers/bayesian';
import { BaselineOptimizer } from './optimizers/baseline';

export const DEFAULT_BOUNDS: HyperBounds = {
  clauses: [20, 300],
  T: [50, 400],
  s: [2, 12],
  epochs: [10, 60],
  bitsPerFeature: [3, 8],
};

export const DEFAULT_HP: HyperParams = {
  clauses: 80,
  T: 120,
  s: 4,
  epochs: 30,
  bitsPerFeature: 5,
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const invLerp = (a: number, b: number, v: number) => (b === a ? 0 : (v - a) / (b - a));

/** Map a normalised [0,1]^5 position to concrete hyperparameters. */
export function positionToHP(pos: number[], bounds = DEFAULT_BOUNDS): HyperParams {
  return {
    clauses: Math.round(lerp(bounds.clauses[0], bounds.clauses[1], pos[0])),
    T: Math.round(lerp(bounds.T[0], bounds.T[1], pos[1])),
    s: +lerp(bounds.s[0], bounds.s[1], pos[2]).toFixed(2),
    epochs: Math.round(lerp(bounds.epochs[0], bounds.epochs[1], pos[3])),
    bitsPerFeature: Math.round(lerp(bounds.bitsPerFeature[0], bounds.bitsPerFeature[1], pos[4])),
  };
}

/** Inverse: place a known hyperparameter set into the normalised search space. */
export function hpToPosition(hp: HyperParams, bounds = DEFAULT_BOUNDS): number[] {
  return [
    invLerp(bounds.clauses[0], bounds.clauses[1], hp.clauses),
    invLerp(bounds.T[0], bounds.T[1], hp.T),
    invLerp(bounds.s[0], bounds.s[1], hp.s),
    invLerp(bounds.epochs[0], bounds.epochs[1], hp.epochs),
    invLerp(bounds.bitsPerFeature[0], bounds.bitsPerFeature[1], hp.bitsPerFeature),
  ];
}

/**
 * Holds the data and caches needed to evaluate any candidate quickly, and
 * builds the fitness function used by every optimiser.
 */
export class SearchContext {
  readonly dataset: Dataset;
  readonly seed: number;
  private binCache = new Map<number, Binarizer>();
  private encFitCache = new Map<number, Uint8Array[]>();
  private encValCache = new Map<number, Uint8Array[]>();
  // A validation slice carved out of TRAIN (never the test set) for fitness.
  private fitIdx: number[];
  private valIdx: number[];
  // Caps that keep candidate evaluation responsive in the browser.
  readonly evalRowCap = 160;
  readonly evalClauseCap = 80;
  readonly evalEpochCap = 12;

  constructor(dataset: Dataset, seed: number) {
    this.dataset = dataset;
    this.seed = seed;
    const rng = new RNG(seed ^ 0x1234);
    const n = dataset.xTrain.length;
    const order = rng.shuffle(dataset.xTrain.map((_, i) => i));
    const sub = order.slice(0, Math.min(n, this.evalRowCap));
    const cut = Math.max(1, Math.floor(sub.length * 0.75));
    this.fitIdx = sub.slice(0, cut);
    this.valIdx = sub.slice(cut);
    if (this.valIdx.length === 0) this.valIdx = this.fitIdx.slice(-1);
  }

  private binarizer(bits: number): Binarizer {
    let b = this.binCache.get(bits);
    if (!b) {
      b = fitBinarizer(this.dataset.xTrain, this.dataset.featureNames, bits);
      this.binCache.set(bits, b);
    }
    return b;
  }

  private encodedFor(bits: number): { fit: Uint8Array[]; val: Uint8Array[]; bin: Binarizer } {
    const bin = this.binarizer(bits);
    let fit = this.encFitCache.get(bits);
    let val = this.encValCache.get(bits);
    if (!fit || !val) {
      fit = this.fitIdx.map((i) => encodeMatrix(bin, [this.dataset.xTrain[i]])[0]);
      val = this.valIdx.map((i) => encodeMatrix(bin, [this.dataset.xTrain[i]])[0]);
      this.encFitCache.set(bits, fit);
      this.encValCache.set(bits, val);
    }
    return { fit, val, bin };
  }

  /** Fitness evaluator (higher is better): trains a capped RTM, scores on val. */
  makeEvaluator(): EvaluateFn {
    return (position: number[]): Candidate => {
      const hp = positionToHP(position);
      // Cap clauses/epochs for responsiveness, but scale T with the clause cap
      // so the clauses/T ratio (which drives calibration) is preserved.
      const cappedClauses = Math.min(hp.clauses, this.evalClauseCap);
      const tScale = cappedClauses / hp.clauses;
      const evalHP: HyperParams = {
        ...hp,
        clauses: cappedClauses,
        T: Math.max(2, Math.round(hp.T * tScale)),
        epochs: Math.min(hp.epochs, this.evalEpochCap),
      };
      const { fit, val, bin } = this.encodedFor(hp.bitsPerFeature);
      const yFit = this.fitIdx.map((i) => this.dataset.yTrain[i]);
      const yVal = this.valIdx.map((i) => this.dataset.yTrain[i]);
      const rtm = new RTM(evalHP, bin.numLiterals, this.dataset.yMin, this.dataset.yMax, this.seed);
      rtm.fit(fit, yFit, evalHP.epochs);
      const preds = rtm.predictMany(val);
      const m = regressionMetrics(yVal, preds);
      const rmse = Number.isFinite(m.rmse) ? m.rmse : 1e9;
      return { position: [...position], fitness: -rmse, hp, rmse };
    };
  }
}

/** Construct a fresh optimiser of the requested kind. */
export function createOptimizer(
  key: OptimizerKey,
  evaluate: EvaluateFn,
  seed: number,
): Optimizer {
  const rng = new RNG(seed ^ 0xabcdef);
  switch (key) {
    case 'bat':
      return new BatOptimizer(rng, evaluate);
    case 'sa':
      return new SimulatedAnnealing(rng, evaluate);
    case 'whale':
      return new WhaleOptimizer(rng, evaluate);
    case 'gwo':
      return new GreyWolfOptimizer(rng, evaluate);
    case 'de':
      return new DifferentialEvolution(rng, evaluate);
    case 'bayesian':
      return new BayesianOptimizer(rng, evaluate);
    case 'baseline':
    default:
      return new BaselineOptimizer(evaluate, hpToPosition(DEFAULT_HP));
  }
}

export const OPTIMIZER_INFO: Record<
  OptimizerKey,
  { name: string; blurb: string }
> = {
  baseline: { name: 'Baseline / No Optimisation', blurb: 'A single sensible default — the control.' },
  bat: { name: 'Bat Algorithm', blurb: 'Echolocating flyers tune frequency toward the best.' },
  sa: { name: 'Simulated Annealing', blurb: 'A single point that cools and settles.' },
  whale: { name: 'Whale Optimisation', blurb: 'Bubble-net spirals converging on prey.' },
  bayesian: { name: 'Bayesian Optimisation', blurb: 'Surrogate model balances mean vs uncertainty.' },
  gwo: { name: 'Grey Wolf Optimiser', blurb: 'Alpha, beta and delta lead the pack.' },
  de: { name: 'Differential Evolution', blurb: 'Difference vectors mutate and replace.' },
};

/** Train a full-budget RTM on the whole train set and score it on test. */
export function trainAndScore(
  dataset: Dataset,
  hp: HyperParams,
  seed: number,
): { rtm: RTM; bin: Binarizer; encTest: Uint8Array[]; preds: number[] } {
  const bin = fitBinarizer(dataset.xTrain, dataset.featureNames, hp.bitsPerFeature);
  const encTrain = encodeMatrix(bin, dataset.xTrain);
  const encTest = encodeMatrix(bin, dataset.xTest);
  const rtm = new RTM(hp, bin.numLiterals, dataset.yMin, dataset.yMax, seed);
  rtm.fit(encTrain, dataset.yTrain, hp.epochs);
  const preds = rtm.predictMany(encTest);
  return { rtm, bin, encTest, preds };
}
