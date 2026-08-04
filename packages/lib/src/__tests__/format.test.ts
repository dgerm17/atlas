import { describe, expect, it } from "vitest";

import { formatBytes, formatDelta, formatQuantity } from "../format";

describe("formatQuantity", () => {
  it("converts out of SI and appends the symbol", () => {
    // 0.0254 m stored, shown in mm.
    expect(formatQuantity(0.0254, "millimetre", 1)).toBe("25.4 mm");
    expect(formatQuantity(Math.PI, "degree", 0)).toBe("180 deg");
  });

  it("omits the symbol for dimensionless values", () => {
    expect(formatQuantity(0.625, "dimensionless", 3)).toBe("0.625");
  });

  it("renders non-finite values as a dash rather than NaN", () => {
    expect(formatQuantity(Number.NaN, "metre")).toBe("—");
    expect(formatQuantity(Number.POSITIVE_INFINITY, "metre")).toBe("—");
  });
});

describe("formatDelta", () => {
  it("signs positive deltas explicitly so a column is scannable", () => {
    expect(formatDelta(0.002, "millimetre", 1)).toBe("+2.0 mm");
    expect(formatDelta(-0.002, "millimetre", 1)).toBe("-2.0 mm");
  });

  it("does not sign zero", () => {
    expect(formatDelta(0, "millimetre", 1)).toBe("0.0 mm");
  });
});

describe("formatBytes", () => {
  it("scales to the largest sensible unit", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("rejects nonsense rather than printing it", () => {
    expect(formatBytes(-1)).toBe("—");
    expect(formatBytes(Number.NaN)).toBe("—");
  });
});
