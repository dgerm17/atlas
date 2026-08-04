/** The four wheel stations. Mirrors `atlas_core::Corner`. */
export type Corner = "FL" | "FR" | "RL" | "RR";

/** Front-to-rear, left-to-right. Iterate this so every per-corner table in
 *  the UI lines up with every other one. */
export const CORNERS: readonly Corner[] = ["FL", "FR", "RL", "RR"] as const;

export function isFront(c: Corner): boolean {
  return c === "FL" || c === "FR";
}

export function isLeft(c: Corner): boolean {
  return c === "FL" || c === "RL";
}

/** The diagonally opposite corner — the pairing that governs cross weight and
 *  warp stiffness. */
export function diagonal(c: Corner): Corner {
  switch (c) {
    case "FL":
      return "RR";
    case "FR":
      return "RL";
    case "RL":
      return "FR";
    case "RR":
      return "FL";
  }
}

/** Per-corner record, e.g. corner weights or spring rates. */
export type PerCorner<T> = Record<Corner, T>;

export function perCorner<T>(fill: (c: Corner) => T): PerCorner<T> {
  return {
    FL: fill("FL"),
    FR: fill("FR"),
    RL: fill("RL"),
    RR: fill("RR"),
  };
}
