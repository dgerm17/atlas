# Layout

How the Atlas front end is organised: which surfaces exist, how a user moves
between them, and what has to change to reorganise any of it.

`ARCHITECTURE.md` says what the app *is*. This document is about **shape** —
the arrangement the engineer actually looks at. It exists because layout
decisions are cheap now and expensive after eight modules have real screens in
them, and because the decisions below are currently implicit: nobody chose a
flat twelve-item rail over the alternatives, it simply came out of scaffolding.

Status: **audit only.** Section 5 is the decision log and is deliberately
empty. Nothing here is a proposal.

---

## 1. Inventory

### 1.1 The frame

```
┌──────────────┬──────────────────────────────────────────────┐
│  ModuleRail  │  <main>                                      │
│   232px      │    renderModule(activeModule)                │
│   (60px      │    → one screen, scrolls internally,         │
│    collapsed)│      content capped at max-w-5xl             │
│              │                                              │
│  wordmark    │                                              │
│  + version   │                                              │
│              │                                              │
│  Define      │                                              │
│  Analyse     │                                              │
│  System      │                                              │
│  ──────────  │                                              │
│  UpdatesPill │                                              │
│  collapse ⟨⟩ │                                              │
└──────────────┴──────────────────────────────────────────────┘
                              + UpdateModal, when open
```

`apps/desktop/src/Shell.tsx:25-56` is the whole frame: a flex row, rail then
`<main>`. There is no header bar, no status bar, no breadcrumb, no tab strip,
no split, no panel docking, and no second pane. One rail, one screen.

`apps/desktop/src/styles.css:12-19` sets `overflow: hidden` on `body`, so the
shell owns all scrolling; `<main>` at `Shell.tsx:35` is the single scroll
container.

### 1.2 The rail

`apps/desktop/src/shell/ModuleRail.tsx`.

| Region | Lines | Contents |
| --- | --- | --- |
| `<nav aria-label="Modules">` | 88-93 | `w-[232px]`, or `w-[60px]` collapsed, `transition-[width] 150ms` |
| Header | 95-107 | inline SVG A-arm wordmark (193-213), "ATLAS", running version |
| Body | 109-135 | `SECTIONS.map` → section heading + `<ul>` of `RailButton` |
| Footer | 137-154 | `UpdatesPill` (hidden when collapsed), collapse toggle |

`RailButton` (159-189): icon + label, `aria-current="page"` when active, active
style `bg-atlas-blue/15 text-atlas-blue-bright`. `title` is the module blurb
when expanded and the label when collapsed (176) — the only place a blurb
surfaces outside the module screen itself.

Icons are a second registry, `MODULE_ICON` at `ModuleRail.tsx:30-43`, keyed by
`ModuleId` and living in the app rather than in the table. `vehicle` and
`tires` currently share `IconCircleDotted` (31, 35).

Rail collapse is persisted separately from everything else, under
`localStorage["atlas:railCollapsed"]` (`ModuleRail.tsx:45-61`), read once into
`useState` at 78. It is component-local — no other surface can observe or set
it.

### 1.3 The twelve modules

One table, `packages/model/src/modules.ts:35-120`. `ModuleId` union at 6-18,
`ModuleSection` at 22, section order at 129, section labels at 122-126.

| # | id | Label | Section | `requiresVehicle` | Screen | Line |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `overview` | Overview | define | false | `Overview` | 36-42 |
| 2 | `vehicle` | Vehicle | define | false | scaffold | 43-49 |
| 3 | `kinematics` | Kinematics | define | true | scaffold | 50-56 |
| 4 | `compliance` | Compliance | define | true | scaffold | 57-63 |
| 5 | `tires` | Tires | define | true | scaffold | 64-70 |
| 6 | `springs` | Springs & Dampers | define | true | scaffold | 71-77 |
| 7 | `aero` | Aero | define | true | scaffold | 78-84 |
| 8 | `steering` | Steering | define | true | scaffold | 85-91 |
| 9 | `simulation` | Simulation | analyse | true | scaffold | 92-98 |
| 10 | `optimizer` | Optimizer | analyse | true | scaffold | 99-105 |
| 11 | `results` | Results | analyse | false | scaffold | 106-112 |
| 12 | `settings` | Settings | system | false | `Settings` | 113-119 |

Section split as built: **Define 8, Analyse 3, System 1.**

Two entries sit oddly against their own section. `overview` is in `define`
though it defines nothing — it is the landing screen, and it is first in the
table because a test asserts exactly that (`modules.test.ts:32-35`). `results`
is in `analyse` with `requiresVehicle: false`, which reads as "results can be
opened without a car" — defensible for a saved study, but it makes the flag
mean two different things across the table.

