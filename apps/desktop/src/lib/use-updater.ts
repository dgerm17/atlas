import { getVersion } from "@tauri-apps/api/app";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { useCallback, useEffect, useRef, useState } from "react";

import { IS_TAURI } from "./platform";

/** Updater lifecycle, as a discriminated union so the header pill can pattern
 *  match instead of juggling four booleans. */
export type UpdaterState =
  | { kind: "unsupported" }
  | { kind: "checking" }
  | { kind: "up_to_date"; current: string }
  | { kind: "available"; update: AvailableUpdate }
  | { kind: "downloading"; update: AvailableUpdate; downloaded: number; total: number | null }
  | { kind: "installing"; update: AvailableUpdate }
  | { kind: "offline"; error: string };

export interface AvailableUpdate {
  version: string;
  currentVersion: string;
  notes: string | null;
  date: string | null;
  /** Tauri's handle. Not rendered — carried so `install` can act on it. */
  handle: Update;
}

export interface UpdaterApi {
  state: UpdaterState;
  /** Re-run the manifest check. */
  recheck: () => void;
  /** Download, install, and relaunch. No-op unless an update is available. */
  install: () => Promise<void>;
}

/** How long to wait after mount before the first check, so a cold start isn't
 *  blocked behind a network round trip. */
const FIRST_CHECK_DELAY_MS = 3000;

export function useUpdater(): UpdaterApi {
  const [state, setState] = useState<UpdaterState>(
    IS_TAURI ? { kind: "checking" } : { kind: "unsupported" },
  );
  // A ref, not state: a second click while a check is in flight should be
  // ignored without re-rendering every consumer.
  const inFlight = useRef(false);
  // Mirrors `state` so `install` can read the current value without listing it
  // as a dependency — otherwise the callback would be rebuilt on every
  // download-progress tick.
  const latest = useRef(state);
  latest.current = state;

  const runCheck = useCallback(async () => {
    if (!IS_TAURI || inFlight.current) return;
    inFlight.current = true;
    setState({ kind: "checking" });
    try {
      const update = await check();
      if (update) {
        setState({
          kind: "available",
          update: {
            version: update.version,
            currentVersion: update.currentVersion,
            notes: update.body ?? null,
            date: update.date ?? null,
            handle: update,
          },
        });
      } else {
        // `check()` resolves null when already current; surface the running
        // version so the pill can still say what build this is.
        setState({ kind: "up_to_date", current: await currentVersion() });
      }
    } catch (e) {
      setState({ kind: "offline", error: String(e) });
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (!IS_TAURI) return;
    const handle = setTimeout(runCheck, FIRST_CHECK_DELAY_MS);
    return () => clearTimeout(handle);
  }, [runCheck]);

  const install = useCallback(async () => {
    const current = latest.current;
    if (current.kind !== "available") return;
    const { update } = current;

    let downloaded = 0;
    let total: number | null = null;
    setState({ kind: "downloading", update, downloaded, total });

    try {
      await update.handle.downloadAndInstall((event) => {
        // Tauri emits Started → many Progress → Finished.
        if (event.event === "Started") {
          total = event.data.contentLength ?? null;
          setState({ kind: "downloading", update, downloaded, total });
        } else if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          setState({ kind: "downloading", update, downloaded, total });
        } else if (event.event === "Finished") {
          setState({ kind: "installing", update });
        }
      });
      await relaunch();
    } catch (e) {
      setState({ kind: "offline", error: String(e) });
    }
  }, []);

  return { state, recheck: runCheck, install };
}

async function currentVersion(): Promise<string> {
  try {
    return await getVersion();
  } catch {
    return "";
  }
}
