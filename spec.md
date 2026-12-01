# Codemap Viewer — Spec 4: view modes (Component, File tree, Render tree, Dependencies, Treemap, Layers) and Insights

Builds on the shipped v1 viewer: [docs/spec-viewer-v1.md](docs/spec-viewer-v1.md) (the former `spec.md`, M0–M11; it stays the reference for everything not changed here). Format: `codemap/1`, unchanged.

# Feature

## The goal

Add a row of view buttons at the top so the same codemap can be read in different layouts, keeping today's canvas as **Component view** and adding, one at a time: **File tree**, **Render tree** (a flow chart like `docs/Refs/treeViewSample.png`), **Dependencies** (arc diagram with hubs and cycles), **Treemap** (size/churn hotspots) and **Layers**. The aim is to understand a codebase intuitively from several angles, with the same click-to-highlight path in each.

## Scope

- **View buttons** in the top toolbar, one button per view (`aria-pressed`, from a `VIEWS` registry). Component view is the default and unchanged. Views ship progressively (milestones M12–M19); a button appears only when its view is built.
- **Shared by every view:** `selection` (the clicked item), `mode` (Path/Direct), `kindFilter`, `lens`, `activeCommit`, search, Details/Commit/Lens panels, Overview, Color code, `includeLibraries`. Switching view keeps the pin and reveals it in the new view when it can.
- **Click-to-highlight (M11.5, all views):** the before/after path is lit only when you **click** an item (a simple click pins it; clicking it again, empty space or Esc clears). Hover no longer lights anything: it only gives the plain `:hover` feedback of the control. Keyboard focus does not light the path either; Enter/Space pins. The Details panel, relation rows and status pill follow the pinned item as today. Applies to Component view too.
- **Recent maps (M13.5):** the app remembers the codemap files you opened (last 10, newest first, per machine). A **Recent** menu in the toolbar (next to **Open codemap…**) and the empty start screen list them; one click opens the map again without the file dialog. Each entry shows the file name and its folder; files that no longer exist are not listed; **Clear recent** empties the list. Opening a recent map behaves exactly like picking it (same loader, same folder confinement for shards).
- **Insights (M20, all views, no AI):** the Details panel of the pinned item gets two new sections below the connection lists.
  - **Insights** (facts computed from the codemap, as templated sentences): composition (counts by kind, files, `loc`, language shares), who uses it and what it uses grouped by the folder/package of the other end (edges and files, libraries by name), direction between sibling folders ("`controllers` → `data`, never the reverse" / "two-way with `x`"), role signals (`entry`, `hub` tag, nothing depends on it, rank of fan-in among its siblings), and history (commits touching it, last 3 subjects, most changed files).
  - **Ask Claude:** a read-only text box with a ready-to-paste brief (what the item is, its children, its connections, its history, then the questions: why is this organised this way, what does each element do, how do they connect) and a **Copy** button. An **Include source preview** checkbox (off by default; shown only for a file or symbol when a repo folder is set) adds the first 60 lines of the file, fenced as data, via the existing confined `read_source_lines`. Nothing is sent anywhere by the viewer; the user pastes it.
- **File tree** (M13–M15): virtualised `role="tree"` of project → package → directory → file → symbol.
  - Row: chevron, kind icon, name, language dot, badges (`entry`, `hub`, `lazy`, `exported`), note marker, `loc`, `↓N ↑M` in/out counts (rolled up for collapsed folders), `loc` size bar relative to the largest sibling (none for folders).
  - **Every level collapses and expands on its own**; a folder row also has **Show only this** (isolates that subtree: only it and its descendants are listed, with a breadcrumb `project › packages › dir ✕` to leave). Isolation survives switching views and is cleared by the breadcrumb ✕ or Esc.
  - The **pinned** row gets relation rows under it: "Imported / used by" and "Imports / uses" (other end's name, kind, edge kind, path; 8 per group, "+N more"; click = reveal and pin; ↗ editor at the edge's `at`).
  - A click (pin) lights the whole path with the existing before (orange) / after (blue) tints, left bar and `aria-label` suffix; ancestors of lit rows stay lit.
  - Libraries (Include Libraries): a `Libraries` group per category at the top, pin only.
