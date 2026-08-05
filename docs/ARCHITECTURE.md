# Architecture

## Shape

Atlas is a Tauri v2 desktop application: a React front end in a webview, a thin
Rust host, and the numerically load-bearing work in standalone Rust crates.

```
┌─ apps/desktop/src ───────────────┐
│  Shell, module rail, screens     │   React + Vite + Tailwind
│  packages/{ui,model,store,lib}   │
└────────────┬─────────────────────┘
             │  Tauri IPC (invoke)
┌────────────▼─────────────────────┐
│  apps/desktop/src-tauri          │   Window, plugins, commands
└────────────┬─────────────────────┘
             │  plain Rust calls
┌────────────▼─────────────────────┐
│  crates/atlas-core               │   Vocabulary
│  crates/atlas-elastic            │   Ride, roll, load transfer
│  crates/atlas-solve              │   Studies and sampling
└──────────────────────────────────┘
```

The rule that keeps this honest: **nothing numerical lives above the IPC
line.** A kinematics solve, a load-transfer calculation, a lap simulation —
all of it belongs in a crate that can be tested with `cargo test` and profiled
without a browser attached. The webview renders and collects input.

## The parameter spine

The application's stated purpose is to iterate every parameter in a package and
optimise it. That only works if "every parameter" is a thing the code can
enumerate, so parameters are first-class:

- `atlas_core::ParameterId` — a stable dotted string, e.g.
  `kinematics.front.upper_fore.y`. These are a serialisation contract, so
  renaming one is a migration.
- `atlas_core::ParameterSpec` — label, owning module, unit, and optional
  bounds. Bounded means "the optimizer may move this".
- `atlas_core::ParameterSet` — an assignment of ids to SI values. One point in
  design space.

Because the optimizer only ever sees ids and bounds, it never learns whether it
is moving a hardpoint, a spring rate, or a wing angle. Engineering modules are
free to add parameters without the search machinery changing.

## Studies

`atlas_solve` defines what a study is, and delegates evaluation:

- `DesignVariable` — a parameter plus the range it may move within.
- `Objective` — a metric, a sense (minimise or maximise), and a weight.
- `Constraint` — a metric and hard bounds. Violating one makes a candidate
  infeasible regardless of score.
- `Evaluator` — the trait an engineering module implements to turn a
  `ParameterSet` into metrics.
- `sample_points` — turns an enumerable study (sweep, full factorial) into the
  concrete list of design points.

Two decisions worth knowing about, because they are deliberate and both are
load-bearing:

**A missing metric is never treated as success.** `Study::score` returns `None`
if any objective's metric is absent, and `Evaluation::satisfies` returns
`false` for an unmeasured constraint. A partially evaluated design point can
therefore never outrank a fully evaluated one, and a constraint you forgot to
measure cannot silently pass.

**Degenerate studies error rather than returning nothing.** A sweep with one
step, a factorial with one level, a study with no design variables — each
returns a typed `SampleError`. An empty result vector would look identical to
"evaluated everything, found nothing", which is a much worse failure.

## The elastic package

`atlas_elastic` is the first crate that computes behaviour rather than
describing vocabulary, and it sets the pattern the later engineering crates
follow:

- **One input struct, one `solve()`, one output struct.** No builders, no
  partially-configured state, nothing that can be half-solved.
- **Invariants live in types, not in call-site discipline.** `MotionRatio` is a
  newtype with two named constructors — `spring_per_wheel` and
  `wheel_per_spring` — because the two senses are reciprocals, both are used in
  conversation, and picking the wrong one changes wheel rate by the fourth
  power of the ratio without changing anything that looks wrong. Its
  `Deserialize` runs the validating constructor rather than being derived,
  since IPC is a way into the type and a type is only as strong as its weakest
  way in.
- **A model that cannot answer says so.** If the sprung-mass roll moment
  exceeds total roll stiffness the linear model has no equilibrium roll angle,
  and `solve()` returns `RollUnstable` rather than a plausible-looking negative
  gradient.

Two results are worth knowing when reading the numbers. Axle roll rate puts the
suspension in series with the tire, because leaving the tire out overstates
roll stiffness most on exactly the stiff, low-travel cars where the number
matters. And total load transfer comes out slightly *above* the rigid-body
value — the rolled sprung mass translates laterally over the roll axis and adds
moment. That excess is real, it is why the roll-gradient denominator carries
the `−W_s·H` term, and there are tests pinning both the exact rigid-body case
(CG on the roll axis) and the sign of the excess.

## Units and sign conventions

Everything is stored in SI base units. Every displayed number carries a `Unit`
that governs conversion at the edge only. The TypeScript mirror in
`@atlas/lib` has a test asserting the same conversion factors as the Rust
`Unit::to_si`, because a divergence would show one number in the UI and solve
with another.

Coordinates are stored in ISO 8855. `SignConvention` records what an imported
file claimed, so converting into the internal frame is an explicit step rather
than an assumption buried in an importer. Getting this wrong silently mirrors
a car.

## Modules

The rail, the router, and every module screen derive from one table:
`MODULES` in `@atlas/model`. Adding a module means adding an id to the
`ModuleId` union and an entry to that table; the rail picks it up. Screens not
yet built render `ModuleScaffold`, which states the module's purpose and its
scoped capabilities from `apps/desktop/src/modules/planned.ts` — the roadmap,
visible inside the app while you work in it.

`renderModule` in `apps/desktop/src/modules/index.tsx` is the single dispatch
point. Building a module means replacing one line there.

## Updates

`tauri-plugin-updater` polls `latest.json` on the newest GitHub release. Every
payload is signed with a minisign key whose public half is compiled into
`tauri.conf.json`; an update failing verification is rejected, not installed.

The updater capability is a separate file (`capabilities/updates.json`) from
the default capability, so the updater IPC surface can be revoked or rescoped
without touching everything else.

Windows installs per-user via NSIS (`installMode: currentUser`), which is why
neither the first install nor any subsequent update prompts for administrator
rights.

## Versions

Four files carry the version: the root `package.json`, the desktop
`package.json`, `tauri.conf.json`, and `Cargo.toml`'s `[workspace.package]`.
`scripts/check-versions.mjs` fails CI if they disagree or if they disagree with
the tag being released.

This matters more than it looks. The updater compares the version in
`latest.json` — which comes from `tauri.conf.json` — against the running app.
If `tauri.conf.json` lags the tag, the release publishes under the old version
number and every installed copy concludes it is already up to date. The
symptom is "nobody got the update", days later, with nothing in any log.
