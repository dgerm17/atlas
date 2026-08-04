import { readFileSync } from "node:fs";
import path from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Baked in so the browser preview — where the Tauri API is unavailable — can
// still show which build it is. The desktop app overrides it at runtime with
// the real value from the bundle.
const { version } = JSON.parse(
  readFileSync(path.resolve(__dirname, "package.json"), "utf8"),
) as { version: string };

export default defineConfig({
  plugins: [react()],
  define: { __ATLAS_VERSION__: JSON.stringify(version) },
  clearScreen: false,
  server: {
    // 1430 rather than Tauri's default 1420 so Atlas and Helios dev servers
    // can run side by side.
    port: 1430,
    strictPort: true,
  },
  envPrefix: ["VITE_", "TAURI_"],
  build: { target: "esnext", minify: "esbuild" },
  resolve: {
    alias: {
      "@atlas/lib": path.resolve(__dirname, "../../packages/lib/src"),
      "@atlas/model": path.resolve(__dirname, "../../packages/model/src"),
      "@atlas/store": path.resolve(__dirname, "../../packages/store/src"),
      "@atlas/ui": path.resolve(__dirname, "../../packages/ui/src"),
    },
  },
});
