import { type ModuleId, isModuleId } from "@atlas/model";
import { create } from "zustand";

/** Which sign convention the UI displays coordinates in. Storage is always
 *  ISO 8855; this is a presentation choice, mirroring
 *  `atlas_core::SignConvention`. */
export type SignConvention = "iso8855" | "sae_j670";

/** Display unit family. Values are stored in SI regardless. */
export type UnitSystem = "metric" | "imperial";

/** Just enough of a vehicle to drive the shell's empty states. The full
 *  definition lands with the Vehicle module. */
export interface VehicleSummary {
  id: string;
  name: string;
  /** Free-text, e.g. "SDM26" or a customer chassis number. */
  designation: string;
}

export interface SessionState {
  activeModule: ModuleId;
  vehicle: VehicleSummary | null;
  signConvention: SignConvention;
  unitSystem: UnitSystem;

  setActiveModule: (id: ModuleId) => void;
  setVehicle: (v: VehicleSummary | null) => void;
  setSignConvention: (c: SignConvention) => void;
  setUnitSystem: (u: UnitSystem) => void;
}

const ACTIVE_MODULE_KEY = "atlas:activeModule";

function readActiveModule(): ModuleId {
  try {
    const saved = localStorage.getItem(ACTIVE_MODULE_KEY);
    // Validate rather than cast. The router has no fallback arm, so an
    // unrecognised id renders nothing at all: blank window, no rail item
    // active, no way back except clearing storage. That is exactly what an
    // installed copy would do after a module is renamed or removed, so the
    // check has to live here, at the point the untrusted string enters.
    if (isModuleId(saved)) return saved;
    if (saved !== null) forgetActiveModule();
    return "overview";
  } catch {
    return "overview";
  }
}

function writeActiveModule(id: ModuleId): void {
  try {
    localStorage.setItem(ACTIVE_MODULE_KEY, id);
  } catch {
    // Private mode / quota — losing the last-open module is not worth a crash.
  }
}

/** Drops a stale id so the next launch starts clean instead of re-testing it. */
function forgetActiveModule(): void {
  try {
    localStorage.removeItem(ACTIVE_MODULE_KEY);
  } catch {
    // Same reasoning as writeActiveModule.
  }
}

export const useSession = create<SessionState>((set) => ({
  activeModule: readActiveModule(),
  vehicle: null,
  signConvention: "iso8855",
  unitSystem: "metric",

  setActiveModule: (id) => {
    writeActiveModule(id);
    set({ activeModule: id });
  },
  setVehicle: (vehicle) => set({ vehicle }),
  setSignConvention: (signConvention) => set({ signConvention }),
  setUnitSystem: (unitSystem) => set({ unitSystem }),
}));
