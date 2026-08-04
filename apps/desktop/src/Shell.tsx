import { useSession } from "@atlas/store";
import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useState } from "react";

import { UpdateModal } from "./components/UpdateModal";
import { IS_TAURI } from "./lib/platform";
import { useUpdater } from "./lib/use-updater";
import { renderModule } from "./modules";
import { ModuleRail } from "./shell/ModuleRail";

export function Shell() {
  const activeModule = useSession((s) => s.activeModule);
  const setActiveModule = useSession((s) => s.setActiveModule);

  const updater = useUpdater();
  const [showUpdate, setShowUpdate] = useState(false);
  const appVersion = useAppVersion();

  // Open the dialog on its own the first time an update turns up, so a user
  // who never clicks the pill still finds out.
  useEffect(() => {
    if (updater.state.kind === "available") setShowUpdate(true);
  }, [updater.state.kind]);

  return (
    <div className="flex h-full w-full overflow-hidden bg-atlas-base">
      <ModuleRail
        active={activeModule}
        onSelect={setActiveModule}
        appVersion={appVersion}
        updaterState={updater.state}
        onUpdaterClick={() => setShowUpdate(true)}
      />

      <main className="flex-1 overflow-y-auto scroll-area">
        {renderModule({
          id: activeModule,
          onOpen: setActiveModule,
          updaterState: updater.state,
          onCheckUpdates: () => {
            updater.recheck();
            setShowUpdate(true);
          },
        })}
      </main>

      {showUpdate && (
        <UpdateModal
          state={updater.state}
          onInstall={() => void updater.install()}
          onRecheck={updater.recheck}
          onClose={() => setShowUpdate(false)}
        />
      )}
    </div>
  );
}

/** The running build's version. Falls back to the compile-time constant in the
 *  browser preview, where the Tauri API is not available. */
function useAppVersion(): string {
  const [version, setVersion] = useState(__ATLAS_VERSION__);

  useEffect(() => {
    if (!IS_TAURI) return;
    let cancelled = false;
    void getVersion()
      .then((v) => {
        if (!cancelled) setVersion(v);
      })
      .catch(() => {
        // Keep the compile-time fallback.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return version;
}
