# Atlas

A suspension and vehicle-dynamics workbench for professional motorsports.

Atlas exists to do one thing well: **iterate every parameter in a vehicle
package and optimise it against stated criteria.** Define the car, describe
what "better" means, bound what may move, and let the optimizer search.

> Status: **early**. The application shell, installer, and update pipeline are
> built and working. The first engineering module — ride and roll rates, roll
> gradient, and lateral load transfer distribution — is implemented and
> reachable under **Springs & Dampers**. The remaining modules are scoped but
> not yet implemented, and each one states its intended capabilities in-app.

## Install

Download the latest installer from
[Releases](https://github.com/dgerm17/atlas/releases/latest) and run it. Atlas
installs per-user (no administrator prompt), adds a desktop and Start Menu
shortcut, and updates itself in place from then on.

Full instructions, including macOS and Linux, are in [docs/INSTALL.md](docs/INSTALL.md).

## Layout

```
atlas/
├── apps/desktop/        Tauri v2 shell — React + Vite front end, Rust host
│   ├── src/             Shell, module rail, updater UI, module screens
│   └── src-tauri/       Window, plugins, IPC commands, bundle config
├── packages/
│   ├── lib/             Units and formatting (mirrors atlas-core)
│   ├── model/           Domain types: modules, corners, parameters
│   ├── store/           Session state (zustand)
│   └── ui/              Shared presentational components
├── crates/
│   ├── atlas-core/      Shared vocabulary: corners, frames, units, parameters
│   ├── atlas-elastic/   Ride and roll rates, roll gradient, load transfer
│   └── atlas-solve/     Studies, objectives, constraints, design-space sampling
├── docs/                Install guide, architecture, roadmap
└── scripts/             Version consistency and bump tooling
```

The split is deliberate: everything numerically load-bearing lives in the Rust
crates so it can be tested and benchmarked without a webview, and the UI talks
to it across a narrow IPC surface.

## Develop

```bash
pnpm install
```

Run the desktop app (Tauri, with hot reload):

```bash
pnpm dev
```

Run the front end alone in a browser — faster iteration, but `invoke` and the
updater are unavailable and the UI says so:

```bash
pnpm --filter @atlas/desktop vite:dev
```

Checks:

```bash
pnpm -r typecheck && cargo test --workspace
```

## Release

Versions live in four files and must agree — `scripts/check-versions.mjs`
enforces it in CI, because a stale `tauri.conf.json` publishes under the old
version and every installed copy quietly decides it is already current.

```bash
node scripts/bump-version.mjs 0.2.0
git commit -am "Release v0.2.0"
git tag v0.2.0 && git push --follow-tags
```

The tag triggers `.github/workflows/release.yml`, which builds and signs
Windows, macOS (both architectures) and Linux bundles, uploads them with a
`latest.json` manifest, and publishes the release. Installed copies pick it up
on their next launch.

## License

MIT — see [LICENSE](LICENSE).
