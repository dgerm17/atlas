import type { ReactNode } from "react";

import { cx } from "./cx";

interface PanelProps {
  title?: string;
  /** Right-aligned controls in the panel header. */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** The standard content container: one bordered surface, optional titled
 *  header. Every module screen is built out of these so density and spacing
 *  stay consistent across the app. */
export function Panel({ title, actions, children, className }: PanelProps) {
  return (
    <section
      className={cx(
        "rounded-lg border border-atlas-line bg-atlas-panel",
        className,
      )}
    >
      {(title || actions) && (
        <header className="flex items-center justify-between gap-4 border-b border-atlas-line px-4 py-2.5">
          {title && (
            <h2 className="text-xs font-semibold uppercase tracking-wider text-atlas-dim">
              {title}
            </h2>
          )}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}
