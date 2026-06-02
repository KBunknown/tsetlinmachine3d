# Tsetlin Machine 3D — Regression + Metaheuristic Search

A spacious, professional **3D educational simulation** that explains how a
**Regression Tsetlin Machine (RTM)** turns logic clauses into a continuous
numerical prediction, and how **metaheuristic search algorithms** hunt for
better RTM hyperparameters.

It is built to feel like a polished scientific instrument — an observatory of
linked stations floating in space — rather than a crowded dashboard. The visual
language is deliberately **not** a neural network: a Tsetlin Machine is a
clause-based, logic-driven system, so it is drawn as a *logic constellation* of
crystalline clauses that ignite on the input and fire weighted votes into a
prediction core.

> Everything you see is driven by the real, uploaded dataset and the real model
> state. The RTM and all six metaheuristics run live in your browser.

---

## What this project demonstrates

Modern research on Tsetlin Machines often hybridises them with metaheuristic
(nature-inspired) optimisers to tune their hyperparameters automatically. This
app makes that idea **visible and intuitive**:

1. **The search problem.** Choosing good RTM hyperparameters (clauses, `T`, `s`,
   epochs, booleanisation resolution) is a black-box optimisation problem. The
   app shows candidates flying over a fitness landscape, receiving scores, and
   converging on better configurations.
2. **The model itself.** It shows, step by step, how booleanised features become
   literals, how clauses activate, how active clauses contribute positive and
   negative numbers, how those are aggregated, and how the result becomes one
   continuous prediction compared against the true value.

It directly contrasts a **Baseline RTM** (a sensible default) against an
**Optimised RTM** (the best configuration found by the chosen metaheuristic) on
the same held-out test set.

---

## What a Regression Tsetlin Machine is *in this app*

A Tsetlin Machine learns **propositional logic clauses** instead of weights in a
network. For regression (the *Regression Tsetlin Machine*, Abeyrathna et al.,
2020) the continuous output is the **normalised sum of clause votes**, shaped by
the threshold `T`.

This app implements a faithful, browser-native **weighted RTM**:

- **Literals.** Each feature is booleanised into threshold bits
  (`feature ≥ q`); every bit also has a negation. These are the *literals*.
- **Clauses.** Each clause is a conjunction (logical AND) of the literals it has
  *included*. The include/exclude decision for every literal is learned by a
  **Tsetlin Automaton** (a small state machine), exactly as in a real TM.
- **Activation.** A clause **fires** (outputs 1) only when all of its included
  literals are satisfied by the current input; otherwise it stays inert.
- **Weighted contributions.** Each clause has a fixed **polarity** (half the
  clauses push the prediction up, half push it down) and a non-negative integer
  **weight** (its contribution strength), as in the integer-weighted RTM. A
  firing clause therefore contributes a positive *or* negative number; which
  polarity ends up mattering for a given sub-pattern emerges from the data.
- **Prediction.** `ŷ = yMin + clip( Σ wⱼ·Cⱼ(x) / T , 0, 1 ) · (yMax − yMin)` — a
  single continuous value, never a class.
- **Training.** Error-driven Type I / Type II feedback teaches clauses to
  recognise sub-patterns; `s` controls pattern granularity and `T` controls how
  many votes are needed to span the target range.

Full details are in [`docs/ML_SPEC.md`](docs/ML_SPEC.md).

> **Is this a "real" Tsetlin Machine?** It is a real, working RTM
> implementation in TypeScript — conceptually correct and genuinely learning. On
> the built-in demo the baseline reaches R² ≈ 0.75 and the optimised model
> R² ≈ 0.85–0.87. It is an *educational* engine rather than a hardware-optimised
> research library; see **Integrating a real backend** below.

---

## How the metaheuristic optimisation works

Each optimiser searches the normalised hyperparameter space `[0,1]⁵`
(`clauses, T, s, epochs, bitsPerFeature`). For every candidate it trains a small
RTM and scores it (fitness = `−RMSE` on a validation slice carved from the
training set — never the test set). Better candidates glow greener and rise on
the landscape; the incumbent best pulses; the swarm converges over iterations.

Each algorithm has a distinct visual personality:

