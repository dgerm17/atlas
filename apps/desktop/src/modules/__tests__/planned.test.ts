import { MODULES, type ModuleId } from "@atlas/model";
import { describe, expect, it } from "vitest";

import { PLANNED } from "../planned";

describe("planned capabilities", () => {
  it("covers every module in the rail", () => {
    const missing = MODULES.filter((m) => PLANNED[m.id] === undefined);
    expect(missing.map((m) => m.id)).toEqual([]);
  });

  it("does not describe modules that no longer exist", () => {
    const known = new Set<string>(MODULES.map((m) => m.id));
    const orphans = Object.keys(PLANNED).filter((id) => !known.has(id));
    expect(orphans).toEqual([]);
  });

  it("gives each module at least one stated capability", () => {
    for (const m of MODULES) {
      expect(PLANNED[m.id as ModuleId].length).toBeGreaterThan(0);
    }
  });
});
