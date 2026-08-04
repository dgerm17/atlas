import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  /** Why the screen is empty and what the user can do about it. */
  body: string;
  action?: ReactNode;
}

/** Shown when a module has nothing to display yet. Deliberately states the
 *  next action rather than just "no data" — an engineer opening Kinematics
 *  with no vehicle loaded should be told to load one. */
export function EmptyState({ title, body, action }: EmptyStateProps) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <h3 className="text-sm font-semibold text-atlas-text">{title}</h3>
      <p className="max-w-md text-sm leading-relaxed text-atlas-dim">{body}</p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
