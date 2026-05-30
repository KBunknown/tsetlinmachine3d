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
 * Whale Optimisation Algorithm — humpback "bubble-net" hunting. Whales either
 * encircle the best prey or spiral toward it (logarithmic spiral), while a
 * shrinking coefficient `a` trades exploration for exploitation.
 */
export class WhaleOptimizer implements Optimizer {
  readonly key = 'whale' as const;
  readonly displayName = 'Whale Optimisation';
  private rng: RNG;
  private evaluate: EvaluateFn;
  private pos: number[][];
  private cand: Candidate[];
  best: Candidate;
  private iter = 0;
  private readonly maxIter = 60;
  private a = 2;

  constructor(rng: RNG, evaluate: EvaluateFn, popSize = 16) {
    this.rng = rng;
    this.evaluate = evaluate;
    this.pos = Array.from({ length: popSize }, () =>
      Array.from({ length: DIMS }, () => rng.next()),
    );
    this.cand = this.pos.map((p) => evaluate(p));
    this.best = this.cand.reduce((x, y) => (y.fitness > x.fitness ? y : x));
  }

  step(): OptimizerSnapshot {
    this.iter++;
    this.a = Math.max(0, 2 - (2 * this.iter) / this.maxIter);
    const n = this.pos.length;
    const b = 1; // spiral shape constant
    for (let i = 0; i < n; i++) {
      const next = new Array(DIMS);
      const p = this.rng.next();
      const l = this.rng.range(-1, 1);
      for (let d = 0; d < DIMS; d++) {
        const r = this.rng.next();
        const A = 2 * this.a * r - this.a;
        const C = 2 * this.rng.next();
        if (p < 0.5) {
          if (Math.abs(A) < 1) {
            // encircle best
            const D = Math.abs(C * this.best.position[d] - this.pos[i][d]);
            next[d] = this.best.position[d] - A * D;
          } else {
            // explore toward a random whale
            const rand = this.pos[(Math.random() * n) | 0];
            const D = Math.abs(C * rand[d] - this.pos[i][d]);
            next[d] = rand[d] - A * D;
          }
        } else {
          // spiral toward best
          const D = Math.abs(this.best.position[d] - this.pos[i][d]);
          next[d] = D * Math.exp(b * l) * Math.cos(2 * Math.PI * l) + this.best.position[d];
        }
      }
      this.pos[i] = clampVec(next);
      this.cand[i] = this.evaluate(this.pos[i]);
      if (this.cand[i].fitness > this.best.fitness) this.best = this.cand[i];
    }
    return this.snapshot();
  }

  snapshot(): OptimizerSnapshot {
    const agents: Agent[] = this.cand.map((c, i) => ({
      id: i,
      position: c.position,
      fitness: c.fitness,
      role: c === this.best ? 'best' : 'normal',
    }));
    return { iteration: this.iter, agents, best: this.best, meta: { a: this.a } };
  }
}
