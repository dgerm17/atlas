/** Physical unit tags. Must stay in step with `atlas_core::units::Unit` —
 *  the serde representation of that enum is exactly these strings. */
export type Unit =
  | "millimetre"
  | "metre"
  | "inch"
  | "degree"
  | "radian"
  | "kilogram"
  | "newton"
  | "newton_per_millimetre"
  | "newton_metre_per_degree"
  | "bar"
  | "psi"
  | "metre_per_second"
  | "dimensionless";

const DEG_PER_RAD = 180 / Math.PI;

/** Multiply a value in this unit by this factor to get the SI base value
 *  Atlas stores internally. Mirrors `Unit::to_si`. */
const TO_SI: Record<Unit, number> = {
  millimetre: 1e-3,
  metre: 1,
  inch: 0.0254,
  degree: Math.PI / 180,
  radian: 1,
  kilogram: 1,
  newton: 1,
  newton_per_millimetre: 1e3,
  newton_metre_per_degree: DEG_PER_RAD,
  bar: 1e5,
  psi: 6894.757293168361,
  metre_per_second: 1,
  dimensionless: 1,
};

const SYMBOL: Record<Unit, string> = {
  millimetre: "mm",
  metre: "m",
  inch: "in",
  degree: "deg",
  radian: "rad",
  kilogram: "kg",
  newton: "N",
  newton_per_millimetre: "N/mm",
  newton_metre_per_degree: "N·m/deg",
  bar: "bar",
  psi: "psi",
  metre_per_second: "m/s",
  dimensionless: "",
};

/** Convert a displayed value into the SI value Atlas stores. */
export function toSi(value: number, unit: Unit): number {
  return value * TO_SI[unit];
}

/** Convert a stored SI value back into `unit` for display. */
export function fromSi(siValue: number, unit: Unit): number {
  return siValue / TO_SI[unit];
}

export function unitSymbol(unit: Unit): string {
  return SYMBOL[unit];
}
