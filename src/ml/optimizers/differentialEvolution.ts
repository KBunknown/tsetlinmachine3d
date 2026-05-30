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
 * Differential Evolution (DE/rand/1/bin) — for each target vector it builds a
 * mutant from the weighted difference of two random members added to a third,
 * crosses it with the target, and keeps whichever is fitter (greedy selection).
 */
export class DifferentialEvolution implements Optimizer {
  readonly key = 'de' as const;
  readonly displayName = 'Differential Evolution';
  private rng: RNG;
  private evaluate: EvaluateFn;
  private cand: Candidate[];
  best: Candidate;
  private iter = 0;
  private readonly F = 0.6; // differential weight
  private readonly CR = 0.9; // crossover probability
  private lastTrialIdx = -1;

  constructor(rng: RNG, evaluate: EvaluateFn, popSize = 16) {
    this.rng = rng;
    this.evaluate = evaluate;
    this.cand = Array.from({ length: popSize }, () =>
      evaluate(Array.from({ length: DIMS }, () => rng.next())),
    );
    this.best = this.cand.reduce((a, b) => (b.fitness > a.fitness ? b : a));
  }

  step(): OptimizerSnapshot {
    this.iter++;
    const n = this.cand.length;
    for (let i = 0; i < n; i++) {
      // pick three distinct indices != i
      let a = i;
      let b = i;
      let c = i;
      while (a === i) a = this.rng.int(0, n - 1);
      while (b === i || b === a) b = this.rng.int(0, n - 1);
      while (c === i || c === a || c === b) c = this.rng.int(0, n - 1);
      const xa = this.cand[a].position;
      const xb = this.cand[b].position;
      const xc = this.cand[c].position;
      const jRand = this.rng.int(0, DIMS - 1);
      const trial = new Array(DIMS);
      for (let d = 0; d < DIMS; d++) {
        if (this.rng.next() < this.CR || d === jRand) {
          trial[d] = xa[d] + this.F * (xb[d] - xc[d]); // mutation
        } else {
          trial[d] = this.cand[i].position[d];
        }
      }
      const trialCand = this.evaluate(clampVec(trial));
      if (trialCand.fitness >= this.cand[i].fitness) {
        this.cand[i] = trialCand; // greedy replacement
        this.lastTrialIdx = i;
      }
      if (trialCand.fitness > this.best.fitness) this.best = trialCand;
    }
    return this.snapshot();
  }

  snapshot(): OptimizerSnapshot {
    const agents: Agent[] = this.cand.map((c, i) => ({
      id: i,
      position: c.position,
      fitness: c.fitness,
      role: c === this.best ? 'best' : i === this.lastTrialIdx ? 'trial' : 'normal',
    }));
    return { iteration: this.iter, agents, best: this.best, meta: { F: this.F, CR: this.CR } };
  }
}
