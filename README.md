# Codemap Viewer

Desktop app (Tauri 2 + React + TypeScript) that opens a codemap JSON file and draws it as expandable cards: folders → files → symbols.

Status: in development (M0–M4 done, see [progress.md](progress.md)). Relationship lines and highlighting are not built yet.

## Requirements

- [Node.js](https://nodejs.org) 20 or newer, with npm
- [Rust](https://rustup.rs) (stable, installed with `rustup`)
- Tauri system dependencies for your OS: see [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)
  - macOS: Xcode Command Line Tools (`xcode-select --install`)
  - Windows: Microsoft C++ Build Tools and WebView2
  - Linux: WebKitGTK and build packages listed in the Tauri guide

## Install

```sh
git clone <repo-url> codemap-viewer
cd codemap-viewer
npm install
```

The first run compiles the Rust dependencies, which takes a few minutes.

## Run

```sh
npm run tauri dev
```

This starts Vite on `http://localhost:1420` and opens the app window. Do not use `npm run dev` alone: the file picker and file reading need the Tauri shell.

## Open a map

1. Click **Open codemap…**.
2. Pick a codemap `.json` file (format `codemap/1`, produced by the codemap generator). Any file name works.
3. If the map is split into shards, keep the `shards/` folder next to the file you pick.

## Build

```sh
npm run tauri build
```

The app bundle is written to `src-tauri/target/release/bundle/`.

## Test

```sh
npm test                      # TypeScript tests
npx tsc --noEmit              # type check
cd src-tauri && cargo test    # Rust tests
```

## Project layout

- `src/model/`: schema types, loader, indexes, shard loading
- `src/canvas/`: cards and SVG rendering
- `src/layout/`: ELK layout (runs in a web worker)
- `src/store/`: viewer state
- `src-tauri/`: native commands (file picker, confined file reads, repo paths)
- `docs/`: codemap schema and the visualiser spec; see also [spec.md](spec.md)
