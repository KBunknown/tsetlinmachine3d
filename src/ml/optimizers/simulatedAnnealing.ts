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
 * Simulated Annealing — a single search point that cools over time. It proposes
 * a neighbour, always accepts improvements, and accepts worse moves with the
 * Metropolis probability exp(Δ/T). The jump radius shrinks as it cools.
 */
export class SimulatedAnnealing implements Optimizer {
  readonly key = 'sa' as const;
  readonly displayName = 'Simulated Annealing';
  private rng: RNG;
  private evaluate: EvaluateFn;
  private current: Candidate;
  best: Candidate;
  private iter = 0;
  private temp = 1.0;
  private readonly cooling = 0.95;

  constructor(rng: RNG, evaluate: EvaluateFn) {
    this.rng = rng;
    this.evaluate = evaluate;
    const start = Array.from({ length: DIMS }, () => rng.next());
    this.current = evaluate(start);
    this.best = this.current;
  }

  step(): OptimizerSnapshot {
    this.iter++;
    const radius = 0.05 + 0.4 * this.temp;
    const trial = clampVec(
      this.current.position.map((x) => x + radius * this.rng.gaussian()),
    );
    const c = this.evaluate(trial);
    const delta = c.fitness - this.current.fitness; // >0 is better
    if (delta > 0 || this.rng.next() < Math.exp(delta / Math.max(1e-6, this.temp * 0.5))) {
      this.current = c;
    }
    if (c.fitness > this.best.fitness) this.best = c;
    this.temp = Math.max(0.02, this.temp * this.cooling);
    return this.snapshot();
  }

  snapshot(): OptimizerSnapshot {
    const agents: Agent[] = [
      { id: 0, position: this.current.position, fitness: this.current.fitness, role: 'normal' },
      { id: 1, position: this.best.position, fitness: this.best.fitness, role: 'best' },
    ];
    return {
      iteration: this.iter,
      agents,
      best: this.best,
      meta: { temperature: this.temp, radius: 0.05 + 0.4 * this.temp },
    };
  }
}
