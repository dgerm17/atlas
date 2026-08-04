/** True when running inside the Tauri host rather than a plain browser.
 *
 *  `pnpm vite:dev` serves the UI in a normal browser for fast iteration, where
 *  every `invoke` and every updater call would throw. Guarding on this lets
 *  the shell render in both places and degrade honestly in the browser. */
export const IS_TAURI: boolean =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export const IS_MAC: boolean =
  typeof navigator !== "undefined" && navigator.platform.toLowerCase().includes("mac");
