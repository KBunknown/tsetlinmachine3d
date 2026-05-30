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
 * Grey Wolf Optimiser — a pack led by the three fittest wolves: alpha, beta and
 * delta. Every other wolf updates its position toward the mean of the three
 * leaders, while the control parameter `a` shrinks from 2 to 0.
 */
export class GreyWolfOptimizer implements Optimizer {
  readonly key = 'gwo' as const;
  readonly displayName = 'Grey Wolf Optimiser';
  private rng: RNG;
  private evaluate: EvaluateFn;
  private pos: number[][];
  private cand: Candidate[];
  best: Candidate;
  private iter = 0;
  private readonly maxIter = 60;
  private a = 2;
  private leaders: Candidate[] = [];

  constructor(rng: RNG, evaluate: EvaluateFn, popSize = 16) {
    this.rng = rng;
    this.evaluate = evaluate;
    this.pos = Array.from({ length: popSize }, () =>
      Array.from({ length: DIMS }, () => rng.next()),
    );
    this.cand = this.pos.map((p) => evaluate(p));
    this.rankLeaders();
    this.best = this.leaders[0];
  }

  private rankLeaders() {
    const sorted = [...this.cand].sort((a, b) => b.fitness - a.fitness);
    this.leaders = sorted.slice(0, 3);
  }

  step(): OptimizerSnapshot {
    this.iter++;
    this.a = 2 - (2 * this.iter) / this.maxIter;
    const [alpha, beta, delta] = this.leaders;
    const move = (leader: Candidate, x: number, d: number) => {
      const r1 = this.rng.next();
      const r2 = this.rng.next();
      const A = 2 * this.a * r1 - this.a;
      const C = 2 * r2;
      const D = Math.abs(C * leader.position[d] - x);
      return leader.position[d] - A * D;
    };
    for (let i = 0; i < this.pos.length; i++) {
      const next = new Array(DIMS);
      for (let d = 0; d < DIMS; d++) {
        const x1 = move(alpha, this.pos[i][d], d);
        const x2 = move(beta, this.pos[i][d], d);
        const x3 = move(delta, this.pos[i][d], d);
        next[d] = (x1 + x2 + x3) / 3;
      }
      this.pos[i] = clampVec(next);
      this.cand[i] = this.evaluate(this.pos[i]);
    }
    this.rankLeaders();
    if (this.leaders[0].fitness > this.best.fitness) this.best = this.leaders[0];
    return this.snapshot();
  }

  snapshot(): OptimizerSnapshot {
    const roleFor = (c: Candidate): Agent['role'] => {
      if (c === this.leaders[0]) return 'alpha';
      if (c === this.leaders[1]) return 'beta';
      if (c === this.leaders[2]) return 'delta';
      return 'normal';
    };
    const agents: Agent[] = this.cand.map((c, i) => ({
      id: i,
      position: c.position,
      fitness: c.fitness,
      role: roleFor(c),
    }));
    return { iteration: this.iter, agents, best: this.best, meta: { a: this.a } };
  }
}