- **Render tree** (M16): top-down flow chart of what renders what, like the sample.
  - Nodes: `component`/`hook`/`store`/`function` nodes connected by `renders` (and `calls`, `uses` as selectable kinds via the kind filter); roots = nodes nothing renders (entries first, as `loadPath` does). Layout: ELK `layered`, direction DOWN, reusing the worker.
  - Node colour by **kind** and, where the data allows, **role**: `renderRole(node)` (pure) returns `entry` (tag `entry` / project entrypoint), `provider` (component whose name ends in `Provider` or `Context`: a name rule, the only guessed one), `hook`, `store`, `library` (`external`), else `component`. Role colours are listed in Color code with a note that `provider` comes from the name. Edge label from `meta.lazy` (`lazy`) and `meta.conditional` (`if`), like the sample's "if mobile". Same node used in many places is drawn **once** with several incoming edges.
  - A node with children has `+`/`−`; start = roots + 2 levels; **Expand all / Collapse all**. Click a node = pin (Details shows source); double-click or `Show load path` as today.
- **Dependencies** (M17): arc diagram. Items on one horizontal axis in tree order at a chosen level (package / directory / **file, default**; selector), an arc per merged line (thickness = count). Like the other views it can **show or hide dependencies**: the **Kinds** filter (imports, renders, calls…), a one-click **Imports** toggle in the view's bar (it flips `imports` in the same `kindFilter`, so the two never disagree) and **Include Libraries**, which adds the external libraries on the axis (arcs run library → code, as on the canvas) and is off by default. Node size = fan-in, so hubs stand out; **cycles** (strongly connected components of size > 1) use the single accent colour; a click on an item tints the path before/after.
- **Treemap** (M18): squarified rectangles, area = `loc`, nested by directory; colour by **Language** or **Changes** (number of commits touching the file, from `history`); click a folder to drill in (breadcrumb to go up); hover shows name, `loc`, commits, in/out; pin lights the path (cells, with ancestors).
- **Layers** (M19): horizontal bands, from top to bottom: UI (`component`, `route`), Logic (`hook`, `function`, `class`, `store`, `type`), Server (`endpoint`, `command`), Libraries (`external`). Inside a band, files grouped by package; arrows between bands aggregated with counts; a dependency that points **against** the flow (lower layer using a higher one) is drawn with the accent.
- Lenses (feature, tool, load path) and commit view dim/light the items in every view that shows nodes (tree, render tree, treemap, dependencies, layers) and expand/reveal ancestors where the view has collapsing.
- Search results, commit files and Overview "Show on map" reveal and pin in the current view.
- Per-view state lives in the store as its own fields (e.g. `treeExpanded`, `treeIsolated`, `renderExpanded`, `depLevel`, `treemapRoot`, `treemapColour`); session only.

## Explicit non-goals

- Changing the codemap, the generator or the loader pruning (no new data; keep the no-unused-data rule). Layers use only `kind`.
- Changing Component view behaviour or look. Only its derivation code moves into a shared hook.
- New dependencies: windowing, squarified treemap, arc layout, SCC (Tarjan) are hand-rolled; ELK is already a dependency.
- Drawing links in the file tree (tints + relation rows are enough).
- Dependency matrix, Before/After delta, git graph (diagram-design types not chosen).
- AI of any kind inside the viewer, network calls, API keys, or sending anything automatically (M20 only builds text the user copies). No generator change; `note`/`doc` stay as the codemap has them.
- Persisting view choice, expansion or isolation between launches.
- Editing anything, or writing to the repo/codemap.
- Auto-test files beyond the TDD tests named in `progress.md` (user rule: only for spec implementations).

# Implementation

## Files and modules

