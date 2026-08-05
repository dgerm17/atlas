/** Every screen reachable from the module rail.
 *
 *  Adding a module means adding its id here and a matching entry in
 *  {@link MODULES} — the rail and the router are both derived from that one
 *  table, so they cannot drift apart. */
export type ModuleId =
  | "overview"
  | "vehicle"
  | "kinematics"
  | "compliance"
  | "tires"
  | "springs"
  | "aero"
  | "steering"
  | "simulation"
  | "optimizer"
  | "results"
  | "settings";

/** Rail sections. `define` builds the car, `analyse` interrogates it,
 *  `system` is everything else. */
export type ModuleSection = "define" | "analyse" | "system";

export interface ModuleMeta {
  id: ModuleId;
  label: string;
  section: ModuleSection;
  /** One line shown under the module title and in the rail tooltip. */
  blurb: string;
  /** What has to exist before this module can do useful work. Drives the
   *  "you need a vehicle first" empty states. */
  requiresVehicle: boolean;
}

export const MODULES: readonly ModuleMeta[] = [
  {
    id: "overview",
    label: "Overview",
    section: "define",
    blurb: "The current package at a glance — what is defined, what is missing, what changed.",
    requiresVehicle: false,
  },
  {
    id: "vehicle",
    label: "Vehicle",
    section: "define",
    blurb: "Mass, inertia, dimensions, centre of gravity, and the corner-weight ledger.",
    requiresVehicle: false,
  },
  {
    id: "kinematics",
    label: "Kinematics",
    section: "define",
    blurb: "Hardpoints and the geometry they produce: camber, toe, caster, roll centre, anti-effects.",
    requiresVehicle: true,
  },
  {
    id: "compliance",
    label: "Compliance",
    section: "define",
    blurb: "Bushings, structural stiffness, and the deflections that move the kinematic answer.",
    requiresVehicle: true,
  },
  {
    id: "tires",
    label: "Tires",
    section: "define",
    blurb: "Tire models, load sensitivity, operating windows, and the grip surfaces they imply.",
    requiresVehicle: true,
  },
  {
    id: "springs",
    label: "Springs & Dampers",
    section: "define",
    blurb: "Ride, roll, pitch and warp rates, anti-roll bars, motion ratios, and damper curves.",
    requiresVehicle: true,
  },
  {
    id: "aero",
    label: "Aero",
    section: "define",
    blurb: "Downforce and drag maps, and how balance migrates with ride height, rake and yaw.",
    requiresVehicle: true,
  },
  {
    id: "steering",
    label: "Steering",
    section: "define",
    blurb: "Rack geometry, Ackermann, bump steer, and steering-effort build-up.",
    requiresVehicle: true,
  },
  {
    id: "simulation",
    label: "Simulation",
    section: "analyse",
    blurb: "Quasi-static and transient manoeuvres — skidpad, ride and roll sweeps, lap simulation.",
    requiresVehicle: true,
  },
  {
    id: "optimizer",
    label: "Optimizer",
    section: "analyse",
    blurb: "Define design variables, objectives and constraints, then iterate the package.",
    requiresVehicle: true,
  },
  {
    id: "results",
    label: "Results",
    section: "analyse",
    blurb: "Study output, comparison against baselines, and the change log behind every gain.",
    requiresVehicle: false,
  },
  {
    id: "settings",
    label: "Settings",
    section: "system",
    blurb: "Units, sign convention, file locations, and updates.",
    requiresVehicle: false,
  },
] as const;

export const SECTION_LABEL: Record<ModuleSection, string> = {
  define: "Define",
  analyse: "Analyse",
  system: "System",
};

/** Section order in the rail. */
export const SECTIONS: readonly ModuleSection[] = ["define", "analyse", "system"] as const;

/** Narrows an untrusted string — a persisted preference, a deep link — to a
 *  live {@link ModuleId}.
 *
 *  Derived from {@link MODULES} rather than a second list of literals, so a
 *  module that is renamed or removed stops being recognised in the same commit
 *  that renames it. Callers are expected to fall back to `"overview"`: a stale
 *  id must never reach the router, which has no arm for one. */
export function isModuleId(value: unknown): value is ModuleId {
  return MODULES.some((m) => m.id === value);
}

export function moduleMeta(id: ModuleId): ModuleMeta {
  const found = MODULES.find((m) => m.id === id);
  // Unreachable while ModuleId and MODULES are kept in step; throwing beats
  // rendering a blank screen if they ever drift.
  if (!found) throw new Error(`No module metadata registered for "${id}"`);
  return found;
}

export function modulesInSection(section: ModuleSection): ModuleMeta[] {
  return MODULES.filter((m) => m.section === section);
}
