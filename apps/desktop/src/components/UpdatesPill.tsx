import { formatBytes } from "@atlas/lib";
import { Pill, StatusDot, type Status } from "@atlas/ui";

import type { UpdaterState } from "../lib/use-updater";

/** How the rail's update affordance reads in each updater state. */
function describe(state: UpdaterState): {
  label: string;
  tone: "neutral" | "accent";
  status: Status;
  title: string;
} {
  switch (state.kind) {
    case "unsupported":
      return {
        label: "Browser preview",
        tone: "neutral",
        status: "idle",
        title: "Updates are only available in the installed desktop app.",
      };
    case "checking":
      return {
        label: "Checking…",
        tone: "neutral",
        status: "busy",
        title: "Checking for updates",
      };
    case "up_to_date":
      return {
        label: state.current ? `v${state.current}` : "Up to date",
        tone: "neutral",
        status: "ok",
        title: "Atlas is up to date. Click to check again.",
      };
    case "available":
      return {
        label: `Update to ${state.update.version}`,
        tone: "accent",
        status: "warn",
        title: `Version ${state.update.version} is available`,
      };
    case "downloading": {
      const pct =
        state.total && state.total > 0
          ? ` ${Math.round((state.downloaded / state.total) * 100)}%`
          : ` ${formatBytes(state.downloaded)}`;
      return {
        label: `Downloading${pct}`,
        tone: "accent",
        status: "busy",
        title: "Downloading update",
      };
    }
    case "installing":
      return {
        label: "Installing…",
        tone: "accent",
        status: "busy",
        title: "Installing update — Atlas will restart",
      };
    case "offline":
      return {
        label: "Offline",
        tone: "neutral",
        status: "error",
        title: `Could not check for updates: ${state.error}`,
      };
  }
}

export function UpdatesPill({
  state,
  onClick,
}: {
  state: UpdaterState;
  onClick: () => void;
}) {
  const { label, tone, status, title } = describe(state);
  const busy =
    state.kind === "downloading" ||
    state.kind === "installing" ||
    state.kind === "unsupported";

  return (
    <Pill
      tone={tone}
      title={title}
      className="w-full justify-center"
      {...(busy ? {} : { onClick })}
    >
      <StatusDot status={status} />
      <span className="truncate">{label}</span>
    </Pill>
  );
}
