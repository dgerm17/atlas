import { formatQuantity, type Unit } from "@atlas/lib";
import type { ReactNode } from "react";

import { cx } from "./cx";

interface ReadoutProps {
  label: string;
  /** Computed value in SI, or `null` when there is nothing to show yet. */
  value: number | null;
  unit: Unit;
  decimals?: number;
  /** Draws the row at the weight of a headline number rather than a detail. */
  emphasis?: boolean;
  /** Shown to the right of the value — a delta, a share, a warning. */
  note?: ReactNode;
}

/** One computed number with its label and unit.
 *
 *  Outputs are readouts, not disabled inputs: an engineer should never have to
 *  work out whether a greyed-out box is something they are allowed to change.
 *  Values are tabular-figure aligned so a column of them can be scanned. */
export function Readout({
  label,
  value,
  unit,
  decimals = 2,
  emphasis,
  note,
}: ReadoutProps) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span
        className={cx(
          "text-xs",
          emphasis ? "font-medium text-atlas-text" : "text-atlas-dim",
        )}
      >
        {label}
      </span>
      <span className="flex items-baseline gap-2">
        <span
          className={cx(
            "numeric tabular-nums",
            emphasis
              ? "text-base font-semibold text-atlas-blue-bright"
              : "text-sm text-atlas-text",
          )}
        >
          {value === null ? "—" : formatQuantity(value, unit, decimals)}
        </span>
        {note && <span className="text-[11px] text-atlas-dim">{note}</span>}
      </span>
    </div>
  );
}
