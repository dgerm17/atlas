import { describe, expect, it } from "vitest";

import { CORNERS, diagonal, isFront, isLeft } from "../corner";
import {
  MODULES,
  SECTIONS,
  isModuleId,
  moduleMeta,
  modulesInSection,
} from "../modules";

describe("module registry", () => {
  it("has no duplicate ids", () => {
    const ids = MODULES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("assigns every module to a known section", () => {
    for (const m of MODULES) {
      expect(SECTIONS).toContain(m.section);
    }
  });

  it("accounts for every module across the sections", () => {
    const counted = SECTIONS.reduce(
      (n, s) => n + modulesInSection(s).length,
      0,
    );
    expect(counted).toBe(MODULES.length);
  });

  it("throws on an unregistered id rather than rendering a blank screen", () => {
    // Cast past the union deliberately: this guards the runtime behaviour if
    // ModuleId and MODULES ever drift apart.
    expect(() => moduleMeta("nope" as never)).toThrow(/nope/);
  });

  it("recognises every registered id and nothing else", () => {
    for (const m of MODULES) expect(isModuleId(m.id)).toBe(true);
    for (const junk of ["", "Overview", "torsion-bars", null, undefined, 3, {}])
      expect(isModuleId(junk)).toBe(false);
  });

  it("opens on Overview, which needs no vehicle", () => {
    expect(MODULES[0]?.id).toBe("overview");
    expect(moduleMeta("overview").requiresVehicle).toBe(false);
  });
});

describe("corners", () => {
  it("lists four distinct stations", () => {
    expect(new Set(CORNERS).size).toBe(4);
  });

  it("treats the diagonal as an involution that flips both axes", () => {
    for (const c of CORNERS) {
      expect(diagonal(diagonal(c))).toBe(c);
      expect(isFront(diagonal(c))).toBe(!isFront(c));
      expect(isLeft(diagonal(c))).toBe(!isLeft(c));
    }
  });
});
