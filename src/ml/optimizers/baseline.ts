import {
  type Agent,
  type Candidate,
  type EvaluateFn,
  type Optimizer,
  type OptimizerSnapshot,
} from './types';

/**
 * Baseline — "no optimisation". It evaluates a single sensible default
 * hyperparameter set and never moves. Used as the control in the comparison.
 */
export class BaselineOptimizer implements Optimizer {
  readonly key = 'baseline' as const;
  readonly displayName = 'Baseline / No Optimisation';
  best: Candidate;
  private iter = 0;

  constructor(evaluate: EvaluateFn, defaultPosition: number[]) {
    this.best = evaluate(defaultPosition);
  }

  step(): OptimizerSnapshot {
    this.iter++;
    return this.snapshot();
  }

  snapshot(): OptimizerSnapshot {
    const agents: Agent[] = [
      { id: 0, position: this.best.position, fitness: this.best.fitness, role: 'best' },
    ];
    return { iteration: this.iter, agents, best: this.best, meta: {} };
  }
}
