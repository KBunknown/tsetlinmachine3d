import type { ClauseView, HyperParams, PredictionView } from './types';
import { RNG } from './rng';

/**
 * Weighted Regression Tsetlin Machine (educational, browser-native).
 *
 * Faithful to the Regression Tsetlin Machine idea (Abeyrathna et al., 2020) and
 * its integer-weighted variant: clauses are conjunctions of literals learned by
 * Tsetlin Automata, and the continuous output is the (normalised) weighted sum
 * of clause votes shaped by the threshold T.
 *
 * Each clause has a fixed POLARITY (half the clauses push the prediction up,
 * half push it down) and a non-negative integer WEIGHT (its contribution
 * strength). This gives genuine positive AND negative numerical contributions —
 * which polarity matters for a given sub-pattern emerges from the data during
 * training. See docs/ML_SPEC.md for the full description.
 */
export class RTM {
  readonly hp: HyperParams;
  readonly numLiterals: number;
  readonly yMin: number;
  readonly yMax: number;
  private readonly N: number; // states per action (include if state > N)
  private readonly maxState: number;
  private ta: Int16Array; // [clauses * numLiterals] automaton states
  private weights: Int32Array; // [clauses] non-negative contribution weights
  private polarity: Int8Array; // [clauses] +1 (push up) or -1 (push down)
  private rng: RNG;
  private readonly weightCap = 8;

  constructor(
    hp: HyperParams,
    numLiterals: number,
    yMin: number,
    yMax: number,
    seed: number,
  ) {
    this.hp = hp;
    this.numLiterals = numLiterals;
    this.yMin = yMin;
    this.yMax = yMax;
    this.N = 100; // resolution of each Tsetlin Automaton
    this.maxState = 2 * this.N;
    this.rng = new RNG(seed ^ 0x5bd1e995);
    const m = hp.clauses;
    this.ta = new Int16Array(m * numLiterals);
    this.weights = new Int32Array(m);
    this.polarity = new Int8Array(m);
    // Initialise automata at the "exclude" boundary so clauses start near-empty
    // (they fire broadly) and then specialise. Weights start at 1; clause
    // polarity alternates so half raise and half lower the prediction.
    for (let i = 0; i < this.ta.length; i++) {
      this.ta[i] = this.rng.next() < 0.5 ? this.N : this.N + 1;
    }
    for (let j = 0; j < m; j++) {
      this.weights[j] = 1;
      this.polarity[j] = j % 2 === 0 ? 1 : -1;
    }
  }

  private included(idx: number): boolean {
    return this.ta[idx] > this.N;
  }

  private inc(idx: number) {
    if (this.ta[idx] < this.maxState) this.ta[idx]++;
  }

  private dec(idx: number) {
    if (this.ta[idx] > 1) this.ta[idx]--;
  }

  /** Clause output: AND over included literals. Empty clause -> `emptyVal`. */
  private clauseOutput(lits: Uint8Array, j: number, emptyVal: number): number {
    const base = j * this.numLiterals;
    let anyIncluded = false;
    for (let k = 0; k < this.numLiterals; k++) {
      if (this.included(base + k)) {
        anyIncluded = true;
        if (lits[k] === 0) return 0;
      }
    }
    return anyIncluded ? 1 : emptyVal;
  }

  /** Normalised prediction in [0,1]. */
  private predictNorm(lits: Uint8Array): number {
    let vote = 0;
    const m = this.hp.clauses;
    for (let j = 0; j < m; j++) {
      if (this.clauseOutput(lits, j, 0) === 1) vote += this.polarity[j] * this.weights[j];
    }
    const p = vote / this.hp.T;
    return p < 0 ? 0 : p > 1 ? 1 : p;
  }

  /** Predict a target value for one encoded sample. */
  predict(lits: Uint8Array): number {
    return this.yMin + this.predictNorm(lits) * (this.yMax - this.yMin);
  }

  /**
   * Type I feedback — teach the clause to recognise / keep matching this input
   * (drives clause output toward 1 on this pattern and sharpens the literals).
   */
  private typeI(lits: Uint8Array, j: number, output: number) {
    const base = j * this.numLiterals;
    const s = this.hp.s;
    const pReinforce = (s - 1) / s;
    for (let k = 0; k < this.numLiterals; k++) {
      const idx = base + k;
      if (output === 1 && lits[k] === 1) {
        // boost literals that support an active clause
        if (this.rng.next() < pReinforce) this.inc(idx);
      } else {
        // forget literals when the clause is inactive or the literal is false
        if (this.rng.next() < 1 / s) this.dec(idx);
      }
    }
  }