### 1.4 What each screen renders today

`apps/desktop/src/modules/index.tsx:20-45` — `renderModule`, a single `switch`
on `ModuleId`, no default arm.

**Overview** (`modules/Overview.tsx:12-66`) — two panels inside a scaffold with
`showPlanned={false}`:
- *Package* (17-38): vehicle name + designation from the session, or an
  `EmptyState` whose action navigates to `vehicle`.
- *Module readiness* (40-63): every module except `overview` and `settings`,
  each a button that navigates, with its section label and a hardcoded
  `Pill tone="neutral">Stub`. The exclusion at line 42 is a literal id check,
  not derived from `section`.

**Settings** (`modules/Settings.tsx:23-83`) — three panels:
- *Display* (35-58): `Units` metric/imperial and `Sign convention`
  ISO 8855 / SAE J670, both rendered by the local `Choice` radiogroup (153-197)
  and both writing straight to the session store.
- *Updates* (60-78): current updater state plus a "Check now" button.
- *Build* (`BuildPanel`, 90-151): app version, Tauri version, and a live
  `sweep_preview` IPC round-trip into `atlas-solve`.

**Everything else** (index.tsx:33-43) — `ModuleScaffold` with no children.
`modules/ModuleScaffold.tsx:13-56`: `max-w-5xl` column, `p-6`, `gap-5`;
`<h1>` = label, sub-line = blurb, a `Pill tone="accent">Not built yet`, then a
*Scoped capabilities* panel listing `PLANNED[id]` from `modules/planned.ts:8-95`
(4-7 bullets per module).

`ModuleScaffold` is the only layout primitive a module screen has: a single
centred column of `Panel`s. There is no two-column, master-detail, table-plus-
plot, or resizable-split arrangement anywhere in the codebase yet.

### 1.5 The primitives

`packages/ui/src/` — five exports (`index.ts:1-5`):

- `Panel` (`Panel.tsx:16-37`) — bordered surface, optional uppercase title and
  right-aligned `actions` slot, `p-4` body.
- `EmptyState` (`EmptyState.tsx:13-21`) — title, body, optional action, min
  height 220px, centred.
- `Pill` (`Pill.tsx:25-51`) — chip in five tones; becomes a `<button>` when
  given `onClick`.
- `StatusDot` (`StatusDot.tsx:15-22`) — 6px dot in five statuses,
  `aria-hidden`.
- `cx` (`cx.ts:3-5`).

No input, field, table, tab, toolbar, split, dialog, tree, or menu primitive
exists. `UpdateModal` is the only dialog and it is app-local, not in
`packages/ui`.

Tokens: `apps/desktop/tailwind.config.ts:13-25` — nine colours
(`atlas-base/panel/elev/line/text/dim/blue/blue-bright/blue-deep`). Dark only;
no light theme and no `prefers-color-scheme` handling. Spacing, radii and type
scale are raw Tailwind defaults chosen per-component; there is no density
token, which matters because a hardpoint table and an Overview card want
different densities.

### 1.6 The state that drives navigation

`packages/store/src/session.ts` — one zustand store, four fields (21-31):

| Field | Line | Persisted | Read by |
| --- | --- | --- | --- |
| `activeModule` | 22 | `localStorage["atlas:activeModule"]` (33-52) | `Shell.tsx:12` |
| `vehicle` | 23 | no | `Overview.tsx:13` |
| `signConvention` | 24 | no | `Settings.tsx:30` |
| `unitSystem` | 25 | no | `Settings.tsx:30` |

That is the entire navigation model: **one enum, in memory, mirrored to
localStorage.** No router, no URL, no history stack, no back/forward, no deep
link, no per-module sub-route, no way to express "Results, comparing run 4 and
run 7". `setActiveModule` (60-63) is called from exactly three places:
`ModuleRail` (`Shell.tsx:29`), the render tree via `onOpen` (`Shell.tsx:38`),
and nothing else.

`vehicle`, `signConvention` and `unitSystem` are session-only and lost on
restart, while `activeModule` and rail collapse survive — an inconsistency
nobody chose.

### 1.7 Four things the code says that are not true

Worth fixing regardless of which layout wins, because each one will mislead the
next change.

1. **`modules.ts:4` claims the keyboard shortcuts derive from the table.**
   There are no keyboard shortcuts. A repo-wide grep for `onKeyDown`, `keydown`
   and `shortcut` returns that comment and nothing else. The rail is
   mouse-only.
