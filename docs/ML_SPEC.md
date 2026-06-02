# ML Specification — Regression Tsetlin Machine + Metaheuristics

This is the project-local "ML skill". It defines the educational-but-correct
machine-learning core so the visuals are driven by genuine model state.

## Scope

This is a **regression** project (continuous target), never classification.
The whole pipeline runs in the browser in TypeScript. The RTM is a faithful
*educational* implementation of the Regression Tsetlin Machine idea
(Abeyrathna et al., 2020, "The Regression Tsetlin Machine"), extended with
clause weights so we can show positive **and** negative contributions.

## Preprocessing (no data leakage)

1. Parse CSV/XLSX/XLS into a raw table of typed columns.
2. User picks the **target** column; the rest are features.
3. Validate target is regression-suitable: numeric and has enough distinct
   values (reject if it looks categorical / too few unique values).
4. Infer feature types: numeric vs categorical.
5. **Split first** into train/test (seeded shuffle) — all statistics below are
   fit on TRAIN ONLY, then applied to test (prevents leakage):
   - Numeric: median-impute missing, then standardize (mean/std from train).
   - Categorical: mode-impute, one-hot encode (categories learned from train;
     unseen test categories → all-zero).
6. Target: stored raw; min/max learned from train for normalization.

## Booleanization (literals)

The TM consumes bits. For each processed numeric feature we create `bitsPerFeature`
threshold bits from **train quantiles**: `bit_b = (x >= q_b)`. One-hot categorical
columns are already 0/1 bits. For each bit we expose a **literal** and its
**negation** (`1 - bit`). Total literals `L = 2 * numBits`.

## The (weighted) Regression Tsetlin Machine

- `m` clauses. Each clause `j` owns one Tsetlin Automaton per literal, state in
  `[1 .. 2N]` (`N` = 100). A literal is **included** iff state > N.
- Clause output `C_j(x) = AND` of all included literals' values (1/0). An empty
  clause outputs 1 during training and 0 at inference (avoids degenerate all-on).
- Each clause has a fixed **polarity** `p_j ∈ {+1, −1}` (alternating, so half the
  clauses raise and half lower the prediction) and a **non-negative integer
  weight** `w_j ∈ [1, weightCap]` (`weightCap = 8`) giving its strength.
- Normalized prediction `p = clip( (1/T) * Σ_j p_j · w_j · C_j(x), 0, 1 )`.
- Final prediction `ŷ = yMin + p · (yMax - yMin)`.

Because weights are bounded by `weightCap`, the calibrated value of `T` scales
with the number of clauses — hence the `T` search range is `[50, 400]`. During
candidate evaluation the clause count is capped for speed and `T` is scaled by
the same factor to preserve the clauses/T ratio.

### Training (error-driven feedback)

Target normalized to `t = (y - yMin)/(yMax - yMin) ∈ [0,1]`. Per sample:

1. Forward pass → `p`, error `e = t - p`.
2. With probability `|e|` select clauses to give feedback (more error → more
   updates). For each selected clause we decide whether *raising* its activation
   would reduce the error — `wantActive = (e > 0) ? (p_j = +1) : (p_j = −1)`:
   - If `wantActive`: give **Type I** feedback — reinforce automata for literals
     true in `x` (prob `(s−1)/s`) and forget others (prob `1/s`) so the clause
     learns to fire on this pattern; increment its weight if it fired.
   - Otherwise: give **Type II** feedback — include a literal currently *false*
     in `x` so the clause stops matching here; decrement its weight if it fired.
3. `s` (specificity) controls the granularity/fine-ness of pattern learning.
   `T` controls how many clause votes are needed to reach the top of the range.

This reproduces the essential RTM dynamics: clauses learn sub-patterns,
`T` and `s` shape capacity/granularity, and the sum of weighted clause votes is
the continuous output.

## Hyperparameters tuned by the metaheuristics

| name      | meaning                              | typical range |
|-----------|--------------------------------------|---------------|
| clauses   | number of clauses `m`                | 20 – 300      |
| T         | summation threshold                  | 50 – 400      |
| s         | specificity                          | 2 – 12        |
| epochs    | training passes                      | 10 – 60       |
| bitsPerFeature | booleanization resolution       | 3 – 8         |

## Metrics (regression)

MAE, MSE, RMSE, R². MAPE is reported **only when appropriate** (no/near-zero
true values are excluded and we flag it). Computed on the held-out test set.

## Optimization (fitness)

`fitness = -RMSE` on a validation slice of train (or test, configurable), so
higher is better. To keep the browser responsive, candidate evaluation may
subsample rows and cap epochs; the final baseline/optimised models train on the
full configured budget. Each optimiser proposes candidates in the normalized
`[0,1]^d` hypercube which is mapped to the real hyperparameter ranges.

## Baseline vs Optimised

- **Baseline**: a sensible default hyperparameter set, trained once.
- **Optimised**: the best candidate found by the selected metaheuristic, trained
  with the same budget. The metrics panel compares both on identical test data.

## Real-backend integration (future)

The `RTM` class is isolated behind a small interface. A real backend
(e.g. the `pyTsetlinMachine` / `tmu` Regression Tsetlin Machine, or a WASM
build) can replace it by implementing `fit`/`predict`/clause-introspection and
streaming clause activations to the same store shape the visuals read.
