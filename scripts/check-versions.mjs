#!/usr/bin/env node
/**
 * Fail the release if the four places a version is written disagree, or if any
 * of them disagrees with the tag being released.
 *
 * The updater compares the version in `latest.json` (which comes from
 * tauri.conf.json) against the running app's version. If tauri.conf.json lags
 * the tag, the release ships as the *old* version number and every installed
 * copy decides it is already up to date — a silent failure that only shows up
 * as "nobody got the update". Cheap check, expensive bug.
 *
 * Usage:
 *   node scripts/check-versions.mjs          # consistency only
 *   RELEASE_TAG=v0.2.0 node scripts/…        # also matches against the tag
 *
 * RELEASE_TAG deliberately, not GITHUB_REF_NAME: Actions sets the latter on
 * every run, and on a branch push it holds the branch name, so CI would
 * compare "main" against "0.1.0" and fail every build. Only release.yml sets
 * RELEASE_TAG, and it sets it for both the tag-push and workflow_dispatch
 * paths — where the ref is a branch but a tag was supplied as an input.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function readJson(relative) {
  return JSON.parse(readFileSync(join(root, relative), "utf8"));
}

/** The workspace `version = "x.y.z"` under [workspace.package]. */
function readCargoWorkspaceVersion() {
  const toml = readFileSync(join(root, "Cargo.toml"), "utf8");
  const section = toml.split(/^\[workspace\.package\]$/m)[1];
  if (!section) throw new Error("Cargo.toml has no [workspace.package] section");
  const match = section.match(/^\s*version\s*=\s*"([^"]+)"/m);
  if (!match) throw new Error("Cargo.toml [workspace.package] has no version");
  return match[1];
}

const sources = [
  ["package.json", readJson("package.json").version],
  ["apps/desktop/package.json", readJson("apps/desktop/package.json").version],
  [
    "apps/desktop/src-tauri/tauri.conf.json",
    readJson("apps/desktop/src-tauri/tauri.conf.json").version,
  ],
  ["Cargo.toml [workspace.package]", readCargoWorkspaceVersion()],
];

const problems = [];
const [, reference] = sources[0];

for (const [where, version] of sources) {
  if (version !== reference) {
    problems.push(`${where} is ${version}, expected ${reference}`);
  }
}

const tag = process.env.RELEASE_TAG;
if (tag) {
  if (!/^v\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(tag)) {
    // A malformed tag must not silently pass the comparison below.
    problems.push(`RELEASE_TAG "${tag}" is not a v-prefixed semver tag`);
  } else if (tag.slice(1) !== reference) {
    problems.push(`tag ${tag} does not match version ${reference}`);
  }
}

if (problems.length > 0) {
  console.error("Version mismatch:");
  for (const p of problems) console.error(`  - ${p}`);
  console.error("\nRun `node scripts/bump-version.mjs <version>` to set all of them at once.");
  process.exit(1);
}

console.log(`Versions agree: ${reference}${tag ? ` (tag ${tag})` : ""}`);