| File | Change |
|---|---|
| `src/highlight/selection.ts`, `src/store/viewerStore.ts`, `src/App.tsx`, `src/canvas/{Canvas,Card,Row,interaction}.ts(x)` (M11.5) | Click-to-highlight: `Selection` = `{ pinned: Sel \| null }`; `selectedOf` returns `pinned`; delete `setHovered`, `Interaction.onHover` and the pointer enter/leave and focus/blur handlers on `Row` and `Card`; keep click = pin / second click = unpin / empty click and Esc = clear. Hover feedback becomes CSS `:hover`; focus ring stays (`:focus-visible`). Status pill idle text "Click to explore". Update `traverse.test.ts` (`selectedOf` test) first. |
| `src-tauri/src/recent_maps.rs` (new), `src-tauri/src/lib.rs`, `src/tauri/commands.ts`, `src/model/recent.ts` (new, pure), `src/panels/RecentMaps.tsx` (new), `src/App.tsx` (M13.5) | Rust: `recent_maps.json` in the app data dir (list of absolute paths; load tolerates a missing/corrupt file; `push` = move to front, dedupe, cap 10). Commands: `get_recent_maps` (only existing files), `open_recent_map(path)` (accepted **only** if the path is in the saved list and is a file; then sets `OpenedFolder` exactly as `open_codemap_file` does and moves it to the front), `clear_recent_maps`; `open_codemap_file` also records the picked file. TS: wrappers; `recentLabel(path)` → `{ name, folder }` (pure, handles `/` and `\\`); `RecentMaps` menu + start-screen list; the list is reloaded after every open. |
| `src/insights/insights.ts`, `src/insights/brief.ts` (new, pure), `src/panels/Insights.tsx` (new), `src/panels/Details.tsx` (M20) | `insightsFor(id, map)` → `Insights` (types below) from `map.nodes`, `map.edges`, `map.indexes`, `manifest.history`; `insightLines(insights)` → the sentences; `claudeBrief(id, map, insights)` → the paste text. `Insights.tsx` renders the **Insights** and **Ask Claude** sections (text box + Copy via `navigator.clipboard`, with a select-all fallback) and is placed in `Details.tsx` after the connection lists. Reuses `commitsTouching`, `libraryCategories`, `languageOfPath`, `selectedIds`. |
| `src/model/views.ts` (new, pure) | `ViewMode`, `VIEWS: readonly { id: ViewMode; label: string }[]`. Adding a view = one entry + one component. |
| `src/canvas/useInteraction.ts` (new) | Extracted from `Canvas.tsx` (lines 70–140): from `(map, visibleIds, collapsed, kinds, selection, mode, commit, lens)` returns `{ lines, degrees, highlight, sides, commitView, lensView, interaction }`. Every view passes its own `visibleIds`. Component view output must not change. |
| `src/canvas/Row.tsx` | Extract `rowClasses(side, dimmed, selected)` (tint/bar rules) for reuse by tree rows and nodes in other views. |
| `src/store/viewerStore.ts` | `view: ViewMode` + per-view fields above and their actions (`setView`, `toggleTreeNode`, `isolateTree(id \| null)`, `collapseTree`, `expandTreeLevel`, `toggleRenderNode`, `setDepLevel`, `setTreemapRoot`, `setTreemapColour`). `revealAndPin`, `showCommit`, `showLens`, `showPart`, `scrollToNode` reveal in the **current** view. Reset with the map (`epoch` guard). Shard loading reuses `loadShardOnce`/`afterShards`. |
| `src/App.tsx` | View buttons (top, before Overview); renders the active view component; shared `ViewControls` (Path/Direct, Kinds) for non-canvas views. Fit/zoom/minimap stay canvas-based (Canvas, Render tree, Dependencies, Layers use `useViewport`; File tree and Treemap scroll/click). |
| `src/tree/treeRows.ts`, `relations.ts` (new, pure) | `buildTreeRows(map, expanded, { isolated, includeLibraries, relationsFor })`, `initialTreeExpanded`, `revealInTree`, `sizeRatio`, `breadcrumb(map, id)`, `relationRows(...)`. |
| `src/tree/TreeView.tsx`, `TreeRowView.tsx`, `RelationRows.tsx`, `tree.css` (new) | File tree UI: windowed (fixed 28 px rows, overscan 10), roving tabindex. |
| `src/render/renderGraph.ts` (new, pure) | `buildRenderGraph(map, expanded, kinds) → { nodes, edges }`: roots, children by `renders`/`calls`/`uses` per filter, shared nodes once, `lazy`/`conditional` labels, cycle-safe. |
| `src/render/RenderTree.tsx`, `render.css` (new) | SVG flow chart; ELK direction DOWN via a `direction` parameter added to `layout/layout.ts` (default RIGHT, Component view unchanged). |
| `src/graph/arcs.ts`, `scc.ts` (new, pure) | `arcItems(map, level)`, `arcLayout(items, lines)`, `stronglyConnected(lines)` (Tarjan, iterative). |
| `src/graph/Dependencies.tsx` (new) | Arc diagram SVG. |
| `src/treemap/squarify.ts`, `treemapData.ts` (new, pure) | `squarify(values, rect)`, `buildTreemap(map, root, colourBy)`, `commitCounts(history)`. |
| `src/treemap/Treemap.tsx` (new) | Treemap SVG/DOM with drill-down. |
| `src/layers/layers.ts`, `Layers.tsx` (new) | `layerOf(node)` (pure, by `kind`), `layerEdges(lines, map)` with `against` flag; bands UI. |
| `src/canvas/legend.ts`, `panels/ColourCode.tsx` | Add entries for the active view (dot = language, bar = size, render-tree kind colours, treemap colour mode, layer accent). |
| `README.md`, `progress.md`, `docs/spec-viewer-v1.md` | Feature list, milestones, a "Views" pointer. |