| Algorithm | Idea | Visual personality |
|-----------|------|--------------------|
| **Bat Algorithm** | frequency-tuned flyers + local search | echolocating agents homing on the best |
| **Simulated Annealing** | Metropolis acceptance, cooling | one point, hot→cool, shrinking jump ring |
| **Whale Optimisation** | encircle / bubble-net spiral | a logarithmic spiral around the prey |
| **Bayesian Optimisation** | surrogate + UCB acquisition | sampled points + an uncertainty dome |
| **Grey Wolf Optimiser** | alpha/beta/delta leadership | three highlighted leaders guiding the pack |
| **Differential Evolution** | difference-vector mutation + greedy selection | trial vectors replacing weaker targets |
| **Baseline / No Optimisation** | a single fixed default | the control — one static point |

The convergence chart on the right plots the best validation RMSE per iteration.

---

## Uploading data (CSV / Excel)

Click **⬆ Upload** and choose a file:

- **CSV** (`.csv`, `.txt`)
- **Excel** (`.xlsx`, `.xls`) — the first sheet is read

The first row is treated as the header. Or click **✦ Demo** to load a built-in,
learnable *energy-efficiency* dataset (numeric features + a categorical
orientation + a continuous `heating_load` target, with a few missing values to
exercise imputation).

### Choosing a target column

After parsing, a **preview modal** appears. Pick the **target column** from the
selector (or click a column header in the table). The app:

- treats the target as the **regression target** and all other columns as input
  **features**;
- **validates** the target is suitable for regression (numeric, with enough
  distinct values) and warns if it looks categorical;
- lets you re-open this any time with the **target ↺** button.

Press **Preprocess & Train Baseline →** to continue.

---

## How preprocessing is handled (no data leakage)

Order matters — the dataset is **split first**, then every statistic is fit on
the **training partition only** and applied to test:

1. Rows without a usable numeric target are dropped.
2. Seeded shuffle → **train / test split** (the test slider sets the fraction).
3. Feature types inferred (numeric vs categorical) from train.
4. **Numeric:** median-impute missing values, then standardise (train mean/std).
5. **Categorical:** mode-impute, **one-hot encode** (categories learned from
   train; unseen test categories map to all-zeros; high-cardinality columns are
   capped to the most frequent categories).
6. **Booleanisation:** each processed feature is split into threshold bits from
   **train quantiles**; one-hot columns collapse to a single bit. Each bit and
   its negation become literals.

The dataset station in 3D reflects this: numeric columns glow cyan, categorical
amber, the target green, and a red marker flags columns that had missing values.

---

## Reading the 3D visualisation

The stage flows left → right in pipeline order:

`Dataset → Search Space → Clause Chamber → Prediction`

- **Dataset** — your columns as glowing cores (cyan numeric, amber categorical,
  green target) with a train/test summary.
- **Search Space** — the metaheuristic. Agents float over a grid where the X/Z
  axes are the two leading hyperparameters and **height + green** encode
  fitness. The pulsing beacon is the best candidate so far.
- **Clause Chamber** — the RTM. On the left, **literals** light up cyan when
  true. **Clause prisms** ignite when all their included literals are satisfied
  and fire a **beam** into the aggregator — **cyan for a positive contribution,
  amber for a negative one**, thickness ∝ magnitude. The aggregator (Σ) sums the
  votes.
- **Prediction** — the continuous output on a value axis: a **cyan predicted
  marker**, a **green true-value marker**, and the **rose error** drawn as the
  gap between them, with a numeric readout above.

Colour semantics are consistent everywhere: **cyan = positive / signal on**,
**amber = negative / off**, **violet = search agents**, **green = best / true**,
**rose = error**.

Drag to orbit, scroll to zoom. The caption (top-right) narrates the current
stage in plain language.

### Controls

- **Upload / Demo / target ↺** — data source and target selection
- **Optimisation algorithm** — the seven options above
- **Train / test split**, **Search budget** (iterations), **Random seed**
- **▶ Run / ❚❚ Pause**, **⏭ Step** (advance one iteration), **⟲ Reset**
- **Speed** — animation/iteration rate
- **Sample** — choose which test sample is visualised in the Clause Chamber and
  Prediction core
