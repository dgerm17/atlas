import { formatBytes } from "@atlas/lib";

import type { UpdaterState } from "../lib/use-updater";

interface Props {
  state: UpdaterState;
  onInstall: () => void;
  onRecheck: () => void;
  onClose: () => void;
}

/** Release-notes + install dialog. Only meaningful once an update exists;
 *  the other states render an explanation so clicking the pill always
 *  produces a response. */
export function UpdateModal({ state, onInstall, onRecheck, onClose }: Props) {
  const busy = state.kind === "downloading" || state.kind === "installing";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Software update"
      onClick={busy ? undefined : onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-atlas-line bg-atlas-panel shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="border-b border-atlas-line px-5 py-3.5">
          <h2 className="text-sm font-semibold">Software update</h2>
        </header>

        <div className="max-h-[50vh] overflow-y-auto scroll-area px-5 py-4 text-sm">
          <Body state={state} />
        </div>

        <footer className="flex justify-end gap-2 border-t border-atlas-line px-5 py-3">
          {state.kind === "available" && (
            <button
              type="button"
              onClick={onInstall}
              className="rounded-md bg-atlas-blue px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-atlas-blue-bright"
            >
              Install and restart
            </button>
          )}
          {(state.kind === "up_to_date" || state.kind === "offline") && (
            <button
              type="button"
              onClick={onRecheck}
              className="rounded-md border border-atlas-line px-3.5 py-1.5 text-sm transition-colors hover:bg-atlas-elev"
            >
              Check again
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-md border border-atlas-line px-3.5 py-1.5 text-sm transition-colors hover:bg-atlas-elev disabled:opacity-40"
          >
            {busy ? "Working…" : "Close"}
          </button>
        </footer>
      </div>
    </div>
  );
}

function Body({ state }: { state: UpdaterState }) {
  switch (state.kind) {
    case "unsupported":
      return (
        <p className="text-atlas-dim">
          This is the browser preview. Over-the-air updates only run in the
          installed desktop app.
        </p>
      );

    case "checking":
      return <p className="text-atlas-dim">Checking for updates…</p>;

    case "up_to_date":
      return (
        <p className="text-atlas-dim">
          Atlas {state.current && <span className="numeric">v{state.current}</span>} is
          the latest version.
        </p>
      );

    case "available":
      return (
        <div className="space-y-3">
          <p>
            <span className="numeric font-medium">
              {state.update.currentVersion} → {state.update.version}
            </span>
            {state.update.date && (
              <span className="ml-2 text-atlas-dim">{state.update.date}</span>
            )}
          </p>
          {state.update.notes ? (
            <pre className="whitespace-pre-wrap rounded-md border border-atlas-line bg-atlas-base p-3 text-xs leading-relaxed text-atlas-dim">
              {state.update.notes}
            </pre>
          ) : (
            <p className="text-atlas-dim">No release notes were published.</p>
          )}
        </div>
      );

    case "downloading": {
      const pct =
        state.total && state.total > 0
          ? Math.round((state.downloaded / state.total) * 100)
          : null;
      return (
        <div className="space-y-3">
          <p className="text-atlas-dim">
            Downloading {state.update.version} —{" "}
            <span className="numeric">
              {formatBytes(state.downloaded)}
              {state.total ? ` / ${formatBytes(state.total)}` : ""}
            </span>
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-atlas-elev">
            <div
              className="h-full rounded-full bg-atlas-blue transition-[width]"
              style={{ width: pct === null ? "40%" : `${pct}%` }}
            />
          </div>
        </div>
      );
    }

    case "installing":
      return (
        <p className="text-atlas-dim">
          Installing {state.update.version}. Atlas will restart on its own.
        </p>
      );

    case "offline":
      return (
        <div className="space-y-2">
          <p>Could not reach the update server.</p>
          <p className="break-words text-xs text-atlas-dim">{state.error}</p>
        </div>
      );
  }
}