## Types

```ts
// model/views.ts
export type ViewMode = "component" | "tree" | "render" | "deps" | "treemap" | "layers";

// tree/treeRows.ts
export type TreeRowKind = NodeKind | "libraries" | "library-group";
export interface TreeRow {
  id: string;                  // node id, `libraries`, or `tools:<category>`
  kind: TreeRowKind;
  name: string;
  depth: number;
  canExpand: boolean;
  expanded: boolean;
  badges: string[];            // export badgesFor from canvas/cards.ts
  hasNote: boolean;
  loc?: number;
  detail?: string;             // library version
  sizeRatio?: number;          // 0..1 against the largest sibling with loc
  languageColour?: string;     // languageOfPath + languageColour
}

// tree/relations.ts
export interface RelationRow { id: NodeId; name: string; kind: NodeKind; edgeKind: EdgeKind; count: number; at?: { path: string; line: number }; confidence: Confidence }

// render/renderGraph.ts
export interface RenderNode { id: NodeId; name: string; kind: NodeKind; canExpand: boolean; expanded: boolean }
export interface RenderEdge { from: NodeId; to: NodeId; kind: EdgeKind; label?: "lazy" | "if" }

// render/renderGraph.ts
export type RenderRole = "entry" | "provider" | "component" | "hook" | "store" | "library";  // renderRole(node): pure, one small table

// insights/insights.ts
export interface GroupCount { id: NodeId; name: string; kind: NodeKind; edges: number; files: number }   // the folder/package of the other end
export interface Insights {
  id: NodeId; name: string; kind: NodeKind; path?: string;
  composition: { files: number; byKind: [NodeKind, number][]; loc: number; languages: { name: string; percent: number }[]; hiddenSymbols: number };
  usedBy: GroupCount[];            // who depends on it, outside the subtree, top 8
  uses: GroupCount[];              // what it depends on (folders), top 8
  libraries: { name: string; edges: number }[];
  twoWay: string[];                // names of sibling groups it uses and that use it back
  oneWay: { from: string; to: string }[];   // sibling folders: from → to, never back
  signals: { entry: boolean; hubTag: boolean; nothingUsesIt: boolean; fanInRank?: { rank: number; of: number } };
  history: { commits: number; recent: string[]; topFiles: { name: string; commits: number }[] };
  partial: boolean;                // some shards are not loaded: counts may be incomplete
}

// graph/arcs.ts
export type DepLevel = "package" | "directory" | "file";
export interface ArcItem { id: NodeId; name: string; fanIn: number; fanOut: number; inCycle: boolean }

// treemap/treemapData.ts
export type TreemapColour = "language" | "changes";
export interface TreemapCell { id: NodeId; name: string; loc: number; commits: number; x: number; y: number; w: number; h: number; isFolder: boolean; colour: string }

// layers/layers.ts
export type LayerId = "ui" | "logic" | "server" | "libraries";
export interface LayerEdge { from: LayerId; to: LayerId; count: number; against: boolean }
```

## Data flow (same for every view)

