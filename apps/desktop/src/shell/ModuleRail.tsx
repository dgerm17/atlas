import {
  MODULES,
  SECTIONS,
  SECTION_LABEL,
  type ModuleId,
  type ModuleMeta,
} from "@atlas/model";
import { cx } from "@atlas/ui";
import {
  IconAdjustmentsAlt,
  IconArrowsJoin,
  IconChartHistogram,
  IconChevronsLeft,
  IconChevronsRight,
  IconCircleDotted,
  IconLayoutDashboard,
  IconPlayerPlay,
  IconSettings,
  IconSteeringWheel,
  IconTargetArrow,
  IconVectorTriangle,
  IconWind,
  type Icon,
} from "@tabler/icons-react";
import { useState } from "react";

import { UpdatesPill } from "../components/UpdatesPill";
import type { UpdaterState } from "../lib/use-updater";

const MODULE_ICON: Record<ModuleId, Icon> = {
  overview: IconLayoutDashboard,
  vehicle: IconCircleDotted,
  kinematics: IconVectorTriangle,
  compliance: IconArrowsJoin,
  tires: IconCircleDotted,
  springs: IconAdjustmentsAlt,
  aero: IconWind,
  steering: IconSteeringWheel,
  simulation: IconPlayerPlay,
  optimizer: IconTargetArrow,
  results: IconChartHistogram,
  settings: IconSettings,
};

const COLLAPSE_KEY = "atlas:railCollapsed";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
  } catch {
    // Private mode / quota — not worth failing a render over.
  }
}

interface Props {
  active: ModuleId;
  onSelect: (id: ModuleId) => void;
  appVersion: string;
  updaterState: UpdaterState;
  onUpdaterClick: () => void;
}

export function ModuleRail({
  active,
  onSelect,
  appVersion,
  updaterState,
  onUpdaterClick,
}: Props) {
  const [collapsed, setCollapsed] = useState(readCollapsed);

  const toggle = () => {
    setCollapsed((c) => {
      writeCollapsed(!c);
      return !c;
    });
  };

  return (
    <nav
      aria-label="Modules"
      className={cx(
        "flex shrink-0 flex-col border-r border-atlas-line bg-atlas-panel transition-[width] duration-150",
        collapsed ? "w-[60px]" : "w-[232px]",
      )}
    >
      <header className="flex items-center gap-2.5 px-3 pb-3 pt-4">
        <Wordmark />
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-sm font-semibold leading-none tracking-[0.18em]">
              ATLAS
            </div>
            <div className="numeric mt-1 text-[10px] leading-none text-atlas-dim">
              v{appVersion}
            </div>
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto scroll-area px-2 pb-2">
        {SECTIONS.map((section) => {
          const items = MODULES.filter((m) => m.section === section);
          if (items.length === 0) return null;
          return (
            <div key={section} className="mb-3">
              {!collapsed && (
                <div className="px-2 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-atlas-dim/70">
                  {SECTION_LABEL[section]}
                </div>
              )}
              <ul className="space-y-0.5">
                {items.map((m) => (
                  <li key={m.id}>
                    <RailButton
                      meta={m}
                      active={m.id === active}
                      collapsed={collapsed}
                      onSelect={onSelect}
                    />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <footer className="space-y-2 border-t border-atlas-line p-2">
        {!collapsed && (
          <UpdatesPill state={updaterState} onClick={onUpdaterClick} />
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex w-full items-center justify-center rounded-md py-1.5 text-atlas-dim transition-colors hover:bg-atlas-elev hover:text-atlas-text"
        >
          {collapsed ? (
            <IconChevronsRight size={16} stroke={1.75} />
          ) : (
            <IconChevronsLeft size={16} stroke={1.75} />
          )}
        </button>
      </footer>
    </nav>
  );
}

function RailButton({
  meta,
  active,
  collapsed,
  onSelect,
}: {
  meta: ModuleMeta;
  active: boolean;
  collapsed: boolean;
  onSelect: (id: ModuleId) => void;
}) {
  const Icon = MODULE_ICON[meta.id];
  return (
    <button
      type="button"
      onClick={() => onSelect(meta.id)}
      aria-current={active ? "page" : undefined}
      title={collapsed ? meta.label : meta.blurb}
      className={cx(
        "flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
        collapsed && "justify-center",
        active
          ? "bg-atlas-blue/15 text-atlas-blue-bright"
          : "text-atlas-dim hover:bg-atlas-elev hover:text-atlas-text",
      )}
    >
      <Icon size={17} stroke={1.75} className="shrink-0" />
      {!collapsed && <span className="truncate">{meta.label}</span>}
    </button>
  );
}

/** The A-arm mark from the app icon, drawn inline so the rail doesn't need an
 *  image request. */
function Wordmark() {
  return (
    <svg
      viewBox="0 0 40 40"
      className="h-8 w-8 shrink-0"
      role="img"
      aria-label="Atlas"
    >
      <rect x="0.5" y="0.5" width="39" height="39" rx="9" fill="#0B0E13" stroke="#242C3A" />
      <path
        d="M11 30 L20 11 L29 30"
        fill="none"
        stroke="#2F6FED"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M14.6 23.3 H25.4" stroke="#5B9BFF" strokeWidth="2.9" strokeLinecap="round" />
    </svg>
  );
}
