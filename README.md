# Codemap Viewer

Desktop app (Tauri 2 + React + TypeScript) that opens a codemap JSON file and draws it as expandable cards: folders → files → symbols.

Status: in development; specs and progress are indexed in [docs/specs/README.md](docs/specs/README.md). 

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
2. Pick a codemap `.json` file: format `codemap/1` (produced by the codemap generator) or `schemaVersion: 5` ([sample](docs/NewCodemapJson/sample-react-app.json)). Any file name works.
3. If the map is split into shards, keep the `shards/` folder next to the file you pick; a shard is read when you open a card inside it.

### Schema 5 maps

The views show folders, files and declarations. Finer items (imports, parameters, variables, scopes, methods, state, effects, style rules) are folded into the item that contains them, together with their links. Details shows the map's own kind (e.g. `context`), and the foot of the sidebar counts anything dropped or not understood. These maps have no Overview, history or shards, and no package level in Dependencies. To read the source, pick the repo folder that the map's `root` stands for.

### Dive in

In the Component view of a schema 5 map, the **eye** on a component row (or `D` on the focused row) shows what is inside that component: its parameters, state, effects, variables and inner functions, what it uses on the right (local files and libraries) and what uses it on the left. Links between the component's own rows loop along the left edge of its card, including reads of `props` where the map records them. Rows are coloured by type (component, React hook, function, style, value, store, library, other); **Color code** shows the legend. Click a row to light its path; the eye on another component dives into it. The **back arrow** returns one level, and Esc clears the lit path first.

## Launcher (macOS)

```sh
npm run launcher
```

Builds the release app and installs **Codemap Viewer** in `~/Applications`. Open it from Finder, Spotlight or the Dock; re-run the command after changing the code. It is not signed, so the first time use right-click → Open.

## Build

```sh
npm run tauri build
```

The app bundle is written to `src-tauri/target/release/bundle/`.

## Sidebar

**Peek** (on a connection in Details or under the pinned File tree row) shows the code where one thing uses another; a pinned file also lists its **Outline**. Peek needs the repo folder (Source tab). The Source tab and Peek colour TypeScript, JavaScript and Python.

All commands are in the left sidebar, in groups: **Maps** (Open codemap…, Open recent: the last 10 maps), **View**, **Explore** (Search, Start here: a tour of up to 10 steps through entry points, hubs, feature cores and shared items; Overview, Issues: cycles, links against the layers, god files, orphans, unstable packages and untested files; Features, Tools), **Display** (Include Libraries, Descriptions: a one-line note or doc on File tree rows, Tree diagram boxes and card tooltips; Public only: hides symbols the code marks as not exported; Color code), with the map info at the foot. The **Dark | Light | Solarized | Sepia** switch (with a dotted-background toggle) is at the top center of the canvas (it re-centers when the side panel is open). The toggle at the top collapses it to icons only (names show as tooltips); the choice is remembered.

## Views

The **View** group of the sidebar switches how the same map is shown; the pinned item, Path/Direct, the Kinds filter, Include Libraries, search, features, tools and commits are shared.

- **Component view**: expandable cards with relationship lines.
- **File tree**: the repo as an indented tree (folders, files, symbols). Folders carry a folder icon (open or closed); each row shows tags (ROOT, PKG, DIR; symbols by layer), an extension badge in the language colour, a size bar and `↓ used by ↑ uses` pills; every folder collapses on its own, and **◎ Show only this** isolates a subtree (breadcrumb ✕ or Esc leaves it). Click a row to light its whole path (orange before, blue after); the pinned row lists what uses it and what it uses right under it.

- **Render tree**: a top-down flow chart of what renders what (components, hooks, stores; turn on `calls` or `uses` in Kinds for more), coloured by role, with `lazy` / `if` labels on the edges. `+N` / `−` opens and closes a node.
- **Dependencies**: an arc diagram; items in tree order on one axis (level: Package, Directory, File), one arc per dependency, circle size = used by, cycles in a separate colour. The **Imports** button hides or shows the imports.
- **Treemap**: area = lines of code, folders hold their files (three levels at a time); colour by Language, Changes (commits in `history`) or Hotspots (rank of commits × (1 + files depending on the file)). Double-click a folder to open it, breadcrumb to go back.
- **Tree diagram**: the folders, files and symbols as a top-down diagram with connector lines, tiers and a legend (after diagram-design's `tree`); it shares the File tree's open/closed state.
- **Layers**: bands UI / Logic / Server / Libraries from the kind of each file's symbols; files as chips grouped by package; arrows between layers with counts, against-the-flow in a separate colour.
- **Insights and Ask Claude** (Details panel, every view): facts about the clicked item (what it holds, who uses it and what it uses by folder, direction between sibling folders, role signals, history), and a ready-to-paste text for Claude with a Copy button and an optional source preview. Nothing is sent from the app.
- **Story** (Details of a file or folder, when the map has `history`): commit count, first and last commit, the commits touching most files, subject groups and commits that say why; for a file also **Changes together with** (up to 5 files sharing 3 or more commits, marked when the map draws no link between them).
- **Tests ↔ code** (Details, when the map has `tests` links): **Tested by** lists the test files that reach the item or anything inside it; a test file lists what it covers under **Tests**.
- **Nested**: containment as boxes inside boxes (project ⊃ package ⊃ folder ⊃ file ⊃ symbols), the label on each box's border and a darker fill per level, so the depth of the nesting reads at a glance. It has its own open/closed state, so it can differ from the File tree. A click on a box shows only that box, bigger, with a **← Back** button (or Esc) to the full view.
- **Flow**: what the pinned item calls, as a sequence diagram: a lifeline per file, numbered arrows (calls, renders, requests, routes, spawns, reads, writes) up to 6 deep and 60 steps, in source order, not run-time order. Click an arrow to pin its target; **Make root** starts the diagram from it.
- **Neighbourhood**: the clicked item in the middle, what uses it on the left and what it uses on the right (12 a side, most links first). Click a neighbour to move it to the middle. In the **Component** view, zooming out below 50 % leaves only row names, and below 30 % only card headers.

Click an item to light its path; hovering lights nothing. **Recent** (next to *Open codemap…*) reopens maps opened before.

## Overview

If the map has a top-level `notes` object (written by newer generators), the **Overview** button shows the languages as a bar with percentages and each main part with its languages, frameworks, libraries and platforms. Cards are colour-coded by language (code) and by approach (libraries).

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
- `src/dive/`: Dive in, the inside of a component
- `src/store/`: viewer state
- `src-tauri/`: native commands (file picker, confined file reads, repo paths)
- `docs/`: architecture, codemap schema and all specs ([index](docs/specs/README.md))