1. **Store** holds `view` + that view's own state; map, selection, lens, commit, filters are the existing fields. Everything visual is derived.
2. **Derive** per view: its pure builder gives the visible items → `visibleIds` → `useInteraction` runs `resolveLines(linkEdges(map), map.indexes, visibleIds, kinds)` (nearest visible ancestor, merged counts, rollup stand-ins for unloaded shards) → `computeHighlight` → `pathSides`.
3. **Render** reads `Interaction` only; views never compute highlight.
4. **Unloaded shards**: expanding or drilling into a `package`/`directory` for which `needsShard` is true loads it through the store first (tree, treemap drill-down, render tree children). Layers and Dependencies show loaded nodes plus rollup stand-ins and say so ("N not loaded").
5. **Switching view** keeps selection, lens, commit, `focusedCard`, `openCards`; it reveals the pinned node in the target view when possible.

## Component structure

```
App
 ├─ toolbar: [Component][File tree][Render tree][Dependencies][Treemap][Layers] · Overview · Include Libraries · Search · …
 ├─ active view (one of: Canvas · TreeView · RenderTree · Dependencies · Treemap · Layers)
 │     each: own bar (Collapse/Expand, Path/Direct, Kinds, view-specific selector)
 └─ sidePanel (Details / CommitPanel / LensPanel): unchanged, shared
```

## Keyboard and accessibility

- File tree: `role="tree"`/`treeitem`, `aria-level`, `aria-expanded`, `aria-selected`=pinned; ↑/↓ move focus (focus does not light the path), →/← expand/collapse or move into/out, Home/End, Enter/Space pin, Esc follows the existing order (commit → lens → isolation/focus → pin).
- Other views: items are focusable buttons with `aria-label` "name, kind, N outgoing, M incoming" + "before/after the selection"; treemap cells and arc nodes likewise. Colour is never the only cue (labels, patterns for the cycle accent, text in tooltips). Honour `prefers-reduced-motion` and `prefers-reduced-transparency`. View buttons are `aria-pressed`.

## Ideas taken from diagram-design (OBSERVED in its README)

| Idea | Applied as |
|---|---|
| One accent for the 1–2 focal elements; "the highest-quality move is deletion" | Accent only for cycles (Dependencies) and against-the-flow edges (Layers); defaults collapsed; kind filter limits what draws. |
| Tree / nested for hierarchy | File tree, Treemap nesting. |
| Dependency graph with fan-in, ranks, cycles; arc variant | Dependencies view. |
| Heatmap / treemap for hotspots and churn | Treemap with Language / Changes colouring. |
| Layer stack | Layers view. |
| Flowchart | Render tree. |
| Architecture-delta, git graph, matrix | Not built. |

# Assumptions & Decisions

