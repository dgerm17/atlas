import { fromSi, toSi, unitSymbol, type Unit } from "@atlas/lib";
import { useEffect, useId, useRef, useState } from "react";

import { cx } from "./cx";

interface NumberFieldProps {
  label: string;
  /** The unit the user types in. The value handed in and out is always SI. */
  unit: Unit;
  /** Current value, in SI base units. */
  value: number;
  /** Called with the new value in SI. Not called while the field is empty or
   *  unparseable — a half-typed number is not a new value. */
  onChange: (siValue: number) => void;
  /** Decimals used when the field is (re)formatted from an SI value. */
  decimals?: number;
  /** One line under the field: what the number means, or where to read it. */
  hint?: string;
  disabled?: boolean;
}

/** A labelled numeric input that stores SI and displays whatever unit the
 *  engineer thinks in.
 *
 *  Two things this deliberately gets right, because every numeric screen in
 *  Atlas will copy whatever the first one does:
 *
 *  1. **Conversion happens at the field and nowhere else.** The value crossing
 *     `onChange` is SI, so no caller has to remember what `35` meant.
 *  2. **The text being typed is not the value.** Reformatting mid-edit would
 *     turn `0.` into `0.00` under the cursor, and rejecting a transient empty
 *     string would make the field impossible to clear. The draft text is local;
 *     it only re-syncs when the SI value changes from somewhere else. */
export function NumberField({
  label,
  unit,
  value,
  onChange,
  decimals = 2,
  hint,
  disabled,
}: NumberFieldProps) {
  const id = useId();
  const symbol = unitSymbol(unit);

  const format = (si: number) => {
    if (!Number.isFinite(si)) return "";
    return String(Number(fromSi(si, unit).toFixed(decimals)));
  };

  const [draft, setDraft] = useState(() => format(value));
  // What we last told the parent. If `value` comes back as something else,
  // the change came from elsewhere and the draft is stale.
  const emitted = useRef(value);

  useEffect(() => {
    if (value !== emitted.current) {
      emitted.current = value;
      setDraft(format(value));
    }
    // `format` closes over unit/decimals, which are stable for a given field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, unit, decimals]);

  const parsed = draft.trim() === "" ? Number.NaN : Number(draft);
  const invalid = !Number.isFinite(parsed);

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-atlas-dim">
        {label}
      </label>

      <div
        className={cx(
          "flex items-center gap-2 rounded-md border bg-atlas-base px-2.5 py-1.5",
          "focus-within:border-atlas-blue focus-within:ring-1 focus-within:ring-atlas-blue/40",
          invalid ? "border-red-500/60" : "border-atlas-line",
          disabled && "opacity-50",
        )}
      >
        <input
          id={id}
          type="text"
          inputMode="decimal"
          spellCheck={false}
          autoComplete="off"
          disabled={disabled}
          value={draft}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => {
            const next = e.target.value;
            setDraft(next);
            const n = next.trim() === "" ? Number.NaN : Number(next);
            if (Number.isFinite(n)) {
              const si = toSi(n, unit);
              emitted.current = si;
              onChange(si);
            }
          }}
          onBlur={() => {
            // Tidy the display, but only once the engineer has stopped typing.
            if (Number.isFinite(parsed)) setDraft(format(toSi(parsed, unit)));
          }}
          className="numeric w-full bg-transparent text-sm tabular-nums text-atlas-text outline-none"
        />
        {symbol && (
          <span className="shrink-0 text-xs text-atlas-dim">{symbol}</span>
        )}
      </div>

      {hint && (
        <p id={`${id}-hint`} className="text-[11px] leading-snug text-atlas-dim/70">
          {hint}
        </p>
      )}
    </div>
  );
}