2. **`session.ts:38-41` claims an unrecognised persisted id "renders the module
   router's fallback".** `renderModule` (`index.tsx:26-44`) has no default arm;
   an unknown id returns `undefined` and `<main>` renders blank, with no rail
   item active and no way back except clearing storage. This is live: rename or
   remove any `ModuleId` and every existing install that was last sitting on it
   boots to an empty window.
3. **`requiresVehicle` (`modules.ts:32`) is documented as driving the "you need
   a vehicle first" empty states.** It is read nowhere outside its own test.
   The one gated empty state that exists (`Overview.tsx:24-36`) checks
   `vehicle` directly.
4. **`modulesInSection` (`modules.ts:139-141`) is dead** outside the test at
   `modules.test.ts:20`. The rail re-implements it inline at
   `ModuleRail.tsx:111`.

---

## 2. The seams

Where the layout is genuinely data-driven, and where it only looks that way.

### 2.1 What one table actually controls

`MODULES` drives: rail order, rail grouping, section headings, the module
`<h1>` and blurb, the Overview readiness list, and the exhaustiveness of the
`renderModule` switch. That is real and it is the best thing about the current
structure.

What it does **not** drive: icons (`ModuleRail.tsx:30-43`), planned
capabilities (`planned.ts`), which screens are real vs stubs
(`index.tsx:26-44`), Overview's exclusion list (`Overview.tsx:42`), or anything
about the screen interior.

So a module identity is spread across **four** places that must be edited
together: the `modules.ts` table, `planned.ts`, `MODULE_ICON`, and the
`renderModule` switch. All four are enforced — `MODULE_ICON` is a
`Record<ModuleId, Icon>` and the switch is exhaustive, so TypeScript catches
two; `planned.test.ts` catches the third. The cost of adding or renaming a
module is coordination across four files, not risk of a silent omission.

### 2.2 Cost of each kind of change

| Change | Files | Effort | Risk |
| --- | --- | --- | --- |
| **Add a module** | `modules.ts` (union + entry), `planned.ts`, `MODULE_ICON`, `renderModule` arm | ~10 min | none — every omission is a type error or a test failure |
| **Rename a label** | one string in `modules.ts` | seconds | none |
| **Rename an `id`** | union + entry + `planned.ts` key + icon key + switch arm | minutes | **live bug**: any install persisted on the old id boots blank (§1.7.2). Needs a fallback arm before this is safe |
| **Regroup / reorder** | `section` fields, `SECTIONS`, `SECTION_LABEL` | minutes | none. Order is table order; `modules.test.ts:32` pins Overview first |
| **Add a fourth section** | `ModuleSection` union + 3 constants | minutes | none |
| **Rail → tabs / tree / palette** | `ModuleRail.tsx` only, if the model stays flat | half a day | contained. `Shell.tsx` passes `active`/`onSelect`; any control with that contract drops in |
| **Rail → nested tree with real sub-items** | `modules.ts` needs children; `ModuleId` stops being flat; `renderModule` stops being one switch; `activeModule` stops being one enum | 1-2 days | **this is the expensive one** — see §2.3 |
| **Second navigation axis** (active vehicle / setup / study) | `session.ts`, `Shell.tsx` frame, every screen that must react | 1-2 days now, and it compounds every week it waits | **highest** — see §2.4 |
| **Split view / compare pane** | `Shell.tsx` `<main>`, `ModuleScaffold`, new UI primitive | 1-2 days | moderate; nothing today assumes a single pane except the scaffold's `max-w-5xl` |
| **Restyle** | `tailwind.config.ts` + `packages/ui` | hours | low; only 5 primitives |

### 2.3 Where the design resists change

**`ModuleId` is a flat union and it is load-bearing well past the UI.**
`ParameterSpec.group` is a `ModuleId` (`parameter.ts:22`), and
`parameterGroup()` (37-41) reads the leading segment of a dotted `ParameterId`
and expects it to be a module. `ARCHITECTURE.md:35-41` makes those ids a
serialisation contract — "renaming one is a migration". So **the navigation
taxonomy and the parameter namespace are the same taxonomy.** Regrouping the
rail is free; renaming a module is a data migration, because
`kinematics.front.upper_fore.y` is spelled after a rail item. This coupling is
not written down anywhere and it is the single most important thing to know
before reorganising.

**`activeModule: ModuleId` cannot express sub-location.** Any structure with
"Kinematics → Front → Motion ratio", or "Results, run 12", or "Optimizer, study
3, sensitivity tab" needs a different state type. Today it would be encoded
per-module in component `useState` and would not survive navigating away — so
the first module with real internal tabs will either invent a private
convention or force the shared type open. Better to decide the shape once.

