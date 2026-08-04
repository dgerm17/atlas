import type { ModuleId } from "@atlas/model";

/** What each module is intended to do, stated before any of it is built.
 *
 *  This is the roadmap held in one place and rendered inside the app, so the
 *  scope of a module is visible while working in it rather than buried in a
 *  document nobody opens. Entries move out of this list as they ship. */
export const PLANNED: Record<ModuleId, readonly string[]> = {
  overview: [
    "Package completeness — which modules have real data and which are still defaults",
    "Headline numbers: mass and distribution, rate balance, aero balance, key kinematic gains",
    "Change log against the saved baseline, with the delta that produced each result",
    "Open findings: constraint violations and out-of-window parameters across every module",
  ],
  vehicle: [
    "Sprung and unsprung mass, per-corner and total, with the corner-weight ledger",
    "Centre of gravity: fore/aft, lateral, and vertical, with the measurement method recorded",
    "Yaw, pitch and roll inertia — measured, estimated, or imported from CAD",
    "Wheelbase, track, ride heights, rake, and the datum every hardpoint is measured from",
    "Multiple vehicle configurations per project, with inheritance from a base definition",
  ],
  kinematics: [
    "Hardpoint table with 3D coordinates, sign convention, and per-point tolerance",
    "Suspension types: double wishbone, MacPherson, multi-link, beam",
    "Motion envelopes: camber, toe, caster, scrub, track change, and half-track through travel",
    "Instant centres, roll centre migration, anti-dive, anti-squat, anti-lift",
    "Motion ratio and installation ratio, spring and damper, including their non-linearity",
    "Bump steer and roll steer, and the tie-rod position that cancels each",
    "Live 3D view of the linkage through its travel",
  ],
  compliance: [
    "Bushing rate tables per joint, in all six degrees of freedom",
    "Chassis and upright structural stiffness, imported or measured",
    "Compliance steer and compliance camber under lateral, longitudinal and vertical load",
    "The delta between rigid-body kinematics and the compliant answer, quantified",
  ],
  tires: [
    "Pacejka Magic Formula coefficient sets, imported from .tir files",
    "Load sensitivity, camber sensitivity, and slip curves at the operating point",
    "Temperature and pressure windows, and the grip penalty outside them",
    "Raw TTC data import and fitting, with fit quality reported",
    "Friction ellipse and combined-slip behaviour",
  ],
  springs: [
    "Wheel rate and ride rate per corner, derived from spring rate and motion ratio",
    "Roll, pitch, heave and warp rates for the assembled vehicle",
    "Anti-roll bar rates, including blade and drop-link geometry effects",
    "Total lateral load transfer distribution and its split between geometry and elastic paths",
    "Damper force–velocity curves, low and high speed, bump and rebound",
    "Damping ratios in each mode, and the natural frequencies they imply",
    "Bump stop and packer engagement, and the rate rise through it",
  ],
  aero: [
    "Downforce and drag coefficients with reference area and the run they came from",
    "Aero maps against front ride height, rear ride height, rake, roll and yaw",
    "Centre of pressure migration and the aero balance shift it produces",
    "Coupling into the ride-height solution, so aero and suspension solve together",
  ],
  steering: [
    "Rack geometry, ratio, and travel limits",
    "Ackermann percentage through steer angle, and the pickup that sets it",
    "Bump steer through combined steer and travel",
    "Steering effort and self-aligning torque build-up at the wheel",
  ],
  simulation: [
    "Quasi-static ride and roll: load transfer, attitude, and corner loads at a given g",
    "Skidpad: steady-state lateral acceleration and the balance at the limit",
    "Ride-height and rake sweeps, with aero coupled in",
    "Transient step-steer and frequency response",
    "Lap simulation over a defined track, with a sector-by-sector time breakdown",
    "Every run records the exact parameter set that produced it",
  ],
  optimizer: [
    "Select any parameter in any module as a design variable, with bounds",
    "Objectives with weights and sense, and hard constraints that gate feasibility",
    "Single-variable sweeps and full-factorial studies",
    "Space-filling sampling and directed multi-objective search",
    "Sensitivity ranking — which parameters actually move the objective",
    "Pareto fronts where objectives genuinely conflict",
    "Parallel evaluation across cores, with progress and cancellation",
  ],
  results: [
    "Study results table with sorting, filtering, and feasibility flags",
    "Compare any two design points, showing only what differs",
    "Plots: sweeps, carpet plots, Pareto fronts, sensitivity bars",
    "Export to CSV and to the setup sheet format the team already uses",
    "Saved baselines, so every gain is quoted against something specific",
  ],
  settings: [
    "Display units per quantity, independent of the SI values stored",
    "Sign convention for display and for import and export",
    "Project and file locations, and autosave behaviour",
    "Update channel and manual update check",
  ],
} as const;
