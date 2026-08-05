import type { ModuleId } from "@atlas/model";

import type { UpdaterState } from "../lib/use-updater";
import { ModuleScaffold } from "./ModuleScaffold";
import { Overview } from "./Overview";
import { Settings } from "./Settings";
import { Springs } from "./Springs";

interface RenderArgs {
  id: ModuleId;
  onOpen: (id: ModuleId) => void;
  updaterState: UpdaterState;
  onCheckUpdates: () => void;
}

/** Single dispatch point from module id to screen.
 *
 *  Everything not yet built renders {@link ModuleScaffold}, which states the
 *  module's purpose and its scoped capabilities. Building a module means
 *  replacing one line here. */
export function renderModule({
  id,
  onOpen,
  updaterState,
  onCheckUpdates,
}: RenderArgs) {
  switch (id) {
    case "overview":
      return <Overview onOpen={onOpen} />;
    case "settings":
      return (
        <Settings updaterState={updaterState} onCheckUpdates={onCheckUpdates} />
      );
    case "springs":
      return <Springs />;
    case "vehicle":
    case "kinematics":
    case "compliance":
    case "tires":
    case "aero":
    case "steering":
    case "simulation":
    case "optimizer":
    case "results":
      return <ModuleScaffold id={id} />;
  }
}
