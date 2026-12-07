# Codemap Viewer — spec (v2, consolidated 2026-12-01)

The current spec: everything built in M0–M22 in one place. Progress is tracked in [progress.md](progress.md). Formats: `codemap/1` ([schema](../../codemap.schema.json)) and, since M36, `schemaVersion: 5` ([spec](../07-codemap-v5-data/spec.md)).

**Archive** (kept as written, not updated any more):
- [docs/specs/01-visualiser/spec.md](../01-visualiser/spec.md): the original visualiser spec (Spec 3 v0.2, from the generator project).
- [docs/specs/02-viewer-v1/spec.md](../02-viewer-v1/spec.md): the v1 viewer spec (M0–M11) with its full decision history.
- [docs/specs/03-views-and-sidebar/spec.md](../03-views-and-sidebar/spec.md): the Spec 4 draft (views, sidebar, insights) with its full decision history.

# Feature

## The goal

A Tauri 2 + React + TypeScript desktop app that opens a codemap file and lets you understand a codebase without reading code: the same map can be read as expandable cards, a file tree, a tree diagram, nested boxes, a render flow chart, a dependency arc diagram, a treemap and layers. Clicking an item lights everything before and after it; a sidebar holds the commands; Insights explain what each part is and how it connects.

## Status

| Part | Milestones | State |
|---|---|---|
| Loading, model, canvas (Component view), layout, relationship lines, libraries, focus view | M0–M5.5 | Built |
| Highlight, floating bar, pan/zoom, minimap | M6, M7 | Built |
| Overview + colour coding, search + commits + Details, features/tools/load path | M7.5, M8, M9 | Built |
| Launcher, whole-path highlight, Color code legend, lazy shards | M9.5, M10, M11 | Built |
| Click-to-highlight (no hover), views foundation, recent maps | M11.5, M12, M13.5 | Built |
| File tree (model, UI, integration), Nested view | M13–M15, M15.5 | Built, checked by you in the app |
| Sidebar (with Light/Dark switch), Render tree, Dependencies, Treemap, Layers | M16–M20 | Built, checked by you in the app |
| Insights + Claude brief | M21 | Built, checked by you in the app |
| UI improvements: richer File tree, Nested click-to-focus, Tree diagram view | M22 | Built, checked by you in the app |
| Themes: Dark, Light, Solarized, Sepia + dotted background | M23 | Built, checked by you in the app |
| Descriptions and Public only (Spec 6, `docs/specs/05-understanding-improvements/`) | M24 | Built, checked by you in the app |
| Call-site Peek and file Outline (Spec 6) | M25 | Built, checked by you in the app |
| Syntax colouring in the Source tab and Peek (Spec 6) | M25.5 | Built, checked by you in the app |
| Issues panel (Spec 6) | M26 | Built, checked by you in the app |
| "Start here" tour (Spec 6) | M27 | Built, checked by you in the app |
| Flow view (Spec 6) | M28 | Built, checked by you in the app |
| Story, changes-together, Hotspots (Spec 6) | M29 | Built, checked by you in the app |
| Neighbourhood view and semantic zoom (Spec 6) | M30 | Built, checked by you in the app |
| Tests ↔ code (Spec 6) | M31 | Built, checked by you in the app |
| Schema 5 maps (`docs/specs/07-codemap-v5-data/`) | M36–M38 | Built |

## Scope

### Core (built)

- **Open** a codemap `.json` (single file, or a manifest with `shards/` next to it) through a native picker; validate with hand-written guards; build indexes. **Recent maps:** the last 10 opened files are remembered per machine and reopen in one click (menu and start screen); only paths already in the saved list can be reopened (read confinement).
- **Component view** (default): expandable cards (project → package → directory → file → symbols) with `+`/`−`, nesting lines, relationship lines merged to the nearest visible ancestor, kind filter, ELK layered layout with animated re-layout, pan/zoom/fit, minimap, floating bar (Fit, zoom, Collapse all, Expand one level, Path/Direct, Kinds).
- **Dive in** (M39–M41, schema 5 maps): the eye on a component row shows its inside over the Component view; see [08-dive-in](../08-dive-in/spec.md).
- **Libraries** (`external` nodes) as separate cards left of the code behind **Include Libraries**, lines drawn library → code. **Focus view:** a card-header click shows only that card and what is after it and pins it. **Composition rows:** a row that a sibling renders/imports is placed under it, indented. **No lines inside one card.**
- **Click-to-highlight (all views):** a click pins an item and lights its whole path: before (orange) and after (blue), on rows, headers and lines; ancestors stay lit; the rest dims. Hover lights nothing (CSS hover only); keyboard focus lights nothing, Enter/Space pins. Path (default, no depth limit) / Direct (one line away). Card/folder/file selection includes descendants.
- **Overview** dialog from the codemap's `notes` (language bar, parts with languages, frameworks, libraries, platforms), language/approach colour coding on cards, **Color code** legend (view-specific part).
- **Search** (`/` or ⌘K; code and commit subjects), **commit view** (changed files lit), **Details panel** (note, doc, path, metrics, connections, recent commits, source preview, open in editor), **features**, **tools**, **load path**.
- **Shards:** opening a card or folder in an unloaded shard loads it; rollup stand-ins draw lines for unloaded shards; 2,000-row notice with Collapse all.
- **Launcher:** `npm run launcher` builds the release app and installs `Codemap Viewer.app` in `~/Applications` (macOS). Copy it to `/Applications` too if you open it from there.

