import { moduleMeta, type ModuleId } from "@atlas/model";
import { Panel, Pill } from "@atlas/ui";
import type { ReactNode } from "react";

import { PLANNED } from "./planned";

/** Standard frame for a module screen: title, one-line purpose, and — while
 *  the module is still a stub — the capabilities it is scoped to have.
 *
 *  Modules replace `children` with real content as they are built; the planned
 *  list stays visible until the module has shipped enough to stand on its own.
 */
export function ModuleScaffold({
  id,
  children,
  showPlanned = true,
}: {
  id: ModuleId;
  children?: ReactNode;
  showPlanned?: boolean;
}) {
  const meta = moduleMeta(id);
  const planned = PLANNED[id];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-6">
      <header className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">{meta.label}</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-atlas-dim">
            {meta.blurb}
          </p>
        </div>
        {showPlanned && <Pill tone="accent">Not built yet</Pill>}
      </header>

      {children}

      {showPlanned && planned.length > 0 && (
        <Panel title="Scoped capabilities">
          <ul className="space-y-2">
            {planned.map((item) => (
              <li key={item} className="flex gap-2.5 text-sm text-atlas-dim">
                <span
                  aria-hidden="true"
                  className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-atlas-blue"
                />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
