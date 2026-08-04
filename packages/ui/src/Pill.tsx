import type { ReactNode } from "react";

import { cx } from "./cx";

export type PillTone = "neutral" | "accent" | "warn" | "danger" | "good";

const TONE: Record<PillTone, string> = {
  neutral: "border-atlas-line bg-atlas-elev text-atlas-dim",
  accent: "border-atlas-blue/40 bg-atlas-blue/10 text-atlas-blue-bright",
  warn: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  danger: "border-red-500/40 bg-red-500/10 text-red-300",
  good: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
};

interface PillProps {
  children: ReactNode;
  tone?: PillTone;
  onClick?: () => void;
  title?: string;
  className?: string;
}

/** Small status chip. Renders as a button when `onClick` is supplied so it
 *  stays keyboard reachable instead of being a clickable div. */
export function Pill({
  children,
  tone = "neutral",
  onClick,
  title,
  className,
}: PillProps) {
  const classes = cx(
    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
    TONE[tone],
    onClick && "transition-colors hover:brightness-125",
    className,
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} title={title} className={classes}>
        {children}
      </button>
    );
  }
  return (
    <span title={title} className={classes}>
      {children}
    </span>
  );
}