| Tag | Item |
|---|---|
| EXPLICIT | Keep the current view as "Component view"; add a "File tree view" showing the repo as a file tree with the components inside and what imports/calls them; aim: understand a codebase intuitively. |
| EXPLICIT | Look at diagram-design for ideas. "Different ways to organize the views" (plural). |
| EXPLICIT | **Answer to OQ 1:** the render tree like a flow chart (as the sample) **and** a proper file tree; **each view is switched by a button at the top.** |
| EXPLICIT | **Answer to OQ 2:** order is indifferent; implement all the candidate views progressively. |
| EXPLICIT | **Answer to OQ 3:** tints + relation rows are enough in the tree; no arcs there. |
| EXPLICIT | **Answer to OQ 4:** the tree must be collapsible on each level so specific parts can be seen in isolation. |
| EXPLICIT | **Answer to OQ 1 (round 2):** Layers by node `kind`. **OQ 2:** render tree coloured by kind and, if possible, role. **OQ 3:** Dependencies default level `file`, with the same idea of viewing dependencies or not. **OQ 4:** tree default as proposed (project + packages open). |
| EXPLICIT | **M13.5: quickly open previously opened files/maps, like other apps** (user). |
| OBSERVED | `open_codemap_file` shows a native picker, stores the file's folder in `OpenedFolder` (reads are confined there) and returns the file name; the frontend then loads it with `loadCodemap`. Per-machine settings already live as JSON in the app data dir (`repo-paths.json`, tolerant of a missing/corrupt file). |
| INFERRED | **The list stores file paths only and the Rust side accepts a path for `open_recent_map` only if it is in that list.** → Evidence: `OpenedFolder` is the read-confinement root, so it must never be set from an arbitrary string sent by the page. → Risk: a map moved or renamed disappears from the list (the user picks it again). |
| INFERRED | **Last 10, newest first, deduped, missing files hidden; no auto-reopen of the last map at launch.** → Evidence: "similar to other apps" (a recent list); launch behaviour was not requested. → Risk: user may want the cap or auto-open changed. |
| INFERRED | **Entries show file name + folder, not the project name.** → Evidence: the project name is inside the file; reading every recent file at menu time is wasteful and slow. → Risk: several `codemap.json` files look alike; the folder disambiguates. |
| EXPLICIT | **M20: add insights (what each element is and how it connects) with no AI, and a section below with a text to paste into Claude to get an explanation; no generator-written explanations** (user). |
| OBSERVED | The codemap has no "why": only structure (`kind`, `parent`, edges, `metrics`), optional `note`/`doc` (Details already shows them first), `tags` (`entry`, `hub`), `history`, `notes.parts`. Reasoning about intent needs a model, so M20 prepares text for one instead of guessing. |
| INFERRED | **Insights are templated sentences from pure functions; "why" is left to the pasted brief.** → Evidence: only data-backed statements are reliable; the user asked for no AI. → Risk: sentences feel mechanical; mitigated by showing numbers and the same facts in the brief. |
| INFERRED | **Insights use all real edge kinds, not the view's kind filter,** and group the other end by its nearest `directory`/`package` ancestor. → Evidence: understanding should not change with a display filter; "controllers → data" reads at folder level. → Risk: `calls`/`uses` edges can outnumber imports; counts show the kinds (`imports 12, calls 4`). |
| INFERRED | **By default the brief contains names, paths, notes, counts and commit subjects and no file contents, capped (about 6,000 characters, source excluded from the cap).** → Evidence: it is pasted into another tool. → Risk: Claude may ask for code; the brief says what is inference and invites questions. |
| EXPLICIT | **Optional source preview in the brief is OK** (user): checkbox, off by default, first 60 lines of the file, only with a repo folder set. Never the repo path. |
| INFERRED | **Notes, docs and commit subjects inside the brief are fenced as data** and the brief says so. → Evidence: those strings come from the codemap/repo and could contain instructions. → Risk: low. |
| EXPLICIT | **Highlighting the sequence of files on hover is hard to follow: highlight on a simple click instead of hover** (user). |
| OBSERVED | Hover lights the path today: `selectedOf = hovered ?? pinned`; `onHover` is wired on `Row.tsx` and `Card.tsx` (pointer enter/leave and focus/blur), `setHovered` in the store and `App.tsx`; `traverse.test.ts` has a `selectedOf` test that expects the hovered item to win. A click already pins (row click; header click focuses and pins). |
| INFERRED | **Remove the hover selection entirely** (`Selection` = `{ pinned }`, no `setHovered`/`onHover`), instead of keeping it behind a switch. → Evidence: the request replaces hover with click; hover also caused re-renders of every card on each pointer move. → Risk: users lose the quick preview; a "highlight on hover" toggle could return later if missed. |
| INFERRED | **Keyboard focus no longer lights the path; Enter/Space pins.** → Evidence: focus was treated as hover; keeping it would still change the highlight while tabbing. → Risk: screen-reader users get the counts only from the `aria-label` until they press Enter. |
| INFERRED | **Render-tree `provider` role comes from the name suffix `Provider`/`Context`.** → Evidence: "role, if possible"; the codemap has no role field, only kind, tags (`entry`, `hub`), `exported`, `meta.lazy`. → Risk: false positives/negatives; limited to one small table in `renderRole`, shown in the legend as "by name". |
| EXPLICIT | **"View or not dependencies" in the Dependencies view = remove imports from the view or see them** (user, confirmed): Kinds filter + Include Libraries, plus an Imports shortcut toggle (the shortcut is INFERRED convenience; risk: none, it writes the same `kindFilter`). |
| EXPLICIT | **Answer to OQ 5:** folders get no size bar (as proposed). |
| OBSERVED | `docs/ARCHITECTURE.md` does not exist (nor under `Docs/`). Architecture taken from `docs/spec-viewer-v1.md`, `progress.md` and `src/`. |
| OBSERVED | The model has the tree (`parent`, `childrenByParent`, `ancestors`), kinds and edges. `resolveLines`, `computeHighlight`, `pathSides`, `libraryCategories`, `languageOfPath`, `loadPath`, `commitsTouching` are pure and reusable. `meta.lazy` and `meta.conditional` are kept on nodes and edges. `history.commits[].files` gives per-file commit counts. **No loader or generator change is needed.** |
| OBSERVED | Line/highlight/commit/lens derivation is inline in `Canvas.tsx` and tied to `cards`; reuse needs the `useInteraction` extraction. |
| INFERRED | **Layers by `kind` only** (UI / Logic / Server / Libraries) (user confirmed). → Evidence: no layer data in the codemap. → Risk: a repo organised by feature gets a misleading stack; against-the-flow edges may be normal. |
| INFERRED | **Dependencies arcs at a chosen level, default `file`** (user). → Evidence: answer 3. → Risk: unreadable on big repos; the level selector (package/directory/file) and the kind filter are the escape hatches. |
| INFERRED | **Cycle = strongly connected component of size > 1** over the visible lines (already in the Dependencies bullet): at package/directory level cycles may be false alarms. |
| OBSERVED | The sample is a top-down render diagram colour-coded by role (providers blue, style component green, hook/component orange, same component brown, library purple) with `if mobile` line labels. The codemap has no "provider"/"style component" role. |
| INFERRED | **Render tree edges = `renders` by default; `calls`/`uses` through the kind filter.** → Evidence: the sample is composition; the filter already exists. → Risk: with `calls` on, the chart gets dense. |
| INFERRED | **Render tree roots = nodes with no incoming `renders`; shared nodes drawn once; start expanded 2 levels.** → Evidence: `loadPath` already finds entries this way; the sample draws shared providers once. → Risk: huge fan-out nodes; Collapse all and the 2,000-node notice. |
| INFERRED | **Cycle = strongly connected component of size > 1 over the visible `imports`/`renders` lines.** → Evidence: standard definition; spec "cycles" in diagram-design's dependency type. → Risk: cycles at directory level can be false alarms (A/x imports B, B/y imports A). |
| INFERRED | **Treemap "Changes" = number of commits in `history` touching the file.** → Evidence: `history` is loaded and `commitsTouching` exists. → Risk: `history` is truncated (`truncated`, news-hub has 4 commits), so the mode may be empty; it is disabled with a hint when there is no history. |
| INFERRED | **Tree isolation ("Show only this") is a separate action from collapse; breadcrumb leaves it.** → Evidence: "collapsible on each level… to see specific parts in isolation": collapse alone still shows siblings. → Risk: the user may have meant only collapse (then the action is extra, small). |
| INFERRED | **Hand-rolled windowing, squarify, SCC and arc layout; ELK for the render tree.** → Evidence: no-new-dependencies rule; ELK already present. → Risk: more code to maintain; all are pure and unit-tested. |
| INFERRED | **Tree expansion, render expansion, isolation and treemap root are separate from `openCards`.** → Evidence: different meaning per view. → Risk: views drift; mitigated by reveal-on-switch. |
| INFERRED | **Per-view state is session-only.** → Evidence: Color code already works this way. → Risk: low. |