  /**
   * Type II feedback — make an over-firing clause stop matching this input by
   * including a literal that is currently false here.
   */
  private typeII(lits: Uint8Array, j: number, output: number) {
    if (output !== 1) return;
    const base = j * this.numLiterals;
    for (let k = 0; k < this.numLiterals; k++) {
      const idx = base + k;
      if (lits[k] === 0 && !this.included(idx)) this.inc(idx);
    }
  }

  /** One stochastic feedback step for a single (encoded) training sample. */
  private update(lits: Uint8Array, tNorm: number) {
    const m = this.hp.clauses;
    // Forward pass capturing clause outputs (empty clause counts as active).
    const outputs = new Uint8Array(m);
    let vote = 0;
    for (let j = 0; j < m; j++) {
      const o = this.clauseOutput(lits, j, 1);
      outputs[j] = o;
      if (o === 1) vote += this.polarity[j] * this.weights[j];
    }
    const pNorm = Math.max(0, Math.min(1, vote / this.hp.T));
    const err = tNorm - pNorm; // >0 under-predict, <0 over-predict
    const pFeedback = Math.min(1, Math.abs(err));
    if (pFeedback <= 0) return;

    // If we under-predict we want a higher vote: positive clauses should fire
    // (Type I) and negative clauses should stop firing (Type II). If we
    // over-predict, the roles swap. `wantActive` says, per clause, whether
    // raising its activation would reduce the error.
    const raise = err > 0;
    for (let j = 0; j < m; j++) {
      if (this.rng.next() > pFeedback) continue;
      const o = outputs[j];
      const pos = this.polarity[j] === 1;
      const wantActive = raise ? pos : !pos;
      if (wantActive) {
        this.typeI(lits, j, o);
        if (o === 1 && this.weights[j] < this.weightCap) this.weights[j]++;
      } else {
        this.typeII(lits, j, o);
        if (o === 1 && this.weights[j] > 1) this.weights[j]--;
      }
    }
  }

  /** Train for one epoch over the encoded matrix (shuffled). */
  trainEpoch(encoded: Uint8Array[], y: number[]) {
    const range = this.yMax - this.yMin;
    const order = this.rng.shuffle(encoded.map((_, i) => i));
    for (const i of order) {
      const tNorm = Math.max(0, Math.min(1, (y[i] - this.yMin) / range));
      this.update(encoded[i], tNorm);
    }
  }

  /** Convenience: train for the configured number of epochs. */
  fit(encoded: Uint8Array[], y: number[], epochs = this.hp.epochs) {
    for (let e = 0; e < epochs; e++) this.trainEpoch(encoded, y);
  }

  /** Predict an array of encoded samples. */
  predictMany(encoded: Uint8Array[]): number[] {
    return encoded.map((l) => this.predict(l));
  }

  /**
   * Full prediction breakdown for the 3D visualisation of a single sample.
   * `maxLiteralsPerClause` keeps the included-literal lists light for rendering.
   */
  getView(
    lits: Uint8Array,
    literalNames: string[],
    trueValue: number,
    maxLiteralsPerClause = 14,
  ): PredictionView {
    const m = this.hp.clauses;
    const range = this.yMax - this.yMin;
    const clauses: ClauseView[] = [];
    for (let j = 0; j < m; j++) {
      const base = j * this.numLiterals;
      const included: number[] = [];
      for (let k = 0; k < this.numLiterals; k++) {
        if (this.included(base + k)) {
          if (included.length < maxLiteralsPerClause) included.push(k);
        }
      }
      const active = this.clauseOutput(lits, j, 0) === 1;
      const signedWeight = this.polarity[j] * this.weights[j];
      const contributionNorm = active ? signedWeight / this.hp.T : 0;
      clauses.push({
        index: j,
        active,
        weight: signedWeight,
        includedLiterals: included,
        contribution: contributionNorm * range,
      });
    }
    const predicted = this.predict(lits);
    return {
      literals: Array.from(lits),
      literalNames,
      clauses,
      predicted,
      trueValue,
      error: predicted - trueValue,
      yMin: this.yMin,
      yMax: this.yMax,
    };
  }
}
