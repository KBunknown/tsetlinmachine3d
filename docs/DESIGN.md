# Design Guidance — Tsetlin Machine 3D

This file is the project-local "design skill". It encodes the product, visual,
and interaction principles every part of the app must follow. Treat it as the
source of truth when adding or changing UI.

## Product intent

A polished 3D **educational simulation and research demo**, not a dashboard.
It explains two things to a lecturer/examiner with zero prior knowledge:

1. How **metaheuristic search** explores Regression Tsetlin Machine (RTM)
   hyperparameters and improves a candidate over time.
2. How an **RTM uses clauses** (logic conjunctions of literals) to produce a
   **continuous numerical prediction**.

## Anti-goals

- Do **not** draw neurons, layers, or a neural-network graph. A TM is a
  logic/automata system, not a neural net.
- Do **not** show class output nodes. The output is a single real number.
- Do **not** make a crowded dashboard. Space and calm are features.
- Do **not** invent visuals disconnected from the uploaded data/model state.

## Visual language

Theme: deep space / observatory. Near-black indigo background, volumetric
glow (bloom), thin emissive lines, glass-morphism DOM panels. Generous empty
space. Everything that "carries information" glows; structure is matte.

Color semantics (consistent everywhere):
- Cyan (`#38e1ff`)   = positive clause contribution, signal "on", data flow.
- Amber (`#ffb347`)  = negative clause contribution, "off"/negated.
- Violet (`#a06bff`) = search agents / metaheuristic.
- Green (`#54ffb0`)  = the best / optimised result, true-value target.
- Red/rose (`#ff5d73`)= prediction error.
- Muted slate        = inactive / structural.

### Metaphor: the RTM is a "logic constellation", not a network

- Features become **booleanized signal pillars** on the left (each threshold
  bit is a small light: lit = literal true).
- Clauses are **floating crystalline prisms** in a chamber. A clause is a
  conjunction (AND) of included literals. When all its included literals are
  satisfied the prism **ignites**; otherwise it stays dark/inert.
- Each active clause emits a **weighted beam** (cyan for +weight, amber for
  -weight) toward a central **Prediction Core**.
- The Core **aggregates** the weighted clause votes and resolves them into one
  glowing number. A green **target marker** shows the true value; the gap
  between predicted and true is drawn as the **error**.

### Metaphor: search is a "fitness landscape", not a swarm of dots

- A 3D terrain (floor plane) where two primary hyperparameters map to X/Z
  (number of clauses, T threshold) and **fitness maps to height + color**.
- Candidates are agents flying over the terrain; each agent = one hyperparameter
  combination. Better fitness = higher/greener. The **incumbent best** pulses.
- Each algorithm has a distinct *personality* (motion + emitter), but they all
  share the same landscape so they are comparable.

## Algorithm personalities

- Bat Algorithm — flapping flyers emitting echolocation ping rings.
- Simulated Annealing — a single point, color = temperature (hot→cool), jump
  radius shrinks as it cools.
- Whale Optimisation — agents spiral inward toward the best (logarithmic spiral).
- Bayesian Optimisation — sparse sampled points + a translucent uncertainty
  surface that tightens where sampled.
- Grey Wolf Optimiser — alpha/beta/delta highlighted; pack orients to their mean.
- Differential Evolution — mutation/difference vectors drawn as arrows between
  candidates; trial replaces target on success.

## Layout (single stage, DOM overlays)

The 3D canvas is the full-screen stage. Stations are spatially separated and
linked by faint flow lines in pipeline order:

`Data  →  Search Space  →  RTM Clause Chamber  →  Prediction Core`

DOM overlays (glass panels), never blocking the stage:
- Left: **Control Panel** (upload, target, optimiser, split, seed, transport).
- Right: **Metrics Panel** (baseline vs optimised table + convergence/error charts).
- Bottom: **Transport** (run/pause/step/reset, speed, sample selector).
- A guided **caption** strip narrates the current pipeline stage (3B1B clarity).

## Interaction principles

- Smooth, eased motion. No abrupt teleporting. Camera gently orbitable.
- One clear focal action at a time; the caption tells the viewer what to watch.
- Controls are minimal and grouped; advanced detail is progressively disclosed.
- Everything is driven by real store state derived from the uploaded dataset.
