import { RNG } from '../rng';
import {
  type Agent,
  type Candidate,
  type EvaluateFn,
  type Optimizer,
  type OptimizerSnapshot,
  DIMS,
  clampVec,
} from './types';

/**
 * Bat Algorithm — echolocating flyers. Each bat adjusts its frequency and
 * velocity toward the current best; with low pulse rate it does a local random
 * walk near the best. Loudness (A) and pulse rate (r) anneal over time.
 */
export class BatOptimizer implements Optimizer {
  readonly key = 'bat' as const;
  readonly displayName = 'Bat Algorithm';
  private rng: RNG;
  private evaluate: EvaluateFn;
  private pos: number[][];
  private vel: number[][];
  private cand: Candidate[];
  best: Candidate;
  private iter = 0;
  private A = 0.9; // loudness
  private r = 0.1; // pulse emission rate
  private readonly r0 = 0.1;
  private readonly fmin = 0;
  private readonly fmax = 0.1;

  constructor(rng: RNG, evaluate: EvaluateFn, popSize = 16) {
    this.rng = rng;
    this.evaluate = evaluate;
    this.pos = Array.from({ length: popSize }, () =>
      Array.from({ length: DIMS }, () => rng.next()),
    );
    this.vel = this.pos.map(() => Array.from({ length: DIMS }, () => 0));
    this.cand = this.pos.map((p) => evaluate(p));
    this.best = this.cand.reduce((a, b) => (b.fitness > a.fitness ? b : a));
  }

  step(): OptimizerSnapshot {
    this.iter++;
    const n = this.pos.length;
    for (let i = 0; i < n; i++) {
      const f = this.fmin + (this.fmax - this.fmin) * this.rng.next();
      for (let d = 0; d < DIMS; d++) {
        this.vel[i][d] += (this.pos[i][d] - this.best.position[d]) * f;
      }
      let trial = this.pos[i].map((x, d) => x + this.vel[i][d]);
      if (this.rng.next() > this.r) {
        // local search around the best, step scaled by mean loudness
        trial = this.best.position.map((x) => x + 0.04 * this.A * this.rng.gaussian());
      }
      trial = clampVec(trial);
      const c = this.evaluate(trial);
      if (c.fitness > this.cand[i].fitness && this.rng.next() < this.A) {
        this.pos[i] = trial;
        this.cand[i] = c;
      }
      if (c.fitness > this.best.fitness) this.best = c;
    }
    // Anneal loudness and pulse rate.
    this.A = Math.max(0.05, this.A * 0.97);
    this.r = this.r0 * (1 - Math.exp(-0.08 * this.iter));
    return this.snapshot();
  }

  snapshot(): OptimizerSnapshot {
    const agents: Agent[] = this.cand.map((c, i) => ({
      id: i,
      position: c.position,
      fitness: c.fitness,
      role: c === this.best ? 'best' : 'normal',
    }));
    return {
      iteration: this.iter,
      agents,
      best: this.best,
      meta: { loudness: this.A, pulseRate: this.r },
    };
  }
}