- **base / opt** toggle (Predicted-vs-True chart) — switch the visualised model

---

## Reading the regression metrics

All metrics are computed on the **held-out test set** and compare Baseline vs
Optimised, with a colour-coded delta:

- **MAE** — mean absolute error (same units as the target)
- **MSE** — mean squared error
- **RMSE** — root mean squared error (the search objective)
- **R²** — coefficient of determination (1.0 is perfect; higher is better)
- **MAPE %** — mean absolute percentage error, reported **only when
  appropriate** (samples with near-zero true values are excluded, and the count
  is noted; if too many targets are near zero it is suppressed)

Because the optimiser minimises **RMSE**, it is normal and instructive to see
RMSE/R² improve while a secondary metric like MAPE occasionally does not — the
app reports this honestly rather than hiding it.

The **Convergence** chart shows best validation RMSE over iterations, and
**Predicted vs True** scatters test predictions against the ideal diagonal.

---

## What is educational simulation

The optimisers are standard, faithful implementations. The RTM is a genuine,
working Regression Tsetlin Machine written for the browser — it really learns
from your data — but it is tuned for clarity and interactivity rather than
raw research throughput:

- Candidate evaluations during search are deliberately **capped** (a subsample of
  rows, a clause/epoch ceiling) so the optimisation animates smoothly without a
  web worker. The final Baseline and Optimised models train on the full budget.
- Signed clause weights are an educational extension to make positive/negative
  contributions visible.

None of the visuals are fake: every literal, clause activation, contribution and
prediction is read directly from the live model on your chosen sample.

---

## Integrating a real Tsetlin Machine backend later

The model is isolated behind a small surface (`fit` / `predict` /
`getView` for clause introspection) in [`src/ml/rtm.ts`](src/ml/rtm.ts), and the
search/evaluation layer in [`src/ml/search.ts`](src/ml/search.ts). To swap in a
production backend (for example the `tmu` / `pyTsetlinMachine` Regression Tsetlin
Machine, or a WASM build):

1. Implement the same interface (train, predict, and expose per-clause
   include/exclude state, weights and activations).
2. Have it stream clause activations into the same store shape the scene reads
   (`PredictionView` in [`src/ml/types.ts`](src/ml/types.ts)).
3. Point `SearchContext.makeEvaluator` at the backend (e.g. via an HTTP/RPC call
   or a worker) — the optimisers and the entire 3D visualisation are unchanged.

---

## Tech stack

React · TypeScript · Vite · Three.js · React Three Fiber · Drei ·
@react-three/postprocessing (bloom) · Zustand (state) · Recharts (charts) ·
PapaParse (CSV) · SheetJS/xlsx (Excel).

Project guidance lives in [`docs/DESIGN.md`](docs/DESIGN.md) (visual/product
principles) and [`docs/ML_SPEC.md`](docs/ML_SPEC.md) (the ML contract). These act
as lightweight project-local "skills" that keep the implementation coherent.

---

## How to Run

### 1. Install Node.js

Install Node.js 18 or newer.

### 2. Install dependencies

```bash
npm install
```

### 3. Start the development server

```bash
npm run dev
```

Then open the printed local URL (default <http://localhost:5173>) in your
browser.

### 4. Build for production (optional)

```bash
npm run build
npm run preview
```

---

## Project structure

```
src/
  ml/                 machine-learning core (runs in the browser)
    rng.ts            seedable PRNG (reproducible runs)
    preprocess.ts     leakage-safe split, impute, encode
    binarize.ts       booleanisation into literals
    rtm.ts            the Regression Tsetlin Machine
    metrics.ts        MAE / MSE / RMSE / R² / MAPE
    search.ts         hyperparameter mapping, fitness, full-budget training
    optimizers/       bat, SA, whale, GWO, DE, Bayesian, baseline
  scene/              the 3D stage (R3F): data, search, clauses, prediction
  ui/                 glass-morphism overlays: controls, metrics, transport
  store/useStore.ts   Zustand store orchestrating the whole pipeline
  data/               CSV/Excel parsing + the built-in demo dataset
docs/                 DESIGN.md and ML_SPEC.md (project guidance)
```

---

## License

MIT — for research, teaching and demonstration.
