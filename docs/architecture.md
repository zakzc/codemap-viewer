# Codemap Viewer — architecture

A desktop app (Tauri 2 + React 19 + TypeScript 6, Vite 8) that opens a codemap JSON file (`codemap/1`, produced by the separate codemap generator, or `schemaVersion: 5`) and lets you understand a codebase without reading code. The same map is shown in several views; clicking an item lights everything before and after it.

Repo: `github.com/zakzc/codemap-viewer`, branch `main`. macOS is the target (the launcher script is macOS-only; Tauri itself builds elsewhere).

## Documents

| File | What it is |
|---|---|
| `docs/specs/README.md` | Index of every spec and progress file, in order, with what to read |
| `docs/specs/04-viewer-v2/` | The product spec (v2) and the project log (`spec.md`, `progress.md`) |
| `docs/specs/05-understanding-improvements/` | Spec 6: M24–M35 |
| `docs/specs/06-repo-history/` | Spec 7: reading git history (draft) |
| `docs/specs/07-codemap-v5-data/` | Version 2.0, step 1: schema 5 maps (M36–M38) |
| `docs/specs/08-dive-in/` | Dive in: the inside of a component (M39–M41) |
| `docs/NewCodemapJson/` | Schema 5 sample map and React profile (reference only) |
| `docs/MEMORY.md` | Project decisions and gotchas |
| `README.md` | How to run, test and build; what each view does |
| `docs/codemap.schema.json` | The `codemap/1` format |
| `docs/specs/01-visualiser/`, `02-viewer-v1/`, `03-views-and-sidebar/` | Archived earlier specs (kept as written) |
| `docs/Refs/` | Reference images the design follows (tree, sidebar) |

## Commands

