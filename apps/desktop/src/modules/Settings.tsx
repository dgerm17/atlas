import { useSession, type SignConvention, type UnitSystem } from "@atlas/store";
import { Panel, cx } from "@atlas/ui";
import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";

import { IS_TAURI } from "../lib/platform";
import type { UpdaterState } from "../lib/use-updater";
import { ModuleScaffold } from "./ModuleScaffold";

interface AppInfo {
  name: string;
  version: string;
  tauriVersion: string;
}

/** Shape returned by the `app_info` command. serde emits snake_case. */
interface RawAppInfo {
  name: string;
  version: string;
  tauri_version: string;
}

export function Settings({
  updaterState,
  onCheckUpdates,
}: {
  updaterState: UpdaterState;
  onCheckUpdates: () => void;
}) {
  const { signConvention, unitSystem, setSignConvention, setUnitSystem } =
    useSession();

  return (
    <ModuleScaffold id="settings">
      <Panel title="Display">
        <div className="space-y-4">
          <Choice<UnitSystem>
            label="Units"
            hint="Values are stored in SI regardless; this changes display only."
            value={unitSystem}
            onChange={setUnitSystem}
            options={[
              { value: "metric", label: "Metric" },
              { value: "imperial", label: "Imperial" },
            ]}
          />
          <Choice<SignConvention>
            label="Sign convention"
            hint="Storage is always ISO 8855. Import and export convert explicitly."
            value={signConvention}
            onChange={setSignConvention}
            options={[
              { value: "iso8855", label: "ISO 8855" },
              { value: "sae_j670", label: "SAE J670" },
            ]}
          />
        </div>
      </Panel>

      <Panel
        title="Updates"
        actions={
          <button
            type="button"
            onClick={onCheckUpdates}
            className="rounded-md border border-atlas-line px-3 py-1 text-xs transition-colors hover:bg-atlas-elev"
          >
            Check now
          </button>
        }
      >
        <p className="text-sm text-atlas-dim">
          Atlas checks for updates shortly after launch and installs them in
          place. Current state:{" "}
          <span className="text-atlas-text">{updaterState.kind.replace(/_/g, " ")}</span>
          .
        </p>
      </Panel>

      <BuildPanel />
    </ModuleScaffold>
  );
}

/** Version and solver diagnostics.
 *
 *  The sweep round-trip is not decoration: it calls into `atlas-solve` through
 *  the IPC boundary, so a broken Rust build or a revoked capability shows up
 *  here instead of at the first real study. */
function BuildPanel() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [solver, setSolver] = useState<string>("checking…");

  useEffect(() => {
    if (!IS_TAURI) {
      setSolver("unavailable in browser preview");
      return;
    }
    let cancelled = false;

    void (async () => {
      try {
        const raw = await invoke<RawAppInfo>("app_info");
        if (!cancelled) {
          setInfo({
            name: raw.name,
            version: raw.version,
            tauriVersion: raw.tauri_version,
          });
        }
      } catch (e) {
        if (!cancelled) setSolver(`app_info failed: ${String(e)}`);
      }

      try {
        const points = await invoke<number[]>("sweep_preview", {
          request: {
            parameter: "springs.front.rate",
            min: 20000,
            max: 80000,
            steps: 4,
          },
        });
        if (!cancelled) {
          setSolver(`ok — ${points.length} points, ${points.join(", ")} N/m`);
        }
      } catch (e) {
        if (!cancelled) setSolver(`failed: ${String(e)}`);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Panel title="Build">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-atlas-dim">Version</dt>
        <dd className="numeric">{info ? `v${info.version}` : "—"}</dd>

        <dt className="text-atlas-dim">Tauri</dt>
        <dd className="numeric">{info ? info.tauriVersion : "—"}</dd>

        <dt className="text-atlas-dim">Solver link</dt>
        <dd className="numeric break-words">{solver}</dd>
      </dl>
    </Panel>
  );
}

function Choice<T extends string>({
  label,
  hint,
  value,
  onChange,
  options,
}: {
  label: string;
  hint: string;
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline gap-3">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-atlas-dim">{hint}</span>
      </div>
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex overflow-hidden rounded-md border border-atlas-line"
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={cx(
              "px-3 py-1.5 text-sm transition-colors",
              o.value === value
                ? "bg-atlas-blue text-white"
                : "text-atlas-dim hover:bg-atlas-elev hover:text-atlas-text",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
