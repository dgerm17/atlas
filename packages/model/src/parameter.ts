import type { Unit } from "@atlas/lib";

import type { ModuleId } from "./modules";

/** Dotted identifier for one tunable quantity, e.g.
 *  `kinematics.front.upper_fore.y`. Mirrors `atlas_core::ParameterId`; these
 *  strings are the contract between the UI, the saved vehicle file and the
 *  optimizer, so renaming one is a migration rather than a refactor. */
export type ParameterId = string;

/** Inclusive range a parameter may take. */
export interface Bounds {
  min: number;
  max: number;
}

export interface ParameterSpec {
  id: ParameterId;
  label: string;
  /** Module that owns it. Matches the leading segment of `id`. */
  group: ModuleId;
  unit: Unit;
  /** Range the optimizer may explore. Absent means this is a fixed input or
   *  a computed output, not a design variable. */
  bounds?: Bounds;
  description?: string;
}

/** Values are always SI; a spec's `unit` governs display only. Mirrors
 *  `atlas_core::ParameterSet`. */
export type ParameterSet = Readonly<Record<ParameterId, number>>;

export function isDesignVariable(spec: ParameterSpec): boolean {
  return spec.bounds !== undefined;
}

/** Leading segment of a dotted id — the owning module. */
export function parameterGroup(id: ParameterId): string {
  const head = id.split(".")[0];
  return head ?? id;
}

export function withinBounds(value: number, bounds: Bounds): boolean {
  return value >= bounds.min && value <= bounds.max;
}

/** Ids where two sets disagree, including ids present in only one of them.
 *  This is the basis of every "what changed between these two setups" view. */
export function diffParameters(a: ParameterSet, b: ParameterSet): ParameterId[] {
  const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...ids].filter((id) => a[id] !== b[id]).sort();
}