| Command | Does |
|---|---|
| `npm run dev` / `npm run tauri dev` | Vite dev server / the app in dev mode |
| `npm test` | `node --test src/**/*.test.ts` (Node's test runner on `.ts` files; pure logic only, no DOM) |
| `npx tsc --noEmit` | Type check (strict) |
| `npm run build` | `tsc && vite build` |
| `npm run launcher` | `tauri build --bundles app`, then `scripts/install-mac.sh` copies `Codemap Viewer.app` to `~/Applications`. Copy it to `/Applications` too if you open it from there |
| `cargo test` (in `src-tauri`) | Rust tests (recent maps, safe paths, repo paths, source slices) |

The app is unsigned: the first launch needs right-click → Open.

## Dependencies

Runtime: `react`, `react-dom`, `@tauri-apps/api`, `elkjs` (graph layout, in a web worker). Rust: `tauri`, `tauri-plugin-dialog`, `serde`, `serde_json`. Everything else is hand-written: pan/zoom, windowing, fuzzy search, Tarjan, squarified treemap, tree layout, icons. Adding a dependency needs a decision.

## Layers

```
 ┌──────────── React UI (src/) ────────────┐        ┌──── Rust (src-tauri/src) ────┐
 │ App → Sidebar + one view + side panel   │ invoke │ file dialog, confined reads, │
 │ views read a shared store and `Interaction` ─────▶ recent maps, repo paths,       │
 │ pure builders do the work (tested)      │        │ source slices, open in editor│
 └─────────────────────────────────────────┘        └──────────────────────────────┘
```

Principle: **logic is pure and tested** (builders, layouts, highlight, insights); components only draw. Everything visual is derived from the loaded map plus a small store.

## Data model (`src/model/`)

- `types.ts`: `CodeNode`, `CodeEdge`, `NodeKind`/`EdgeKind` (const arrays), `CodemapDocument`, `LoadedMap` (`manifest`, `nodes`, `edges`, `indexes`, `loadedShards`, `skipped`), `Result<T>`.
- `loader.ts`: hand-written guards (`parseDocument`, `parseCodemapText`). Malformed entries are skipped and counted, never thrown. For `codemap/1`, only data a shipped feature uses is kept (the rest is dropped at load); `changes-with` edges are dropped. History keeps each commit's `bulk` mark and, if truncated, `scannedCommits`.
- Schema 5: `parseDocument` picks the format. `v5Parse.ts` (with `v5Fields.ts`, `v5Taxonomy.ts`, types in `v5Types.ts`) validates the whole map; `v5Project.ts` (`projectV5`) turns it into the model below at declaration level, lifting links from folded items, so views read `LoadedMap` only (the dive is the exception, see Views). The full data is kept in `manifest.detail` (all of it, for later visualizations); `warningNotes` feeds the sidebar footer; Details shows `sourceKind` when the app kind stands in for the map's. `guards.ts` and `plural.ts` are shared helpers.
- `indexes.ts`: `childrenByParent`, `outgoing`, `incoming`, `ancestors` (stops at a missing parent or a cycle).
- `shards.ts`, `sharding.ts`: a map can be a manifest plus `shards/`. `loadCodemap(readFile)`, `readShard`, `mergeShard` (immutable), `needsShard`, `unloadedShardOf`, `hasUnloadedShards` (any shard missing: Outline, Details and Insights then say incoming counts may be incomplete), `linkEdges` (loaded edges plus rollup stand-ins for unloaded shards).
- `resolve.ts`: `nearestVisible`, `resolveLines` (merge edges to the nearest visible item, sum counts, drop self-loops), `lineKey`.
- Also: `history.ts` (commit search, `commitsTouching`), `search.ts` (fuzzy), `features.ts`, `libraries.ts`, `overview.ts`, `palette.ts` (language and role colours), `describe.ts` (`describe`: one-line description; `hideInternal`: the Public only predicate, passed as `hide` to `buildCards`/`buildTreeRows`/`childNodes`), `syntax.ts` (`colourLines`: hand-written tokenizer for TypeScript/JavaScript and Python), `recent.ts`, `views.ts` (`ViewMode`, `VIEWS` registry).

## State (`src/store/`)

`viewerStore.ts` is one module-level state read with `useSyncExternalStore` (`useViewer()`); actions are plain exported functions. Fields: `map`, `view`, per-view state (`openCards`, `treeExpanded`/`treeIsolated`, `nestedExpanded`/`nestedIsolated`, `renderExpanded`, `depLevel`, `treemapRoot`/`treemapColour`), `showDescriptions`/`publicOnly` (remembered in `localStorage` through `preferences.ts`), `issuesOpen`, `tour` (step index), `flowRoot`, `dive` (`dive.ts`: `{ trail, pinned }` or null), `peek` (cleared when the pin or map changes, `peek.ts`), `selection` (`{ pinned }`), `mode` (path/direct), `kindFilter`, `includeLibraries`, `activeCommit`, `lens`, `focusedCard`, `loadingShards`, `repoPath`, `reveal`, `error`.

- **Click-to-highlight:** a click pins (`togglePin`); hover only changes CSS. Esc order: peek → tour → dive (its pin, then one level) → commit → lens → tree/nested isolation → focus view → pin.
- **Switching view** keeps the pin and reveals it in the target view (`setView`, `hierarchyReveal`, `renderReveal`; Flow takes it as its root, `flowRoot`). The File tree and the Tree diagram share `treeExpanded`/`treeIsolated`; Nested has its own.
- **Dive:** `keepDive` closes it whenever the state points at the map (another map or view, a new selection, reveal, lens or commit, Issues opened).
- **Shards:** actions that open a folder in an unloaded shard load it first (`afterShards`; stale-request guards with an epoch).

## The highlight pipeline (shared by every view)

`canvas/useInteraction.ts` → `resolveLines(edges, indexes, visibleIds, kinds)` → `highlight/traverse.ts` `computeHighlight` (Path: whole chain before and after, cycle-safe; Direct: one line away; a folder or file selects with its descendants) → `canvas/interaction.ts` `pathSides`/`rowClasses`. Views never compute highlight themselves. Colours: before = orange (`--in`), after = blue (`--out`); ancestors of lit items stay lit; the rest dims. A view may pass its own `edges` (tree views use `tree/libraryLinks.ts` `treeEdges`, so library lines land on rows and groups; the dive passes the links of one component and its own pin).

The Flow view is the exception: it does not run this pipeline; it marks the pinned item and dims by lens or commit (`canvas/derive.ts`).

Lenses (`highlight/lens.ts`: feature, tool, load path) and the commit view dim everything but their items, in every view.

## Views

One registry entry (`model/views.ts`), one component, one sidebar icon (`sidebar/icons.tsx` `VIEW_ICONS`, exhaustive).

| View | Folder | How |
|---|---|---|
| Component (default) | `canvas/`, `layout/` | Expandable cards with rows; ELK layered layout in a worker (`layout/elk.worker.ts`), animated re-layout, minimap, nesting and relationship lines; semantic zoom by CSS class (`zoomLevel` in `view.ts`, sizes unchanged) |
| File tree | `tree/` | Virtualised `role="tree"` list in the `tree` command style plus folder icons (open or closed, `folderIconOf`), tags, extension badges, size bars, relation rows under the pinned row, isolation with breadcrumb |
| Tree diagram | `chart/` | Top-down boxes with orthogonal connectors and tiers (after diagram-design `tree.png`); `layoutChart` is pure and iterative |
| Nested | `nested/` | Boxes inside boxes; a click pins and shows only that box, bigger, with a Back bar |
| Render tree | `render/` | ELK top-down flow chart of what renders what, nodes coloured by role (`roles.ts`) |
| Dependencies | `graph/` | Arc diagram on one axis (package/directory/file), fan-in sizes, cycles by iterative Tarjan (`scc.ts`) |
| Treemap | `treemap/` | Squarified, area = `loc`, colour by language, commit count or hotspot rank (`hotspot.ts`), drill-down |
| Flow | `flow/` | Sequence diagram of what the root item calls (`flowSteps`, iterative, capped; `layoutFlow`); root in `flowRoot` (`keepFlowRoot`), **Make root** |
| Neighbourhood | `neighbourhood/` | The pinned item between its direct sources and targets (`buildNeighbourhood`, `layoutNeighbourhood`); needs no state of its own |
| Layers | `layers/` | UI / Logic / Server / Libraries bands by symbol kind, aggregated arrows, against-the-flow in the accent |

**Dive in** (`dive/`, not a registry view): for a schema 5 map, the eye on a component row (or `D`) draws that component's inside over the Component view, which stays mounted and `inert` so Back finds it unchanged. `buildDive(manifest.detail, id)` (cards and links, from the full data rather than `LoadedMap`; rows typed for their colour by `diveTypes.ts`; hook calls and parameter reads, which the map records elsewhere, are moved to the rows that use them) → `layoutDive` (three fixed columns, no ELK) → `DiveView`, reusing `Card`, `useInteraction`, `useViewport` and `lineShapes` (`withinCard`: links within the component card loop along its left edge; `keepDirection`). The eye on an outside component adds to the trail; the legend is `DiveColourCode`.

Common building blocks: `canvas/useViewport.ts` + `viewport.ts` (pan, wheel, pinch, fit, centre), `canvas/FloatingBar.tsx` (Fit, zoom, view-specific buttons), `canvas/ViewControls.tsx` (Path/Direct, Kinds), `canvas/StatusPill.tsx`, `canvas/RelationshipLines.tsx` (lines and arrowheads), `panels/ColourCode.tsx` (legend per view), `tree/treeRows.ts` (`buildTreeRows`, used by tree, Nested and Tree diagram).

## Panels and chrome

- `sidebar/`: expanded and icon-only layout, groups Maps / View / Explore / Display, recent maps, footer info. State in `localStorage`: `codemap-viewer.sidebar-collapsed`. `ThemeSwitch.tsx` (top center of the canvas) + `useTheme.ts` set `<html data-theme>` (dark, light, solarized, sepia) and `data-dots` before first paint; keys `codemap-viewer.theme`, `codemap-viewer.dots`; follows the system until a choice is made.
- `panels/`: `Details` (pinned item; tabs Details/Source), `Insights` (facts + "Ask Claude" brief), `Tour` ("Start here" card over the canvas, `tour/tour.ts`), `Story` (in Details: history of a file or folder and files changing with it, `insights/story.ts`), `Issues` (design problems, `issues/issues.ts`; open state `issuesOpen`, takes the side panel after commit and lens), `Outline` (a file's symbols, `insights/outline.ts`), `TestLinks` (Tested by / Tests, `insights/coverage.ts`; `hasTests` also gates the Untested issues), `Peek` (lines around an edge's `at`, via `read_source_lines`), `CommitPanel`, `LensPanel`, `Overview` (language bar and parts from `notes`), `Search` (code and commits, `/` or ⌘K), `SourcePreview`, `CodeText` (one coloured source line, used by `SourcePreview` and `Peek`), `RecentMaps`, `LensMenus`.
- `insights/insights.ts` (`insightsFor`, `insightLines`) and `insights/brief.ts` (`claudeBrief`): pure; nothing is sent anywhere; map strings are fenced as data; no absolute paths; source only if the box is ticked.

## Rust side (`src-tauri/src/`)

`src/settings/` is an empty placeholder. Commands (registered in `lib.rs`): `open_codemap_file` (native picker, async), `get_recent_maps`, `open_recent_map`, `clear_recent_maps`, `read_codemap_file`, `get_repo_path`, `pick_repo_path`, `read_source_lines`, `open_in_editor`. TS wrappers: `src/tauri/commands.ts`.

- **Read confinement:** reads are limited to the folder of the opened file (`safe_path.rs`: no absolute paths, no `..`, no escaping symlinks). `open_recent_map` only accepts paths already in the saved list.
- Per-machine files in the app data dir: `recent-maps.json` (last 10, `recent_maps.rs`), `repo-paths.json` (project key → repo folder, `repo_paths.rs`). Corrupt files read as empty.
- `source.rs`: 2 MB cap, UTF-8 only, 400-line cap; `editor.rs`: `code -g`, then `xed -l`. Both are confined to the saved repo folder.
- Window 1280×800, `csp: null`, bundle id `com.codemap.viewer`.

## Conventions

- TypeScript strict; no `any`; no nested ternaries (use a function or `if`); no new dependency without a decision.
- TDD for spec work: test first, then code. Never delete or weaken a test to pass.
- Keep only data a shipped feature uses (exception: schema 5 data, see `docs/MEMORY.md`).
- Update the feature's `spec.md` and `progress.md` (and `docs/specs/04-viewer-v2/`) whenever behaviour or design changes; close each milestone with a test and security review.
- Commit and push only when asked; commit messages trace back to the spec/milestone.
- Tests run with Node's runner on pure modules; React components are checked by `tsc`, `vite build`, data-driven scripts on real maps, and by use (no browser is available for automated visual checks; the user checks on screen and `progress.md` records it).

## Where to start for common changes

| Change | Touch |
|---|---|
| New view | pure builder + test, component, `model/views.ts`, `VIEW_ICONS`, `App.tsx` `viewElement`, `ColourCode.tsx`, store fields if it has state, `setView` reveal |
| New edge/node kind | `model/types.ts` arrays, loader guard, palette/legend, any exhaustive record (`layerOf`, `VIEW_ICONS`); for schema 5, `model/v5Types.ts` arrays and the two tables in `model/v5Project.ts` |
| New command | Rust fn + `generate_handler!`, wrapper in `src/tauri/commands.ts`, confinement via `safe_path` |
| Colour or theme | CSS variables in `src/canvas/canvas.css` (light `:root`, one `:root[data-theme="…"]` block per other theme), `--dive-bg`/`--dive-accent` included; dive row-type colours in `dive/diveTypes.ts`; both checked by `sidebar/contrast.test.ts` |
