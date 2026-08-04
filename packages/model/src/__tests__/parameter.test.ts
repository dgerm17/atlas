import { describe, expect, it } from "vitest";

import {
  diffParameters,
  isDesignVariable,
  parameterGroup,
  withinBounds,
  type ParameterSpec,
} from "../parameter";

const spec = (bounds?: { min: number; max: number }): ParameterSpec => ({
  id: "springs.front.rate",
  label: "Front spring rate",
  group: "springs",
  unit: "newton_per_millimetre",
  ...(bounds ? { bounds } : {}),
});

describe("parameters", () => {
  it("treats only bounded parameters as design variables", () => {
    expect(isDesignVariable(spec())).toBe(false);
    expect(isDesignVariable(spec({ min: 20e3, max: 80e3 }))).toBe(true);
  });

  it("reads the owning module off the dotted id", () => {
    expect(parameterGroup("kinematics.front.upper_fore.y")).toBe("kinematics");
    expect(parameterGroup("bare")).toBe("bare");
  });

  it("treats bounds as inclusive", () => {
    const b = { min: 0, max: 1 };
    expect(withinBounds(0, b)).toBe(true);
    expect(withinBounds(1, b)).toBe(true);
    expect(withinBounds(1.0001, b)).toBe(false);
  });

  it("reports added, removed and changed ids, sorted", () => {
    const a = { "springs.front.rate": 1, "springs.rear.rate": 2 };
    const b = { "springs.front.rate": 9, "aero.rear_wing.angle": 3 };
    expect(diffParameters(a, b)).toEqual([
      "aero.rear_wing.angle",
      "springs.front.rate",
      "springs.rear.rate",
    ]);
  });

  it("reports nothing for identical sets", () => {
    expect(diffParameters({ x: 1 }, { x: 1 })).toEqual([]);
  });
});
