import { fromSi, unitSymbol, type Unit } from "./units";

/** Format a stored SI value for display in `unit`.
 *
 *  Engineering values get a fixed number of decimals rather than significant
 *  figures — a column of ride heights reads far better aligned at 2 dp than
 *  jumping between 3 sf and 4 sf. */
export function formatQuantity(
  siValue: number,
  unit: Unit,
  decimals = 2,
): string {
  if (!Number.isFinite(siValue)) return "—";
  const shown = fromSi(siValue, unit).toFixed(decimals);
  const symbol = unitSymbol(unit);
  return symbol ? `${shown} ${symbol}` : shown;
}

/** Signed delta, with an explicit `+` so gains and losses are scannable in a
 *  comparison column. */
export function formatDelta(
  siDelta: number,
  unit: Unit,
  decimals = 2,
): string {
  if (!Number.isFinite(siDelta)) return "—";
  const shown = fromSi(siDelta, unit);
  const sign = shown > 0 ? "+" : "";
  const symbol = unitSymbol(unit);
  const body = `${sign}${shown.toFixed(decimals)}`;
  return symbol ? `${body} ${symbol}` : body;
}

/** Byte count for the updater's download progress. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  const decimals = i === 0 ? 0 : 1;
  return `${value.toFixed(decimals)} ${units[i]}`;
}