### Views (M12–M22)

A view is one entry in the `VIEWS` registry and one component; the pinned item, Path/Direct, Kinds, Include Libraries, lenses, commit, search and the side panels are shared, and switching view keeps the pin and reveals it. An item appears in the sidebar only once its view is built.

- **File tree** (built): virtualised `role="tree"` of project → package → directory → file → symbol, in the style of the `tree` command (monospace, ├── └── │ connectors, no kind icons except a filled folder, open or closed, on project, package and directory rows; `docs/Refs/FiletreeSample.png`). Rows are 32 px: ROOT/PKG/DIR tags on folders, the symbol kind coloured by layer (UI / logic / server), a language-coloured extension badge on files, tinted project and package rows, `↓N` / `↑M` as pills, a language-coloured size bar. Row: chevron (16 px), name, language dot, badges, note marker, `loc`, `↓N ↑M` (rolled up for collapsed folders), size bar (not for folders). Every level collapses on its own; **◎ Show only this** isolates a subtree behind a breadcrumb (✕ or Esc leaves). The pinned row gets relation rows ("Imported / used by", "Imports / uses", 8 per group, click = pin, ↗ editor). Libraries group at the top with Include Libraries.
- **Nested** (built): containment as boxes inside boxes (diagram-design's `nested`): label tag on each box's top border, darker fill per level (capped), file icon bottom-right, symbols as chips, accent border only on the pinned box; built from `buildTreeRows` but with its **own expansion and isolation**; **a click on a box pins it and shows only it, drawn 35 % bigger, with a ← Back button at the top (and Esc) back to the full view; a symbol chip only pins**; first view opens project, packages and directories. No lines, no callouts.
- **Render tree** (built, M17): top-down ELK flow chart of what renders what. Nodes are `component`, `hook`, `store`, `function` (and libraries with Include Libraries); edges are the kinds on in **Kinds** between them (default shows `renders` and `reads`; turn on `calls` or `uses` for more). Roots = nodes that render something and are rendered by nothing, entries first (a cycle nothing enters gets a root too); shared nodes are drawn once with several incoming edges. Nodes are coloured by role (`entry`, `provider` by a `Provider`/`Context` name suffix, `component`, `hook`, `store`, `function`, `library`), edges carry `lazy` / `if` labels from `meta` and `×N`. The first view shows the roots and two more levels; `+N` / `−` on a node opens and closes it, **Expand all** and **Collapse all** in the bar. Click highlights the path through the whole chart, also through collapsed nodes; pan, zoom and fit as in Component view.
- **Dependencies** (built, M18): arc diagram. Items sit on one axis in tree order at a level chosen in the bar (Package / Directory / **File, the default**): a directory is an item when it has files of its own (nested ones too), and a file or directory with no item above it stays an item. Libraries come first when Include Libraries is on. One arc per merged line (arrow at the used item, thickness = number of links, taller for farther items, capped); circle size = used by (fan-in). **Cycles** (strongly connected groups of two or more over the visible `imports`/`renders` lines) use the single accent colour (`--cycle`) on circles and arcs. A click on an item lights its path (before orange, blue after) and dims the rest. **Kinds**, a one-click **Imports** button (it flips `imports` in the same `kindFilter`) and **Include Libraries** show or hide dependencies. Pan, zoom and fit as in Component view; ←/→ move between items.
- **Tree diagram** (built, M22): the containment tree as a top-down diagram like diagram-design's `tree.png`: a box per project/package/directory/file/symbol, **orthogonal connectors**, tiers labelled on the left (`TIER 1 · PACKAGE`), a corner tag (ROOT, PKG, DIR, FILE…), bold name, a sub-line (`loc`, version, badges), `↓ used by ↑ uses`, a round **+N / −** button on each box, a legend under the diagram. The first tier is coral (`--root`), folders white, files and symbols grey; dotted background. Leaves sit side by side and each parent is centred over its children (`chart/chartLayout.ts`, pure). It **shares the File tree's expansion and isolation** (open a folder in one, it is open in the other); double-click a folder to show only it (breadcrumb ✕ or Esc to leave). Click pins and lights the path; pan, zoom and fit as in Component view.
- **Treemap** (built, M19): squarified; area = `loc` (folders add up their files; a file without `loc` gets a minimum cell, "no size" in its tooltip). Three levels are drawn at once, folders as a header over their children; labels only where they fit. **Colour by** Language (file extension) or Changes (commits in `history` touching the file, stronger accent = more; disabled without `history`). Click pins and lights the path (cells below the depth shown stand in for what they hold); **double-click** a folder (or Shift+Enter) draws it full size, with the breadcrumb to go back (a folder in an unloaded shard loads first). The layout is a fixed 1200×720 box scaled to the window, so there is no pan/zoom.
- **Layers** (built, M20): horizontal bands UI / Logic / Server / Libraries (top to bottom). Items are files (and libraries with Include Libraries), each placed by the kind of its symbols: `component`/`hook` = UI; `function`/`class`/`type`/`store` = Logic; `route`/`endpoint`/`command` = Server; `external` = Libraries; the majority wins, a tie goes to the upper layer, a file with no layered symbol counts as Logic. Inside a band files are chips grouped by package. Arrows in the right gutter add up the lines between two layers (×N, respecting Kinds); **against the flow** (a lower layer using a higher one) uses the accent colour `--cycle`. Click on a chip lights its path and the arrows that carry it. Fixed 1000+170 px drawing scaled to the window; no pan/zoom.

- **History** (built, M29): Details shows a **Story** for a pinned file, folder or package (count, first and last commit, 3 biggest non-bulk commits, 5 subject groups, 3 "why" commits; says when the history is truncated) and, for a file, **Changes together with** (≥ 3 shared commits, bulk and > 30-file commits ignored, 5 at most, "no link in the map"). The Treemap adds **Hotspots**: rank of commits × (1 + files depending on the file, tests aside).
- **Flow** (built, M28): a sequence diagram of what the pinned item calls (`calls`, `renders`, `requests`, `routes`, `spawns`, `reads`, `writes`), depth first in source order, 6 deep, 60 steps, with the rest counted; a call back into the path is drawn once and not followed. Up to 8 lifelines (files; the rest grouped). A click pins the target without moving the root; **Make root** does, as does picking an item elsewhere (search, Details, tour, Issues). Libraries only with Include Libraries; the Kinds filter does not apply. It marks only the clicked item (no before/after colours); a lens or commit dims the other steps. It says when nothing is pinned, nothing is called, the map records no calls, or shards are unloaded.

### Sidebar (M16, built)

The top toolbar becomes a left sidebar like `docs/Refs/SideBarLayout.png`: **expanded** (~240 px, icon + name) and **collapsed** (~56 px, icons with a tooltip on hover and focus), toggled by a button at the top and remembered between launches. Groups:
- **Maps:** Open codemap…; Open recent (last 10, file name + folder, Clear recent; inline list when expanded, flyout when collapsed).
- **View:** one item per view, the current one highlighted (`aria-current`).
- **Explore:** Search (field; collapsed icon expands and focuses it; `/` and ⌘K work), Overview, Features, Tools (inline when expanded, flyout when collapsed; disabled with a hint when the map has none).
- **Neighbourhood (M30):** a view with the clicked item in the middle, what uses it directly on the left (orange) and what it uses on the right (blue), 12 a side, most links first, "+N more". An item speaks for what is inside it; libraries only with Include Libraries; the Kinds filter applies. A click on a neighbour moves it to the middle.
- **Semantic zoom (M30):** in the Component view, below 50 % rows show names only; below 30 % rows are hidden and headers stay. Sizes and layout never change.
- **Syntax colouring (M25.5):** the Source tab and Peek colour comments, strings, numbers and keywords in TypeScript, JavaScript and Python (`--syn-*` per theme); the text is never changed; other languages are plain. Hand-written, so approximate on rare cases, and a snippet that starts inside a block comment can be miscoloured.
- **Peek and Outline:** every connection in Details and every relation row in the File tree has **Peek**: up to 9 source lines around the first place the relationship appears, in a floating box (closed by ✕, Esc first, another Peek, or a change of pin); without a location or repo folder it says why. A pinned file's Details lists its **Outline**: symbols in source order with kind, exported mark, line range, used-by count and description (first 200). While any shard is unloaded, the Outline and the incoming connections say they cover loaded shards only.
- **Issues (M26):** Explore opens a side panel listing Cycles (imports/renders between files, with the weakest link and **Show in Dependencies**), Against the layers (up to 50 file links going up UI → Logic → Server), God files, Orphans, Unstable packages and, only on maps with `tests` edges, Untested files. A click pins and reveals; the panel stays until closed (✕ or the sidebar item). It says when shards are unloaded, and on a map with no links between files it says there is nothing to check. Rules and thresholds: `docs/specs/05-understanding-improvements/spec.md` R15–R24.
- **Start here (M27):** Explore opens a card over the canvas that walks up to 10 items: entry points (3), hubs (3), feature core (2) and shared (2) members. Each step pins and reveals its item and says one thing about it (its description, else who uses it, else the first insight); Previous/Next move, ✕ or Esc close it and keep the pin. It says when shards are unloaded, or that the map holds too little for a tour.
- **Display:** Include Libraries, Descriptions (default on), Public only (default off), Color code (toggles; the two new ones are remembered). A description is the first sentence of `note`, else `doc`; Public only hides symbols with `exported === false` (the pinned one stays) in the Component cards, File tree, Tree diagram and Nested view.
- **Tests ↔ code (M31):** Details lists **Tested by** (test files with a `tests` link to the item or anything inside it) and, for a test file, **Tests** (what it covers), 10 each plus "+N more"; neither appears on a map without such links, and both say when shards are unloaded.
- **Footer:** map info (project, nodes, edges, skipped, `loading <shard>…`). The **Dark | Light | Solarized | Sepia** switch (round arrow swatch per theme, plus a dotted-background toggle) sits at the top center of the canvas (centered in the space left of the side panel when one is open), not in the sidebar. The theme follows the system (Light/Dark) until you pick one; Solarized is the dark variant. Theme and dots are remembered (`codemap-viewer.theme`, `codemap-viewer.dots`) and set on `<html data-theme>` / `data-dots` before the first paint.
Path/Direct and Kinds stay in each view's floating bar. Icons are hand-written inline SVG.

### Insights (M21, built, no AI)

Two new sections in Details, below the connection lists, for the pinned item in any view:
- **Insights:** templated sentences from the data: composition (counts by kind, files, `loc`, language shares), who uses it and what it uses grouped by folder/package (libraries by name), direction between sibling folders ("`controllers` → `data`, never the reverse"), role signals (`entry`, `hub`, nothing uses it, fan-in rank among siblings), history (commits, last 3 subjects, most changed files); says when counts are partial (any shard unloaded; "nothing depends on it" then reads "Nothing loaded so far depends on it.", and a one-way pair ends "no link back among what is loaded." instead of "never the reverse").
- **Ask Claude:** a read-only text box with a ready-to-paste brief (item, children, connections, history, then: why is this organised this way, what does each element do, how do they connect, what is inference) and **Copy**. Optional **Include source preview** (off by default; first 60 lines, file or symbol, repo folder set; fenced as data). Nothing is sent by the viewer.

## Explicit non-goals

- Generating or refreshing the codemap (the generator owns it); any generator change; editing notes, manual edges or feature overrides; storing positions in the codemap.
- AI inside the viewer, network calls, API keys, automatic sending (M21 only prepares text to paste).
- New dependencies: pan/zoom, search, windowing, squarify, arcs, SCC, icons are hand-rolled; only Tauri, React, TypeScript, Vite and ELK.
- Drawing links in the tree or Nested views; margin callouts; dependency matrix, Before/After delta, git graph.
- User/profile blocks, a resizable sidebar, moving Path/Direct and Kinds out of the view bars.
- Canvas/WebGL rendering, Swift port, `.json.gz`, auto-reopen of the last map at launch, persisting expansion or isolation between launches.
- Writing to the codemap folder or the analysed repo.
- Auto-test files beyond the TDD tests named in `progress.md` (user rule).

# Implementation

## Source layout

```
src/
  model/      types, loader (guards, pruning), v5Types/v5Parse/v5Project (schema 5), indexes, resolve (nearest visible, merged lines), shards, sharding,
              history, search, features, libraries, overview, palette, describe, syntax, recent, views (pure TS, no UI imports)
  highlight/  selection (pinned only), traverse (Path/Direct, before/after, ancestors), lens, loadPath    (pure)
  layout/     elk.worker, elkClient, layout, geometry (the Render tree has its own ELK graph in `render/`)
  store/      viewerStore (one store, useSyncExternalStore), openCards, preferences (remembered on/off flags), peek (open/close rules)
  canvas/     Canvas, Card, Row, cards (build + accent), lines, view, interaction (+ rowClasses), derive,
              useInteraction (shared by every view), useViewport, FloatingBar, ViewControls, Minimap, StatusPill, legend
  tree/       treeRows, relations, items, guides, keys, libraryLinks (pure); TreeView, TreeRowView, RelationRows, Breadcrumb
  nested/     nestedBoxes (+ clickAction, pure), NestedView
  chart/      chartLayout (pure), TreeChart                                                  (M22)
  panels/     Search, Details, SourcePreview, CommitPanel, LensPanel, LensMenus, Overview, ColourCode, RecentMaps, Insights, Outline, TestLinks, Peek, CodeText, Issues, Tour
  sidebar/    Sidebar, SidebarGroup, SidebarItem, SidebarMenu, ThemeSwitch, icons, layout + theme (pure), useSidebarCollapsed, useTheme
  render/     renderGraph, renderLayout, roles (pure); RenderTree, useRenderLayout           (M17)
  graph/      arcs, scc (pure); Dependencies                                                  (M18)
  treemap/  squarify, treemap (pure); Treemap                                              (M19)
  layers/   layers (pure); Layers                                                         (M20)
  insights/ insights, brief, outline (pure); the panels are in panels/               (M21, M25)
  issues/     issues (pure); the panel is in panels/                                        (M26)
  insights/   story (pure: storyOf, coChange); treemap/ hotspot (pure)                     (M29)
  flow/       flow (pure); Flow                                                            (M28)
  neighbourhood/ neighbourhood (pure); Neighbourhood                                       (M30)
  insights/   coverage (pure: hasTests, testedBy, testsOf); the section is panels/TestLinks   (M31)
  tour/       tour (pure); the card is in panels/                                           (M27)
  tauri/      commands (wrappers)
src-tauri/    open_codemap_file, read_codemap_file, get/pick_repo_path, read_source_lines, open_in_editor,
              get_recent_maps, open_recent_map, clear_recent_maps; safe_path, source, editor, repo_paths, recent_maps
```

## Key types

`CodeNode`, `CodeEdge`, `Feature`, `Commit`/`History`, `Rollup`, `ShardRef`, `LoadedMap`, `MapIndexes`, `Notes` mirror `docs/codemap.schema.json` (see the v1 spec for the full definitions; unknown fields are ignored, defaults `count = 1`, `confidence = 'exact'`, `tags = []`). Added since v1:

```ts
export type ViewMode = "component" | "tree" | "nested" | "render" | "deps" | "treemap" | "layers" | "chart"; // all built; "chart" is shown as "Tree diagram"
export interface Selection { pinned: Sel | null }                       // no hovered since M11.5
export type TreeRowKind = NodeKind | "libraries" | "library-group";
export interface TreeRow { id: string; kind: TreeRowKind; name: string; depth: number; canExpand: boolean; expanded: boolean;
  badges: string[]; hasNote: boolean; loc?: number; detail?: string; sizeRatio?: number; languageColour?: string }
export interface Guide { verticals: boolean[]; branch: "tee" | "elbow" | null }
export interface RelationRow { id: NodeId; name: string; kind: NodeKind; edgeKind: EdgeKind; count: number; at?: { path: string; line: number }; confidence: Confidence }
export interface NestedBox { row: TreeRow; level: number; children: NestedBox[] }
export type RenderRole = "entry" | "provider" | "component" | "hook" | "store" | "function" | "library";
export type TreemapColour = "language" | "changes" | "hotspots";
export type LayerId = "ui" | "logic" | "server" | "libraries";
export interface ChartNode { id: string; row: TreeRow; depth: number; x: number; y: number }
export type DepLevel = "package" | "directory" | "file";
export interface ArcItem { id: NodeId; name: string; kind: NodeKind; fanIn: number; fanOut: number; inCycle: boolean }
// treemap: TreemapCell/PlacedCell/TreemapColour (src/treemap/treemap.ts); layers: LayerId/LayerBand/LayerEdge (src/layers/layers.ts); insights: Insights/GroupCount (src/insights/insights.ts); chart: ChartLayout/ChartLink/ChartTier (src/chart/chartLayout.ts)
```

Store fields: `map`, `view`, `openCards`, `treeExpanded`, `treeIsolated`, `nestedExpanded`, `nestedIsolated`, `renderExpanded`, `depLevel`, `treemapRoot`, `treemapColour`, `focusedCard`, `includeLibraries`, `selection`, `mode`, `activeCommit`, `lens`, `loadingShards`, `repoPath`, `reveal`, `kindFilter`, `error`. Per-view state is session only; the Tree diagram reuses `treeExpanded`/`treeIsolated`.

## Data flow (every view)

1. **Load:** Tauri picks the file (async command) and confines reads to its folder → `loadCodemap` → shards on demand (`readShard` + `mergeShard`, `epoch` + `inFlight` guards).
2. **Derive:** a view's builder gives its visible items → `useInteraction` resolves lines (`resolveLines(linkEdges(map), indexes, visibleIds, kinds)`: nearest visible ancestor, merged counts, rollup stand-ins) → `computeHighlight` (adjacency, before/after, ancestors) → `pathSides`. The tree views pass their own edges (`treeEdges`: library ends move to the library row, its group or the Libraries row).
3. **Render:** views read the interaction only; they never compute highlight.
4. **Switch view:** selection, lens, commit and filters stay; the pinned item is revealed in the target view (`setView`); search, lenses, commits and Overview reveal in both tree states (`hierarchyReveal`).
5. **Esc order:** commit → lens → tree/tree diagram/nested isolation → focus view → pin.

## Highlight rules

`selected = pinned`. Rows: own edges; folders, files and card headers: node + descendants. Only kinds in `kindFilter` count. Lines inside a selection are not highlighted; a cycle line is both, outgoing wins. Colours (Sereia's pairs): light `#1A5FB4` / `#C2410C`, dark `#5AA9FF` / `#FF8A4C`. Rows on the path get a 14 % tint and a 3 px bar; headers take the colour of their own node or of the path rows they hold; `aria-label`s end with "before / after the selection". A collapsed row a line lands on shows `N linked`.

## Component view details

Line style: solid exact/inferred, dashed heuristic, dotted manual; neutral at rest. Default kinds: `imports`, `renders`, `reads`, `writes`, `requests`. Initial view: project + package cards. Card header is a filled band; cards are coloured by language (stripe, header tint, border when one language) and library cards by approach. Libraries: dashed amber, version at the right, not expandable. Row badges: `entry`, `hub`, `lazy`, `exported`; `+N internal` for hidden symbols. Over 2,000 rows: notice with Collapse all.

## Shards and rollups

A `package`/`directory` at or below a shard root whose shard is unloaded can be opened (`needsShard`); the store loads it first, then continues (also for commits and features: `shardsForIds`). Rollup stand-in edges (inferred) draw lines for unloaded shards and are replaced by real edges on load. Not done: searching unloaded nodes; tool lens, load path and Details links do not load shards.

## Views: implementation notes

- **Tree:** `buildTreeRows(map, expanded, { isolated, includeLibraries })` → `treeGuides(rows)` → `treeItems(rows, relations)` (relation rows are fixed-height items under the pinned row) → windowed list (32 px rows, overscan 10). Selection kind: folders/files `card`, symbols/libraries `row` (`selectionKindOf`). Keys via `keyAction` (shared with Nested).
- **Nested:** `buildNestedBoxes(rows)` (iterative) → nested DOM, CSS flex-wrap, shade per level (max 6); every visible box is in the DOM, so the 2,000-row notice matters.
- **Render tree:** `buildRenderGraph(map, expanded | "all", kinds, includeLibraries)`, `renderRole`, `initialRenderExpanded`, `revealInRender`, `allExpanders`; `layoutRender` builds its own ELK graph (direction DOWN, fixed-size nodes, orthogonal routes, a straight line when ELK gives none) and reuses the worker, so `layout/layout.ts` and Component view are untouched. Highlight runs on the full chart (`"all"`) and is drawn on what is open. Store: `renderExpanded` (`null` = first view), `toggleRenderNode`, `expandRenderLevel`, `expandRenderAll`, `collapseRender`; reveals open the way from a root to the node.
- **Dependencies:** `arcNodeIds(map, level, includeLibraries)` → `arcEdges` (library ends stay only if on the axis) → `useInteraction` resolves the lines → `arcItems` (fan-in/out, `inCycle`) and `arcLayout` (positions, arcs, thickness). `stronglyConnected` is an iterative Tarjan (20,000-node chain tested). Store: `depLevel` (default `file`), `setDepLevel`. `FloatingBar` leaves out Collapse/Expand when a view passes none.
- **Treemap, Layers:** pure builders (`squarify`, `buildTreemap`, `layoutTreemap`, `commitCounts`; `layerOf`, `fileLayers`, `layerGroups`, `layerEdges`, `layoutLayers`) + a view each, all through `useInteraction`. Treemap state: `treemapRoot`, `treemapColour`, `drillTreemap` (loads an unloaded shard first). Both draw in a fixed box scaled by the SVG (no pan/zoom).
- **Tree diagram:** `buildTreeRows` → `buildNestedBoxes` → `layoutChart` (iterative: leaves in slots, parents centred, orthogonal links, tiers); pan/zoom via `useViewport`; expansion and isolation are the tree's.
- **Nested click:** `clickAction(pinnedId, isolatedId, id, kind)` decides pin and isolate; the isolated part is drawn with CSS `zoom` 1.35 and a Back bar.

## Sidebar notes (M16)

`App` becomes a shell: `<Sidebar/>` + main area (error banner, active view, side panel). `SidebarItem` (icon + label; collapsed: `aria-label` + tooltip on hover and focus), `SidebarMenu` (inline list or flyout, closes on Esc and outside click). `FeaturesMenu`, `ToolsMenu`, `RecentMenu` are split into item lists reused by the sidebar and the start screen. `Search` gets a sidebar variant with `focus()`. `controlStates(map)` (pure) holds the enabled/disabled hints of Overview, Features, Tools and Include Libraries. Collapsed state in `localStorage` (default expanded; missing/invalid/throwing storage = expanded).

## Recent maps notes

`recent-maps.json` in the app data dir (absolute paths, newest first, cap 10, tolerant load). `open_recent_map(path)` accepts only a path that is in the list and still a file, then sets `OpenedFolder` exactly like `open_codemap_file`. Recording never fails an open.

## Insights notes (M21)

`insightsFor(id, map)` (pure, memoised per `(map, id)`), `insightLines`, `claudeBrief` (cap about 6,000 characters excluding source, "+N more" for cuts, codemap strings fenced as data, no repo path, no file contents unless the box is ticked).

## Keyboard and accessibility

Rows, headers, boxes, cells are focusable with `aria-label` "name, kind, N outgoing, M incoming" plus the before/after suffix; trees use `role="tree"`/`treeitem` (`aria-level`, `aria-expanded`, `aria-selected` = pinned). ↑/↓ move, →/← expand/collapse or move into/out, Home/End, Enter/Space pin, `/` or ⌘K search. Status pill is a polite live region. Colour is never the only cue. Honour `prefers-reduced-motion` and `prefers-reduced-transparency`. Icon-only controls have names and tooltips on focus.

## Ideas taken from diagram-design (its README, and the `nested` screenshot)

One accent for the focal element; tree and nested for hierarchy; dependency arc with fan-in and cycles; heatmap/treemap for hotspots; layer stack; flowchart. Not taken: architecture-delta, git graph, matrix, margin callouts.

# Assumptions & Decisions

Full history with evidence is in the archived specs; this is the current set.

| Tag | Item |
|---|---|
| EXPLICIT | Stack Tauri 2 + React + TypeScript, SVG for the canvas, ELK layered layout, Sereia-style highlight; libraries left of the code behind Include Libraries; click on a card header = focus + pin; commit search by subject; no unused data kept in memory (loader prunes); no generator change. |
| EXPLICIT | Overview and colour coding from the generator's `notes` (languages, parts); Color code legend; features menu with "All features"; Sereia's exact colours, no path step limit, headers tinted. |
| EXPLICIT | Highlight on a simple **click**, not hover (M11.5); Component view stays as it is and is called "Component"; File tree like the `tree` command; arrows 20 % bigger. |
| EXPLICIT | Views: Component, File tree, Nested (diagram-design), Render tree (flow chart like `docs/Refs/treeViewSample.png`), Dependencies, Treemap, Layers, all progressively; Layers by `kind`; Render tree coloured by kind and role if possible; Dependencies default level `file`, with Kinds/Imports/Include Libraries to show or hide dependencies; tree and Nested may differ in what is expanded; folders have no size bar; tree opens with project and packages. |
| EXPLICIT | A **Light/Dark switch** (first in the sidebar; moved to the top right of the canvas on request, then to the top center, 2026-12-02); sidebar grouping Maps / View / Explore / Display as proposed (user, answers to OQ 1 and 2); the remaining defaults are proposals the user will test and may change. |
| EXPLICIT | Recent maps (last 10); sidebar like `docs/Refs/SideBarLayout.png` with grouped controls (Maps, View, …) and a collapsed icon-only state; Insights with no AI plus a paste-ready brief with an optional source preview; no generator-written explanations. |
| OBSERVED | The codemap has structure (`kind`, `parent`, edges, `metrics`), `note`/`doc`, tags `entry`/`hub`, `meta.lazy`/`conditional`/`category`/`version`, `history`, `notes`; no per-node language (derived from the extension), no layer or role data, no "why". |
| OBSERVED | The architecture overview is `docs/architecture.md` (written after M22); detail lives in this spec, the archives and `progress.md`. The generator's Spec 2 is v1.3 (`notes`). |
| INFERRED | **Libraries off by default; in focus view only the libraries the visible code uses.** → Risk: a library not used by the focused subtree is hidden. |
| INFERRED | **`changes-with` edges are ignored.** → Evidence: undirected, heuristic, breaks before/after. → Risk: no co-change view. |
| INFERRED | **Hand-rolled pan/zoom, fuzzy search, windowing, squarify, SCC, icons.** → Evidence: no new dependencies. → Risk: more code to maintain; all pure parts are unit-tested. |
| INFERRED | **Path is the default mode.** → Risk: a hub lights most of the map; Direct and the kind filter are the escape hatches. |
| INFERRED | **Hover selection removed entirely; keyboard focus lights nothing.** → Risk: no quick preview; a toggle could return. |
| INFERRED | **Tree diagram = the File tree's expansion and isolation; Nested keeps its own; both are separate from `openCards` and session only.** → Risk: views drift; mitigated by reveal-on-switch. |
| INFERRED | **Tree isolation ("Show only this") is separate from collapse.** → Risk: may be more than wanted (small). |
| INFERRED | **Recent list stores paths only, accepts only listed paths, shows file name + folder, no auto-reopen.** → Risk: moved files drop out of the list. |
| INFERRED | **Render tree provider role from the name suffix; edges = `renders` (calls/uses by filter); roots = nothing renders them.** → Risk: name rule can be wrong; dense with `calls`. |
| INFERRED | **Cycle = strongly connected component of size > 1 over visible `imports`/`renders` lines.** → Risk: false alarms at package/directory level. |
| INFERRED | **Treemap "Changes" = commits in `history` touching the file.** → Risk: history is truncated; disabled without it. |
| INFERRED | **Sidebar groups Maps / View / Explore / Display with the map info at the foot; recent, Features and Tools inline when expanded and a flyout when collapsed; collapsed state in `localStorage`.** → Risk: grouping may differ from yours (OQ 2). |
| INFERRED | **Insights use all edge kinds, group the other end by its folder/package, and say when partial; the brief has no file contents unless ticked and fences codemap strings as data.** → Risk: mechanical sentences; Claude may ask for code. |

# Pitfalls

- **One highlight system.** Every view goes through `useInteraction` → `resolveLines` → `computeHighlight` → `pathSides`; ancestors of lit items stay lit (also library groups: `litLibraryGroups`); never fork it. Click cost: adjacency is built once per `lines`.
- **Untrusted input:** guard every optional field (`?? []`, `?? 1`); skip bad nodes/edges; dangling `parent`, cyclic ancestry (visited guard), edge ends in unloaded shards or missing from the map must not crash; render names, paths, notes as text only; unknown `kind` gets a generic icon.
- **Nearest-visible everywhere**, never `undefined` lookups; libraries have no place in the node tree (`treeEdges`); self and ancestor edges do not count; same-card lines are not drawn in Component view; library lines are drawn library → code but decided by data direction.
- **Stale async:** shard reads (`epoch`, `inFlight`), ELK layouts (stale guard), reveal tokens consumed once and cleared on map change; a stale reveal must not scroll a freshly mounted view.
- **Large maps:** 2,000-item notice; windowed tree; Nested holds every box in the DOM (iterative build, capped shade); memoise items; no per-item closures that defeat `React.memo`.
- **Tree:** relation rows are fixed-height items so index × `ROW_HEIGHT` (32) is the position and sit under the pinned row only; scroll from the index; isolation must be left (visibly) when a reveal targets a node outside it.
- **Nested:** opaque label tags, nesting conveyed by borders not only shade, accent only for the pinned box, long names truncate with a title.
- **Dependencies:** an arc diagram of hundreds of items overlaps (arcs are normal at rest, dimmed only while something is lit; height is capped at 320 px; unloaded shards have no items and no "N not loaded" note yet); the `directory` level only lists directories that have files of their own, so a directory that only holds sub-directories is not an item; a map whose files have only `calls` edges (frostwire) shows no arcs until `calls` is turned on in Kinds; fit never zooms above 100%, so a wide axis opens small: zoom in or pick a coarser level; the cycle colour is a CSS variable (`--cycle`) in both themes.
- **Render tree:** cycle- and self-render-safe builder (visited sets, a root for a cycle nothing enters), shared nodes once; the loader already drops duplicate edges (same from, to, kind), so merging is only a safeguard; a lens or commit lights only code nodes that are in the chart, so it can dim everything; a very `calls`-heavy chart is wide (diagramma with `calls`: 171 roots, 263 nodes at first), use Collapse all and the kind filter. **Dependencies:** iterative Tarjan, memoised, arcs dimmed at rest. **Treemap:** no division by zero, folder `loc` computed once, drill into an unloaded shard via the store. **Layers:** exhaustive `layerOf`.
- **Recent maps:** never set `OpenedFolder` from an unlisted path; tolerate a corrupt list; recording errors never fail an open; labels split on `/` and `\`.
- **Theme:** the theme is an attribute on `<html>` (`data-theme`), set before the first render to avoid a flash; "system" tracks `prefers-color-scheme` changes live until a theme is picked; every colour must come from the CSS variables (no hard-coded light/dark values in components); storage may throw.
- **Sidebar:** names and focus tooltips on icon-only controls; flyouts close on Esc and outside click, not when the bar expands; Search results must not be clipped by the bar; `/` and ⌘K while collapsed expand first, then focus; no old control may lose its place; the sidebar must not swallow Esc unless a flyout is open; the main area keeps `min-width: 0`; storage may throw.
- **Insights/brief:** never throw on unknown ids; partial counts are labelled partial; cap sizes; clipboard may be unavailable (select the text and say so); no network; never the repo path.
- **Overview/Esc:** the dialog must stop Esc from reaching the views (it would clear the pin); close nothing else when the map changes.
- **Legend drift:** colours only from the palette functions (`languageColour`, `APPROACH_COLOURS`, `ROLE_COLOURS`); the legend describes the current view; contrast ≥ 3:1 stripes/bars, ≥ 4.5:1 text, both themes.
- **Source preview/open in editor:** path traversal, missing repo path, file changed since the scan: confined to the saved repo folder, clear fallback, never throw.
- **TypeScript/React:** `strict`, no `any`, exhaustive unions, `meta` narrowed at use; `model/`, `highlight/` and the pure view folders import no React/Tauri; local state only, no effects for derived data, one store.
- **Tauri/WebView:** commands return `Result`; async commands for dialogs (blocking dialogs deadlock on the macOS main thread); scroll views use plain `overflow: auto`.

# Do NOT

- Do not make ternaries on ternaries; use `if` or a small function.
- Do not install dependencies.
- Do not change the codemap format, loader pruning or the generator.
- Do not duplicate highlight, resolve, shard-loading, palette or layout code in the views.
- Do not alter Component view output while refactoring.
- Do not write to the codemap folder or the analysed repo.
- Do not mark a milestone done while a test fails or a security issue is open.

# Open Questions

1. **To confirm after your test (built on proposed defaults, you may change them):** sidebar grouping Maps / View / Explore / Display; recent list open inline by default and Features/Tools closed; relationship lines visible at rest (v1 OQ 2); percentage by `loc` (v1 OQ 14); stripe + header tint colour scope (v1 OQ 15); Overview as a modal dialog (v1 OQ 16); disabled Overview without `notes` (v1 OQ 17); Color code hidden at start (v1 OQ 22); "All features" keeps the opened cards (v1 OQ 23).
