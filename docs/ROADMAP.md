# Roadmap

A living document. Phases are ordered by dependency — each one exists because
the phases after it cannot be trusted without it.

**Build order within that is by complexity**, simplest useful calculation
first. A phase may therefore start before the phase above it finishes, wherever
the inputs it would inherit can be typed in by hand in the meantime. The
sequencing below still says what depends on what; it no longer implies that
nothing in Phase 2 may exist until all of Phase 1 does.

The per-module capability lists live in
`apps/desktop/src/modules/planned.ts` and are rendered inside the app. This
document is about **sequencing**: what gets built when, and why in that order.

---

## Phase 0 — Foundation ✅

Shipped. Nothing engineering-specific, everything else.

- pnpm + turbo + Cargo workspace
- Tauri v2 shell, module rail, 12 module slots
- Per-user NSIS installer, desktop and Start Menu shortcuts
- Signed over-the-air updates from GitHub Releases
- CI (typecheck, tests, clippy, fmt) and a tagged release pipeline
- `atlas-core` vocabulary: corners, frames, units, parameters
- `atlas-solve` study definition and design-space sampling

---

## Phase 1 — Vehicle and Kinematics

**Why first:** every downstream number is a function of geometry and mass. A
load transfer calculation with a guessed roll centre is not an approximation,
it is a fabrication.

- Vehicle definition: masses, CG, inertia, dimensions, datum
- Vehicle file format — save, load, versioned schema, migration path
- Hardpoint table with sign convention on import
- Double-wishbone kinematic solve: camber, toe, caster, scrub, track change
- Instant centres, roll centre migration, anti-dive / anti-squat / anti-lift
- Motion ratio and installation ratio, including non-linearity
- Motion curves plotted against travel

**Done when** a real car's hardpoints can be entered and Atlas reproduces the
camber and roll-centre curves the team already trusts from another tool.

---

## Phase 2 — Elastic package

**Why here:** with geometry solved, rates are what turn geometry into attitude.
This is also the first phase that produces numbers an engineer changes at a
test day.

**Started ahead of Phase 1, deliberately.** The build order is by complexity,
not by dependency, so the first thing shipped is the simplest calculation that
produces a number worth checking. Ride and roll needs hardpoints only insofar
as it needs a motion ratio and a roll centre height, and both can be typed in
until Kinematics can derive them. Phase 1 then replaces two inputs rather than
introducing the calculation.

- ✅ Wheel rate and ride rate from spring rate and motion ratio
- ✅ Roll rate per axle — springs, bar, and tire in series
- ✅ Roll gradient, roll axis height at the CG, and the roll moment arm
- ✅ Lateral load transfer distribution, split geometric / elastic / unsprung
- Pitch, heave and warp rates
- Anti-roll bar rates from blade and drop-link geometry, rather than entered
  as a rate at the wheel
- Motion ratio as a curve against travel, rather than a single value
- Damper force–velocity curves and damping ratios per mode
- Bump stop and packer engagement

**Done when** a setup change on paper predicts the corner loads and attitude
seen on the scales and on the dampers.

---

## Phase 3 — Tires

**Why here:** tires convert load into force. Without them, Phase 2's load
numbers cannot become grip or balance numbers.

- `.tir` import for Pacejka Magic Formula coefficient sets
- Slip curves, load sensitivity, camber sensitivity at the operating point
- Friction ellipse and combined slip
- Temperature and pressure windows
- Raw TTC import and fitting, with fit quality reported honestly

**Done when** a given corner load and slip angle produce a lateral force that
matches the tire data supplier's own plots.

---

## Phase 4 — Quasi-static simulation

**Why here:** the first phase that answers a question an engineer actually
asks — "what does the car do?" — rather than describing what it is.

- Ride and roll solve: attitude and corner loads at a commanded g
- Skidpad: steady-state lateral acceleration and limit balance
- Ride-height and rake sweeps
- Every run records the exact `ParameterSet` that produced it

**Done when** predicted skidpad lateral g and balance sit within a defensible
band of measured data.

---

## Phase 5 — Optimizer and Results

**Why here:** this is the point of the application, and it is deliberately
*not* first. An optimizer wired to a model nobody trusts produces confident,
precise, wrong answers faster than a human can produce careful ones.

- Implement `Evaluator` over the Phase 4 solvers
- Design variable picker spanning every module's parameters
- Sweeps and full factorials (sampling already exists)
- Latin hypercube sampling and directed multi-objective search
- Parallel evaluation with progress and cancellation
- Sensitivity ranking — which parameters actually move the objective
- Pareto fronts where objectives genuinely conflict
- Results table, comparison view, plots, CSV export, saved baselines

**Done when** an overnight study on a real package returns a change list an
engineer is willing to bolt to the car.

---

## Phase 6 — Aero, steering, compliance

**Why after the optimizer:** each of these refines an answer Atlas can already
produce. Adding them earlier means more parameters before there is anything to
optimise against.

- Aero maps against ride height, rake, roll and yaw; coupled into the
  ride-height solution so aero and suspension solve together
- Steering: rack geometry, Ackermann, bump steer, effort build-up
- Compliance: bushing rates, structural stiffness, compliance steer and camber,
  and the quantified delta against the rigid-body answer

---

## Phase 7 — Transient and lap simulation

- Step steer and frequency response
- Track definition and lap simulation with sector time breakdown
- Objectives expressed as lap time rather than as a proxy metric

---

## Phase 8 — Interop

**Why last:** every export format is a commitment. Committing before the
internal model has settled means maintaining two schemas through every change.

- Setup-sheet export in the format the team already uses
- Driver-in-loop simulator export
- CAD hardpoint import
- Shared project storage and multi-user history

---

## Open questions

Things to settle before the phase that needs them, not now:

- **Suspension types beyond double wishbone.** Phase 1 covers double wishbone.
  Multi-link needs a general constraint solver rather than a closed-form one —
  worth deciding early whether Phase 1's solver is written to generalise.
- **Vehicle file format.** Bespoke JSON is fastest; something closer to an
  existing interchange format costs more up front and saves Phase 8.
- **Where results live.** Local files are enough for one engineer. A shared
  store is a different architecture and is much cheaper to choose than to
  retrofit.
- **Validation data.** Phases 1–4 each define "done" against measured data.
  Which car, and whose data, needs to be answered before Phase 1 finishes.
