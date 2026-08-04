import { cx } from "./cx";

export type Status = "idle" | "busy" | "ok" | "warn" | "error";

const TONE: Record<Status, string> = {
  idle: "bg-atlas-dim",
  busy: "bg-atlas-blue-bright animate-pulse",
  ok: "bg-emerald-400",
  warn: "bg-amber-400",
  error: "bg-red-400",
};

/** Decorative-only indicator; the adjacent label carries the meaning, so this
 *  is hidden from assistive tech rather than announced as a bare dot. */
export function StatusDot({ status }: { status: Status }) {
  return (
    <span
      aria-hidden="true"
      className={cx("inline-block h-1.5 w-1.5 shrink-0 rounded-full", TONE[status])}
    />
  );
}