**There is no history.** No back. Navigate away mid-edit and there is nothing
to return to. Every alternative in §4 makes this more noticeable, not less,
because they all increase the number of places a user can be.

**`ModuleScaffold`'s `max-w-5xl` centred column** (`ModuleScaffold.tsx:26`) is
the right call for prose-shaped screens and wrong for a hardpoint table, a
motion-curve plot, or a 200-row results grid. It is one line, but every screen
built on top of it inherits the assumption, so it gets more expensive per
module shipped.

**No form or table primitive.** The next three modules are all fundamentally
numeric tables with units. Whoever builds Vehicle first will set the input
convention for the entire app by accident. That is a layout decision disguised
as an implementation detail, and it should be made deliberately, before Vehicle
is built.

### 2.4 The second-axis problem, specifically

Adding "active vehicle" as a global context is cheap *today* — `vehicle`
already exists in the session (`session.ts:23`) and one screen reads it — and
gets steadily more expensive with each screen that assumes a single implicit
car. The decision is not really "do we want a context bar"; it is **"is a
module screen a function of `(moduleId)` or of `(moduleId, vehicleId,
setupId)`?"** If the latter, that belongs in the store and in the frame now,
while there is one consumer, not after eight modules have each cached their own
copy of "the car".

---

## 3. Open questions

Each of these has an answer baked into the current build. None of them was
decided. Marked ▸ where the current answer looks like an accident rather than a
choice.

**Navigation shape**

1. ▸ Is a flat 12-item rail right? Eight of the twelve are `define` and only
   one of those eight has a screen. As they fill, "Define" becomes a long list
   of dissimilar things — a mass table, a 3D linkage view, a tire-curve plot —
   at the same level of prominence. The alternative is 4-5 top-level surfaces
   with sub-navigation inside.
2. ▸ Should "define the car" and "run studies" be **modes** rather than sibling
   sections? They differ in more than subject: defining is editing a persistent
   document; running is launching, watching, and comparing transient jobs. A
   rail that treats them alike also implies you can leave a running study by
   clicking Kinematics — which today loses everything not in a store.
3. Does Overview stay a module, or become the thing you land on outside the
   rail entirely (a project home)? It is in `define` and defines nothing.
4. Where do keyboard navigation and a command palette fit? Nothing exists
   (§1.7.1). For a tool an engineer uses for hours, a palette over 12 modules
   is cheap and may reduce pressure on the rail's shape considerably.

**Context and scope**

5. ▸ Does a project hold one vehicle or many? `planned.ts:20` already promises
   "multiple vehicle configurations per project, with inheritance from a base
   definition" — but the session holds exactly one `vehicle` and the navigation
   has no room for a second. These two statements cannot both survive.
6. ▸ Is there a persistent context bar — active vehicle / active setup / active
   study — that every screen sits under? Right now the answer is no, and the
   only place a vehicle appears is a card on Overview. If a user can hold two
   setups in mind, the frame has to say which one they are looking at, on every
   screen, at all times. Getting this wrong is how someone edits the wrong car.
7. What is the unit of work that gets saved: a vehicle, a setup, a project, a
   session? Navigation shape follows directly. `ROADMAP.md:154-158` flags
   "where results live" as open — this is the front-end half of the same
   question.
8. Is a *setup* (springs, bars, ride heights, pressures — the things changed at
   a test day) a first-class object distinct from the *vehicle* (hardpoints,
   masses)? Today the modules are split by physics domain, not by what-changes-
   on-a-Tuesday. An engineer at a track wants the second grouping. An engineer
   designing next year's car wants the first. Both are real users and the
   current structure only serves one.

**Comparison**

9. ▸ Where does comparing two setups live? `planned.ts:84` puts "compare any
    two design points" inside Results, and `diffParameters`
    (`parameter.ts:49-52`) already exists and is described as "the basis of
    every 'what changed between these two setups' view". But comparison is
    plausibly a *mode of every screen* — compare kinematics, compare rates,
    compare aero maps — not a screen of its own. That is a frame-level
    decision, not a Results feature, and the frame currently cannot express it.
10. Is a baseline a persistent global (like active vehicle), so every screen can
    show a delta column, or a per-study selection?

**Conventions**

11. ▸ Do units and sign convention belong in Settings? They are there
    (`Settings.tsx:35-58`) and they are global session state
    (`session.ts:24-25`). If a user switches often — plausible when reading a
    supplier's imperial data next to their own metric model — a two-click trip
    to Settings is wrong, and they want a control in the frame or per-field.
    If they switch once at install, Settings is correct. **This depends on how
    you actually work and I am guessing.**
12. Is unit choice one global switch, or per quantity? `planned.ts:90` already
    promises "display units per quantity", which the current single toggle
    cannot express. Same contradiction as Q5.
