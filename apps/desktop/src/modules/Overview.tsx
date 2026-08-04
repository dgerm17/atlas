import { MODULES, SECTION_LABEL, type ModuleId } from "@atlas/model";
import { useSession } from "@atlas/store";
import { EmptyState, Panel, Pill } from "@atlas/ui";

import { ModuleScaffold } from "./ModuleScaffold";

/** The landing screen: what is defined, what is missing, what to do next.
 *
 *  Today every engineering module is a stub, so the readiness table reports
 *  exactly that rather than pretending to have data. It becomes meaningful
 *  without changing shape as modules land. */
export function Overview({ onOpen }: { onOpen: (id: ModuleId) => void }) {
  const vehicle = useSession((s) => s.vehicle);

  return (
    <ModuleScaffold id="overview" showPlanned={false}>
      <Panel title="Package">
        {vehicle ? (
          <div className="text-sm">
            <div className="font-medium">{vehicle.name}</div>
            <div className="text-atlas-dim">{vehicle.designation}</div>
          </div>
        ) : (
          <EmptyState
            title="No vehicle loaded"
            body="Atlas works against a vehicle definition — mass, dimensions, and the datum every hardpoint is measured from. Nothing downstream can be solved until one exists."
            action={
              <button
                type="button"
                onClick={() => onOpen("vehicle")}
                className="rounded-md bg-atlas-blue px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-atlas-blue-bright"
              >
                Open Vehicle
              </button>
            }
          />
        )}
      </Panel>

      <Panel title="Module readiness">
        <ul className="divide-y divide-atlas-line">
          {MODULES.filter((m) => m.id !== "overview" && m.id !== "settings").map(
            (m) => (
              <li key={m.id} className="flex items-center gap-4 py-2.5">
                <button
                  type="button"
                  onClick={() => onOpen(m.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="text-sm font-medium transition-colors hover:text-atlas-blue-bright">
                    {m.label}
                  </div>
                  <div className="truncate text-xs text-atlas-dim">{m.blurb}</div>
                </button>
                <span className="shrink-0 text-[10px] uppercase tracking-wider text-atlas-dim/70">
                  {SECTION_LABEL[m.section]}
                </span>
                <Pill tone="neutral">Stub</Pill>
              </li>
            ),
          )}
        </ul>
      </Panel>
    </ModuleScaffold>
  );
}
