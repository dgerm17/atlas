#!/usr/bin/env node
/**
 * Set the version in every place that carries one, so a release can never ship
 * with them out of step. See scripts/check-versions.mjs for why that matters.
 *
 * Usage: node scripts/bump-version.mjs 0.2.0
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const version = process.argv[2];
if (!version) {
  console.error("Usage: node scripts/bump-version.mjs <version>");
  process.exit(1);
}
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
  console.error(`"${version}" is not a semver version (e.g. 0.2.0 or 0.2.0-rc.1)`);
  process.exit(1);
}

/** Rewrite only the top-level "version" field, preserving formatting elsewhere. */
function bumpJson(relative) {
  const path = join(root, relative);
  const text = readFileSync(path, "utf8");
  const updated = text.replace(
    /^(\s*"version"\s*:\s*)"[^"]+"/m,
    `$1"${version}"`,
  );
  if (updated === text) throw new Error(`No top-level version field in ${relative}`);
  writeFileSync(path, updated);
  console.log(`  ${relative}`);
}

/** Rewrite `version = "…"` inside [workspace.package] only — not the many
 *  dependency versions elsewhere in the file. */
function bumpCargo() {
  const path = join(root, "Cargo.toml");
  const text = readFileSync(path, "utf8");
  const marker = "[workspace.package]";
  const start = text.indexOf(marker);
  if (start === -1) throw new Error("Cargo.toml has no [workspace.package] section");

  const head = text.slice(0, start);
  const tail = text.slice(start);
  const updatedTail = tail.replace(/^(\s*version\s*=\s*)"[^"]+"/m, `$1"${version}"`);
  if (updatedTail === tail) throw new Error("Cargo.toml [workspace.package] has no version");

  writeFileSync(path, head + updatedTail);
  console.log("  Cargo.toml [workspace.package]");
}

console.log(`Setting version ${version}:`);
bumpJson("package.json");
bumpJson("apps/desktop/package.json");
bumpJson("apps/desktop/src-tauri/tauri.conf.json");
bumpCargo();
console.log(`\nNext: commit, then \`git tag v${version} && git push --tags\` to release.`);
