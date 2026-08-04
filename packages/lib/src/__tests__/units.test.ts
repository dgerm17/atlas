import { describe, expect, it } from "vitest";

import { fromSi, toSi, unitSymbol, type Unit } from "../units";

describe("units", () => {
  it("round-trips through SI", () => {
    const units: Unit[] = [
      "millimetre",
      "inch",
      "degree",
      "newton_per_millimetre",
      "newton_metre_per_degree",
      "psi",
    ];
    for (const u of units) {
      expect(fromSi(toSi(12.5, u), u)).toBeCloseTo(12.5, 9);
    }
  });

  it("matches the conversions atlas-core uses", () => {
    // These must stay identical to `Unit::to_si` in crates/atlas-core — a
    // divergence would show one number in the UI and solve with another.
    expect(toSi(1, "inch")).toBeCloseTo(0.0254, 12);
    expect(toSi(1000, "millimetre")).toBeCloseTo(1, 12);
    expect(toSi(180, "degree")).toBeCloseTo(Math.PI, 12);
    expect(toSi(100, "newton_per_millimetre")).toBeCloseTo(1e5, 6);
    expect(toSi(1, "psi")).toBeCloseTo(6894.757293168361, 6);
  });

  it("leaves dimensionless values untouched and unlabelled", () => {
    expect(toSi(0.62, "dimensionless")).toBe(0.62);
    expect(unitSymbol("dimensionless")).toBe("");
  });
});
