import { RNG } from '../rng';
import {
  type Agent,
  type Candidate,
  type EvaluateFn,
  type Optimizer,
  type OptimizerSnapshot,
  DIMS,
} from './types';

/**
 * Bayesian Optimisation (lightweight surrogate). We keep all observed points and
 * use an RBF-kernel surrogate to estimate the mean and uncertainty at unseen
 * points. Each step samples random candidates, scores them with the Upper
 * Confidence Bound acquisition (mean + kappa·uncertainty), evaluates the best,
 * and adds it to the observations — so sampling tightens where it has looked.
 */
export class BayesianOptimizer implements Optimizer {
  readonly key = 'bayesian' as const;
  readonly displayName = 'Bayesian Optimisation';
  private rng: RNG;
  private evaluate: EvaluateFn;
  private observed: Candidate[] = [];
  best: Candidate;
  private iter = 0;
  private readonly kappa = 2.0;
  private readonly lengthScale = 0.25;
  private lastSample: number[];

  constructor(rng: RNG, evaluate: EvaluateFn, initPoints = 6) {
    this.rng = rng;
    this.evaluate = evaluate;
    for (let i = 0; i < initPoints; i++) {
      this.observed.push(evaluate(Array.from({ length: DIMS }, () => rng.next())));
    }
    this.best = this.observed.reduce((a, b) => (b.fitness > a.fitness ? b : a));
    this.lastSample = this.best.position;
  }

  private kernel(a: number[], b: number[]): number {
    let s = 0;
    for (let d = 0; d < DIMS; d++) {
      const diff = a[d] - b[d];
      s += diff * diff;
    }
    return Math.exp(-s / (2 * this.lengthScale * this.lengthScale));
  }

  /** Surrogate mean + uncertainty at a query point. */
  private surrogate(q: number[]): { mean: number; unc: number } {
    let wSum = 0;
    let fSum = 0;
    let maxW = 0;
    for (const o of this.observed) {
      const w = this.kernel(q, o.position);
      wSum += w;
      fSum += w * o.fitness;
      if (w > maxW) maxW = w;
    }
    const mean = wSum > 1e-9 ? fSum / wSum : this.best.fitness;
    const unc = 1 - maxW; // far from any observation -> high uncertainty
    return { mean, unc };
  }

  step(): OptimizerSnapshot {
    this.iter++;
    // Acquisition: sample many candidates, pick the highest UCB.
    let bestPos: number[] | null = null;
    let bestAcq = -Infinity;
    const fitnessSpan = Math.max(
      1e-6,
      Math.max(...this.observed.map((o) => o.fitness)) -
        Math.min(...this.observed.map((o) => o.fitness)),
    );
    for (let t = 0; t < 64; t++) {
      const q = Array.from({ length: DIMS }, () => this.rng.next());
      const { mean, unc } = this.surrogate(q);
      const acq = mean + this.kappa * unc * fitnessSpan;
      if (acq > bestAcq) {
        bestAcq = acq;
        bestPos = q;
      }
    }
    const chosen = bestPos ?? Array.from({ length: DIMS }, () => this.rng.next());
    const c = this.evaluate(chosen);
    this.observed.push(c);
    this.lastSample = chosen;
    if (c.fitness > this.best.fitness) this.best = c;
    return this.snapshot();
  }

  snapshot(): OptimizerSnapshot {
    // Show recent observations as agents (cap for clarity).
    const recent = this.observed.slice(-18);
    const agents: Agent[] = recent.map((c, i) => ({
      id: i,
      position: c.position,
      fitness: c.fitness,
      role:
        c === this.best
          ? 'best'
          : c.position === this.lastSample
            ? 'sample'
            : 'sample',
    }));
    // mean uncertainty across a small grid, for the visual uncertainty cloud
    let uncAcc = 0;
    const probes = 12;
    for (let i = 0; i < probes; i++) {
      uncAcc += this.surrogate(Array.from({ length: DIMS }, () => this.rng.next())).unc;
    }
    return {
      iteration: this.iter,
      agents,
      best: this.best,
      meta: { uncertainty: uncAcc / probes, observations: this.observed.length },
    };
  }
}