# Pitfalls

- **Do not fork the highlight logic.** Every view calls `resolveLines` → `computeHighlight` → `pathSides` through `useInteraction`. M10 rules apply: ancestors of lit items stay lit, no depth cap, hubs light a lot (keep `Direct`), library lines are library → code.
- **`useInteraction` extraction must be behaviour-neutral.** Move, don't rewrite; keep memo dependencies. Prove it with a before/after check on news-hub (same line count, same lit rows for `App`) and the existing tests.
- **Nearest-visible everywhere:** ends inside collapsed folders, drilled-out treemap cells, other arc levels or unloaded shards resolve to the visible ancestor or a rollup stand-in; never look up an id not in `map.nodes`; dangling `parent` and cyclic ancestry are guarded in `indexes.ts`, do not re-walk `parent`.
- **Self and ancestor edges** (file → its folder's index) must not count in a row's in/out numbers; `resolveLines` already drops lines that collapse into one visible item.
- **Windowed tree:** relation rows are real fixed-height rows so index → pixel = `index × 28`; they sit under the **pinned** row only. Scroll to a row from its index, not `querySelector` (it may not be rendered).
- **Isolation:** if the pinned/revealed node is outside the isolated subtree, reveal must either leave the isolation or say so; decide in code with a visible message, never silently fail. Closing the isolated folder's ancestor is not possible while isolated.
- **Render tree:** cycles (`A renders B renders A`) and self-renders must not loop the builder (visited set); shared nodes drawn once; ELK direction DOWN needs the `direction` parameter without changing Component view's layout; keep ELK's stale-result guard (`useLayout`); cap at `ROW_NOTICE_LIMIT` nodes with a notice and Collapse all.
- **Dependencies:** arcs between hundreds of items overlap; draw dimmed by default, lit on click (pin); thickness = `count` with a max; cycles by Tarjan **iterative** (no recursion limit on big graphs); do not recompute SCC on hover (memo on `lines`).
- **Treemap:** `loc` missing or 0 → tiny/min size cell or grouped into "no size"; never divide by zero; squarify must terminate on empty input; folder `loc` = sum of descendants computed once per map (memo, not per hover); labels hidden when the cell is too small; drill-down into an unloaded shard goes through the store loader.
- **Layers:** a node of a kind not in any layer (`project`, `directory`, `asset`) is excluded or in "Other" (decide in `layerOf`, exhaustive `switch`); `against` is decided from the data direction.
- **Recent maps:** never set `OpenedFolder` from a path the list does not contain (path confinement); the list file is untrusted (corrupt, huge, non-strings): load tolerantly, cap at 10, ignore entries that are not existing files. Opening a recent map while another load is in flight must not mix maps (`showMap` bumps `epoch` as for a picked file). Paths use the OS separator: split on both `/` and `\\` for labels. Writing the list must not fail the open (log/ignore the error).
- **Insights:** pure and cheap enough to compute on pin (O(edges of the subtree)); memoise per `(map, id)`. Unknown id or a node outside the map gives no insights, never throws. Subtree of an unloaded shard: say it is partial (`partial`) in the text and the brief, never present partial counts as complete. A node with no edges or no children still gets a useful sentence ("Nothing depends on it"). Division by zero in language shares (no `loc`/paths) gives no shares.
- **Brief:** cap list lengths and total size, say what was cut ("+N more"); fence codemap-provided strings as data; no clipboard permission or insecure context (`navigator.clipboard` missing or rejected) falls back to selecting the text and a visible message; never put the repo path in it; file contents only when the user ticks Include source preview (60 lines, fenced as data, read failure or a binary/oversize file shows a message and leaves it out); no network call.
- **Stale async:** shard loads via `epoch`/`inFlight`; reveal tokens consumed once and cleared on map change; a reveal that arrives after the view switched must act on the current view only.
- **Large maps:** 2,000-item notice (`ROW_NOTICE_LIMIT`) reused by tree, render tree, layers; memoise item components on `(item, side, dimmed, selected, pinned, degree)`; no per-item closures that defeat `React.memo`.
- **Untrusted input:** names, paths, notes rendered as text only; missing `loc`/`name`/`path` default; unknown `kind` → generic icon (kind→icon map has a fallback).
- **TypeScript/React:** `strict`, no `any`; unions with exhaustive `switch`; `meta` stays `Record<string, unknown>`. `model/`, `highlight/` and the new pure folders (`tree/*.ts` builders, `render/renderGraph.ts`, `graph/*.ts`, `treemap/*.ts`, `layers/layers.ts`) import no React/Tauri. Local state only; no effects for derived data; no second store.
- **Esc order** (commit → lens → isolation/focus → pin) is unchanged; Overview dialog Esc must not reach the views.
- **Legend drift:** colours come from `languageColour`, `APPROACH_COLOURS` and the same palette functions; add a render-tree kind colours table to `palette.ts`, do not hard-code in views; contrast ≥ 3:1 in light and dark.
- **Tauri/WebView:** no new commands; scroll views use plain `overflow: auto`; pan/zoom hooks only on the SVG views.

# Do NOT

- Do not make ternaries on ternaries; use `if` or a small function (e.g. `rowIconFor(kind)`, `layerOf(node)`, `sizeLabel(loc)`).
- Do not install dependencies.
- Do not change the codemap format, loader pruning or the generator.
- Do not duplicate highlight, resolve, shard-loading, palette or layout code in the views.
- Do not alter Component view output while extracting `useInteraction` or adding `direction` to the layout.
- Do not write to the codemap folder or the analysed repo.

# Open Questions

None open. Earlier questions are resolved in Assumptions & Decisions.