13. Should sign convention be visible permanently rather than configured?
    `ARCHITECTURE.md:82-85` says getting it wrong silently mirrors a car — that
    argues for an always-visible indicator, not a setting.

**Screen interior**

14. What is the standard interior of a module screen? Today: one centred column
    of panels. A hardpoint table wants full width; a kinematics view wants a
    table beside a plot; a results grid wants a table over a chart. Is there
    one canonical two-pane layout, or does each module choose?
15. Do modules have sub-navigation, and if so what kind — tabs, an inner rail,
    or scroll-spy sections? Kinematics alone is 7 planned capabilities
    (`planned.ts:22-30`) spanning a hardpoint table, motion envelopes, anti-
    effects and a 3D view. That is not one screen.
16. Where do long-running jobs surface? An optimiser run is minutes to
    overnight (`ROADMAP.md:110`). If the user can navigate away — and they must
    be able to — progress belongs in the frame, not in the Optimizer screen. No
    surface for this exists.

---

## 4. Alternatives

Three organising principles that are genuinely different, not three skins on
the same rail. Each is stated with what it costs, not just what it buys.

### A. Flat rail — what exists

Twelve peers grouped into three sections; one screen at a time.

**Good for:** direct access, everything one click away; a module is a
self-contained unit of work, which suits the build order in `ROADMAP.md`;
cheapest possible change per module; the taxonomy already matches the parameter
namespace (§2.3), so nothing has to be reconciled.

**Costs:** does not scale past ~12 items, and Define is already 8; no place for
a second axis without a frame redesign; every module competes equally for
attention even though Overview and Kinematics are not comparable in weight; no
answer for sub-navigation, comparison, or running jobs. Assumes the work is
"pick a subject, look at it", which is how you *inspect* a car, not necessarily
how you *develop* one.

### B. Mode-first — Define / Study / Review

Three or four top-level modes in the frame. **Define** holds the eight
engineering modules under sub-navigation and behaves like a document editor.
**Study** is where variables, objectives and runs are set up and watched.
**Review** is results, comparison and baselines. A persistent context bar
carries active vehicle and setup across all of them.

**Good for:** matches the actual verbs — you are either describing the car,
asking it a question, or reading an answer; gives comparison and running jobs
somewhere structural to live; the context bar answers Q6 by construction; keeps
the top level at 3-4 items forever, however many physics modules land; makes
"you can't edit hardpoints while a study is running against them" expressible.

**Costs:** two clicks to any module instead of one, which is a real daily tax
in a tool used for hours; needs sub-navigation designed and built now rather
than deferred; `activeModule: ModuleId` becomes a compound location type
(§2.3); Overview has to be re-homed; and the mode boundary is a guess about
workflow that could be wrong — an engineer who bounces between "change a
hardpoint, re-run, look" every 30 seconds is fighting the mode boundary all
day, and that is a common way to work.

### C. Vehicle-centric — the car is the frame

The active vehicle (and setup) is the primary navigation object, selected
persistently in the frame. Everything else is a lens onto it: the modules
become inspectors of the currently-selected car, comparison is a first-class
frame operation (pin a second vehicle/setup and every lens shows a delta
column), and studies are things that belong to a vehicle rather than a global
tab.

**Good for:** the strongest answer to Q5, Q6, Q9 and Q10 at once — comparison
is structural rather than a feature of one screen, which fits
`diffParameters` already existing; matches how a race team talks ("this car,
that setup"); naturally supports many vehicles per project; makes it very hard
to edit the wrong car.

**Costs:** the biggest build, and most of it before any physics module ships —
context selection, pinning, delta rendering in every lens, and a real document
model with save/load; forces `ROADMAP.md`'s open question about where results
live to be answered now rather than at Phase 5; over-serves a solo engineer
with one car, who then pays the complexity for nothing; and it constrains every
module screen to be delta-renderable, which is a genuine constraint on a 3D
linkage view.

**On the trade-off between them:** A is right if Atlas is one engineer, one
car, deep inspection. C is right if Atlas is a team comparing packages. B is
the hedge, and hedges cost a click. Nothing in the code chooses; the current
answer is A by default, and A is also the only one of the three that is cheap
to abandon later — **provided** the flat-`ModuleId` coupling in §2.3 and the
missing sub-location type are dealt with before eight modules are built on top
of them.

---

## 5. Decisions

Recorded as they are made. Each entry: what was decided, why, and what it
closes.

| Date | Question | Decision | Rationale |
| --- | --- | --- | --- |
| — | — | *(none yet — awaiting direction)* | — |
