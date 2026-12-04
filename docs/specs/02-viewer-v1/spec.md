# Codemap Viewer — v1 spec

Source: [docs/specs/01-visualiser/spec.md](../01-visualiser/spec.md) (v0.2). Input format: `codemap/1` from the sibling project `/Users/zakzangrando/Local/LocalCode/codemap-generator` ([Spec 2 v1.1](../../../../codemap-generator/specs/spec-2-codemap-schema.md), [schema](../../codemap.schema.json)).

# Feature

> **Archived (2026-12-01).** Superseded by the consolidated [docs/specs/04-viewer-v2/spec.md](../04-viewer-v2/spec.md). Kept as written for its decision history (hover wording in M10 was replaced by click-to-highlight in M11.5).

**Goal:** A Tauri 2 + React + TypeScript desktop app that opens a codemap file and draws it as expandable cards (folders → files → symbols) with relationship lines. Clicking (pinning) an item lights up its incoming/outgoing connections, so a codebase can be understood without reading code.

## Scope

- Open a codemap `.json` file (a single file, or a manifest with its `shards/` folder next to it), validate, build indexes.
- Cards/rows canvas with `+`/`−` expansion, nesting lines, relationship lines (merged to nearest visible ancestor), kind filter.
- ELK layered layout (nesting lines only), animated re-layout.
- Libraries (`external` nodes) as separate cards to the left of the code, behind an **Include Libraries** toggle; relationship lines run from the library into the code that imports it.
- Focus view: clicking a card header (or Enter on it) shows only that card and what comes after it (to its right) and pins the card; clicking empty canvas or pressing Esc restores the full map.
- Card headers are a filled band (rounded top corners) so the title area reads as a header.
- Composition rows: inside a card, a row that a sibling `renders`/`imports` is placed under it, indented.
- Highlighting: click to pin (hover lights nothing, Spec 4 M11.5), Path (whole path, default) / Direct, card-level selection, status pill, keyboard + a11y.
- Extras: features mode, load path, tools panel, search, open in editor, details panel (with source preview).
- Commit search (M8): the search box also matches commit subjects from the codemap's `history`; picking a commit lists the files it changed and lights them up on the map.
- Overview (M7.5): an **Overview** button opens a quick report from the codemap's new top-level `notes` — a GitHub-style language bar with legend, then one card per main part (frontend, backend, API, desktop…) with its languages, frameworks, libraries and platforms. Canvas cards are colour-coded by language (code) and by approach (frameworks vs libraries).
- Path highlight (M10, UI improvements): clicking (pinning) an item lights its whole path, everything **before** it (upstream) in one colour and everything **after** it (downstream) in another, on rows as well as lines.
- Colour-code legend (M10): a **Color code** toolbar button shows/hides a top-right reference of the colours and languages used on the canvas, taken from the Overview data, so the Overview does not have to be opened and closed.
- Launcher (M9.5): `npm run launcher` builds the release app and installs `Codemap Viewer.app` in `~/Applications`, so it opens with a click (Finder, Spotlight, Launchpad, Dock) without a terminal. macOS only for now.
- Lazy shard loading (M11): opening a card in an unloaded shard loads it; rollups draw lines for unloaded shards; a notice appears above 2,000 rows. Per-machine repo location setting.

## Non-goals

- Generating or refreshing the codemap (generator project owns this). Spec 3 OQ8.
- Editing notes, manual edges or feature overrides (hand-edit `codemap.config.json`). Spec 3 OQ3.
- Storing node positions in the codemap. Highlight in exports.
- Canvas/WebGL rendering, Swift port, `.json.gz` loading.
- Auto-test creation in this spec.
- M7.5: computing `notes` in the viewer (the generator owns it), editing notes, AI summaries, per-language byte counts from the repo, a colour picker or user-defined palette.

# Implementation

Greenfield: nothing exists in this repo except `docs/` and `.vscode/`. Layout follows Spec 3 §7.

```
src/
  model/       types.ts, loader.ts, shards.ts, indexes.ts, resolve.ts   (pure TS, no UI imports)
  highlight/   selection.ts, traverse.ts                                (pure TS, no UI imports)
  layout/      elk.worker.ts, layout.ts
  store/       viewerStore.ts
  canvas/      Canvas.tsx, Card.tsx, Row.tsx, Lines.tsx, Arrowheads.tsx, FloatingBar.tsx, Minimap.tsx, viewport.ts, useViewport.ts
  panels/      Search.tsx, LensMenus.tsx, LensPanel.tsx, Details.tsx
  settings/    repoLocation.ts
src-tauri/     commands: open_codemap_file, read_codemap_file, read_source_lines(project_key, relative_path, start, end), open_in_editor(project_key, relative_path, line), get/set repo path
```

## Key types (`model/types.ts`, mirrors `codemap.schema.json`)

```ts
export type NodeId = string;
export type NodeKind = 'project'|'package'|'directory'|'file'|'component'|'hook'|'function'|'class'|'type'|'store'|'route'|'endpoint'|'command'|'external'|'asset';
export type EdgeKind = 'imports'|'renders'|'calls'|'uses'|'reads'|'writes'|'requests'|'routes'|'extends'|'tests'|'spawns'|'configures'|'changes-with';
export type Confidence = 'exact'|'inferred'|'heuristic'|'manual';

export interface CodeNode {
  id: NodeId; kind: NodeKind; name: string; parent: NodeId | null;
  path?: string; range?: { start: number; end: number };
  exported?: boolean; doc?: string; note?: string; tags?: string[];
  metrics?: { loc?: number; fanIn?: number; fanOut?: number; hiddenSymbols?: number };
  meta?: Record<string, unknown>;   // only lazy, conditional, category, version are kept
}
export interface CodeEdge {
  from: NodeId; to: NodeId; kind: EdgeKind; confidence?: Confidence; count?: number;
  at?: { path: string; line: number }; meta?: Record<string, unknown>;   // first location only; meta keys: lazy, conditional
}
export interface Feature { id: string; name: string; description?: string; members: FeatureMember[]; /* … */ }
export interface FeatureMember { node: NodeId; role: 'entry'|'core'|'support'|'shared'; distance?: number; origin?: 'auto'|'user'|'history' }
export interface Commit { hash: string; date: string; subject: string; files: NodeId[] }   // files = node ids of the changed files
export interface History { scanned?: number; truncated?: boolean; commits: Commit[] }   // CodemapDocument.history?: History
export interface Rollup { from: NodeId; to: NodeId; kind: EdgeKind; count: number }
export interface ShardRef { id: string; path: string; root: NodeId; nodes?: number; edges?: number }

export interface LoadedMap {            // merged manifest + loaded shards
  manifest: CodemapDocument;
  nodes: Map<NodeId, CodeNode>;
  edges: CodeEdge[];
  loadedShards: Set<string>;
}
export interface MapIndexes {
  childrenByParent: Map<NodeId, NodeId[]>;
  outgoing: Map<NodeId, CodeEdge[]>;
  incoming: Map<NodeId, CodeEdge[]>;
  ancestors: Map<NodeId, NodeId[]>;      // nearest-visible resolution
}
```

All other schema defs (`Tool`) are typed but optional and ignored by readers when unknown. Readers must ignore unknown fields and apply defaults for omitted ones (`count = 1`, `confidence = 'exact'`, `tags = []`).

## Data flow

1. **Load** — Tauri `open_codemap_file` (async: blocking dialogs deadlock on the macOS main thread; picks a `.json`, remembers its folder, reads are confined there) → read that file → validate shape (hand-written guards in `loader.ts`; reject non-`codemap/1`) → if `shards` present, load shards on demand (`shards.ts`) → `buildIndexes` per loaded shard, merged incrementally.
2. **Store** (`viewerStore.ts`, single store) holds only: `openCards: Set<NodeId>`, `focusedCard: NodeId|null`, `includeLibraries: boolean`, `selection: { pinned: NodeId|null }`, `mode: 'path'|'direct'`, `kindFilter: Set<EdgeKind>`, `lens: {feature|tool|loadPath}|null` (lights its items, dims the rest; replaces the planned `activeFeature`), plus map + `repoPath`. Everything visual is derived.
3. **Derive** (memoised selectors): visible nodes from `openCards` → visible lines (`resolve.ts`: map each edge end to nearest visible ancestor, merge duplicates by (from,to,kind), sum `count`) → highlight result (`highlight/`) → layout input.
4. **Layout** — `layout.ts` posts only open cards + nesting lines to the ELK worker; on expand/collapse all open cards are re-laid out (cost scales with cards, not rows; see progress.md deviation); ~150 ms animation, instant under `prefers-reduced-motion`.
5. **Render** — SVG. Draw order: dimmed lines → highlighted lines → cards. Components read derived state; they never compute highlight.

## Highlight (`highlight/`)

- `selected = pinned` (M11.5: hover and keyboard focus select nothing).
- `computeHighlight(sel: {id, kind: 'row'|'card'}, mode, lines, indexes, collapsed) → { outgoing: Set<EdgeKey>, incoming: Set<EdgeKey>, connected, emphasised, outCount, inCount, connectedInside }`. `lines` are the already resolved visible lines (`resolveLines`: kind filter + nearest-visible applied by the caller); `EdgeKey` = `lineKey()`; `emphasised` = selection ∪ connected (everything else is dimmed).
- Card selection = edges of the card node + all descendants (walk `childrenByParent`).
- Path (default): BFS forward for outgoing (after), backward for incoming (before), visited set, **no depth cap** (M10). Direct: one line away.
- Only edges whose kind is in `kindFilter` participate. Ends resolve via `resolve.ts` first.
- A collapsed row that a highlighted line lands on shows `N linked` (N = underlying edges merged into the line) in its badges, instead of a closed-card header badge, since collapsed items are rows here.
- Lines inside a card selection (both ends in the card) are not highlighted. In Path a line can be both outgoing and incoming when a cycle closes; outgoing (blue) wins.
- A row click pins (second click unpins); a code card header click focuses and pins. Libraries' rows and headers can be hovered and pinned too.
- Rows are focusable buttons (`aria-pressed` = pinned, `aria-label` "name, kind, N outgoing, M incoming"; → expands, ← collapses, Enter/Space pins); the `+`/`−` box is a mouse-only affordance (`aria-hidden`). Status pill is a polite live region at the bottom-left of the canvas. Direct/Chain and the kind filter ("Kinds" pop-up) live in the floating bar.
- Press moving > 4 px is a pan, not a click (the click that ends a pan is swallowed); cards ignore the pointer while panning.

## M10 Whole-path highlight (UI improvements; on click since M11.5)

**Goal:** Pinning (clicking) a row or card header lights every item that leads to it (before) and every item it leads to (after), in two different colours, on the rows and on the lines. It becomes the default hover behaviour.

### What already exists (OBSERVED, M6)

`computeHighlight` already walks both directions (`Chain`: BFS, visited set, `CHAIN_MAX_DEPTH = 6`) and draws lines orange (incoming) / blue (outgoing). What is missing: (1) it is off by default (`Direct` is the default), (2) the walk stops at 6 steps, (3) rows on the path are only un-dimmed, they carry no colour, so the path is hard to follow across cards.

### Behaviour

- **Before** (upstream) = items with a line leading into the selection, transitively: **orange**. **After** (downstream) = items the selection leads to, transitively: **blue**. Same colours as the lines. Colours are Sereia's exact pairs (its Spec §3.5, `Models/CanvasBackground.swift`): light theme blue `#1A5FB4` / orange `#C2410C`, dark theme blue `#5AA9FF` / orange `#FF8A4C` (replacing today's `--out`/`--in` values). Sereia's Solarized and Sepia pairs do not apply (the viewer has light and dark only).
- **The nesting path stays lit** (fix after use test, 2026-11-27): `emphasised` = the selection, everything it is connected to **and every ancestor of those**, up to the first card (project). So hovering a row in a deeply nested card keeps each card on the way back lit (and the nesting lines between them), not only the parent card; the other rows of those cards stay dimmed. This is what lets the whole tree of cards leading to the item be read.
- Rows (and library rows) on the path get a 14 % tint in their colour and a 3 px bar on their left edge; a row on both sides (cycle) gets both. The kind filter, nearest-visible resolution and card selection (node + descendants) are unchanged.
- **Card headers are tinted too**, so the tree or execution order can be read card by card: a header takes the colour of its own node when that node is on the path, else the colour(s) of the path rows it holds (orange, blue, or both stacked). Cards with nothing on the path dim as today. The tint sits above the language tint of M7.5 and below hover/selected tints.
- Colour is not the only cue: the row's `aria-label` ends with "before the selection" / "after the selection" (cards likewise); the status pill keeps Sereia's wording `<name>: N outgoing, M incoming` in the two colours (no rename).
- Mode switch becomes **Path | Direct** (Path = whole path, default; Direct = one line away, as today). Click pins (hover previewed until M11.5).
- **No step limit** (confirmed): the walk stops only when nothing new is reached; it stays cycle-safe; it is O(lines) per click (adjacency built once per `lines`).

### Files

| File | Change |
|---|---|
| `src/highlight/traverse.ts` | `HighlightResult` gains `before: Set<NodeId>` and `after: Set<NodeId>` (ends reached by the incoming / outgoing walk; `connected` stays their union). Replace the per-step scan of all lines with an adjacency map; drop `CHAIN_MAX_DEPTH` (spec §4.2 "capped at depth 6" and the Chain wording change with it) (Path = until the frontier is empty; Direct = depth 1). `HighlightMode` = `"path" \| "direct"`. |
| `src/store/viewerStore.ts`, `src/App.tsx` | default `mode: "path"`; radio labels Path / Direct. |
| `src/canvas/interaction.ts`, `Canvas.tsx` | `Interaction.side: ReadonlyMap<NodeId, "before" \| "after" \| "both">` built from the result (a selected id is not in it). |
| `src/canvas/Row.tsx`, `canvas.css` | classes `row-before` / `row-after` / `row-both` (tint + left bar via `color-mix`), `aria-label` suffix; `dimmed` still wins for rows off the path. |
| `src/canvas/Card.tsx`, `canvas.css` | header overlay `card-path-before` / `card-path-after` (stacked when both); `Interaction.side` also decides a card's side from its node id, else from the union of its rows' sides (add `cardSide(card, side)` next to `isCardDimmed` in `interaction.ts`). |
| `src/canvas/StatusPill.tsx` | no wording change (Sereia's `outgoing`/`incoming`); only colour-codes the counts with the new palette. |
| `src/canvas/canvas.css` | `--out` / `--in` set to Sereia's light and dark pairs (also used by line strokes and arrowheads). |
| `spec.md`, `progress.md`, `README.md` | Highlight section (modes, colours, no cap), M10 entry. |

### Features menu: "All features"

The **Features** menu (M9, `panels/LensMenus.tsx`) gets an **All features** entry at the top, followed by a separator line, then the features as today. Picking it clears the feature lens (`closeLens`), so nothing is dimmed or numbered and the side list closes: the full view again. The entry is marked `aria-current` while no feature is shown, and the feature being shown is marked the same way in the list.

| File | Change |
|---|---|
| `src/panels/LensMenus.tsx` | `FeaturesMenu` takes `activeId: string \| null` and `onAll`; renders `<li>` All features, `<li role="separator">`, then the features. |
| `src/App.tsx` | passes `activeId` (the lens id when `lens.type === "feature"`) and `onAll={closeLens}`. |
| `src/canvas/canvas.css` | `.toolbar-menu li[role="separator"]` 1 px rule; `[aria-current="true"]` bold. |

It clears only the lens; cards that the feature opened stay open (use **Collapse all** in the floating bar to go back to the initial cards). Esc does the same as before. Also clears a tool or load-path lens if one is showing (OQ 23).

### Colour-code legend

A **Color code** button (toolbar, `aria-pressed`, after Overview) shows or hides a small panel at the top right of the canvas. It repeats what the Overview and the cards show, in one place:

- **Languages:** colour dot + name (+ percent) for each language of `notes.languages` (same `languageBar` slices as the Overview, including "Other"). Without `notes`, the languages found in the map's files by extension (`languageOfPath`), no percent.
- **Libraries:** Framework, Library, Tool (and Platform when a part lists one), only those that occur in this map.
- **Cards:** what the cues mean: left stripe = language, coloured border = the whole card is one language, dashed amber = library card.
- **Path:** Before (orange) and After (blue), the M10 hover colours.

| File | Change |
|---|---|
| `src/canvas/legend.ts` (new, pure) | `legendEntries(map)` → `{ languages: {name, colour, percent?}[]; approaches: {label, colour}[] }`, built with `languageBar`, `languageColour`, `APPROACH_COLOURS`, `languageOfPath` so the legend can never drift from the cards. |
| `src/panels/ColourCode.tsx` (new) | The panel: `<aside aria-label="Color code">`, headed lists with dot + text; max height with scroll; no pointer handlers (not part of pan/pinch). |
| `src/App.tsx`, `src/canvas/Canvas.tsx` | `colourCodeOpen` in local `useState` (kept when another map opens; default hidden); `Canvas` takes an optional `overlay` node rendered inside `.canvas-wrap` (top 12 px, right 12 px, above the minimap, below the Overview dialog). |
| `src/canvas/canvas.css` | `.colour-code` (card background, border, 12 px text, `prefers-reduced-transparency` solid). |

### Non-goals

Finding a path between two chosen items, animating flow along lines, a depth setting, saving the mode between sessions, changing the commit/feature/tool views, Solarized/Sepia palettes. Further UI items will be added after use tests (OQ 21).

## Shards, rollups and the row notice (M11)

- **Opening a card in an unloaded shard** (`model/sharding.ts`): a `package`/`directory` row at or below a shard `root` whose shard is not in `loadedShards` can be opened (`needsShard`); the `+` shows even if the manifest lists no children. Opening it reads the shard (`readShard`), merges it into the map as it is *now* (`mergeShard`, pure; an already loaded shard returns the same map) and then opens the card. The toolbar info shows `loading <shard>…` meanwhile; a failure shows the error and opens nothing.
- **Also loads shards:** picking a commit whose files are not in the map, or a feature whose members are not, loads the shards that probably hold them (`shardsForIds`: the shard whose root node `path` is the longest prefix of the id's path; ids nothing matches stay "not in map") and then continues.
- **Stale-request guards** (`viewerStore.ts`): `epoch` is bumped when another map is shown, results of reads started under an older epoch are dropped; one in-flight promise per shard id (`inFlight`) so two clicks read once; concurrent shards merge one after another into the current map (never into a captured old one). The ELK layout keeps its own stale guard.
- **Rollups** (`linkEdges`): lines are resolved from the loaded edges **plus** one stand-in edge (`confidence: inferred`) per manifest rollup whose `from` end is in an unloaded shard (and both ends are in the manifest), so collapsed packages and directories draw correct arrows and counts without the shard. When the shard loads, its real edges replace the stand-ins (rollups of loaded shards are ignored, so nothing is counted twice). Highlighting uses the same lines; the Details lists use real edges only.
- **2,000-row notice:** when the cards on screen hold more than `ROW_NOTICE_LIMIT = 2000` rows, a notice at the top says so and offers **Collapse all**. Nothing is blocked.
- Not done: searching nodes of unloaded shards (their ids and paths are not in the manifest, so there is nothing to search); loading a shard because a tool lens, load path or a Details link points into it.

## Viewport and controls (`canvas/viewport.ts`, `useViewport.ts`, `FloatingBar.tsx`, `Minimap.tsx`)

- The SVG fills the view; all content is in one `<g transform="translate(x y) scale(k)">`. `Transform` is local to `Canvas` (not in the store). Scale 10%–400%.
- Drag pans; wheel/trackpad scroll pans; pinch or Ctrl/⌘+wheel zooms around the cursor. Hand-rolled, no dependency.
- Fit (never above 100%, centred) runs when a map opens and when the focus view or Include Libraries changes; expand/collapse keeps the view. Tab focus on an off-screen row centres it. Search results and commit files centre their row after the layout animation.
- Floating bar (bottom centre): Fit, −, zoom % (click = 100%), +, Collapse all (initial cards, leaves focus view), Expand one level (opens every expandable row on screen), Path/Direct, Kinds pop-up. Search and Include Libraries stay in the toolbar.
- Minimap (bottom right, 180×120): shown only when part of the content is off screen; cards as rectangles, visible area outlined, press/drag moves the view.

## M7.5 Overview and colour coding

**Goal:** An **Overview** button shows the project's languages (GitHub-style bar + legend) and its main parts with their stack, and the canvas cards are colour-coded by language/approach. All data comes from the generator's new top-level `notes`; the viewer computes nothing from the graph.

### Contract (generator Spec 2 v1.3 §7.6, mirrored in `docs/codemap.schema.json`)

```ts
// model/types.ts — optional in the file; absent `notes` = old map
export interface LanguageShare { name: string /* JSON key: language */; loc: number; files: number }
export const PART_ROLES = ["frontend", "backend", "api", "desktop", "library", "other"] as const;
export interface Part {
  id: string; name: string; role: PartRole;   // unknown role → "other"
  packages: NodeId[];                          // `package` nodes of the part
  languages: string[];                         // primary first
  frameworks: string[]; libraries: string[]; platforms: string[];
}
export interface Notes { languages: LanguageShare[]; parts: Part[] }
```

The generator writes **no per-node `lang`** (removed in its Spec 2 v1.2, §14), so the viewer derives a file's language from its path extension (`languageOfPath` in `model/palette.ts`; source languages only) and falls back to the primary language of the part whose `packages` contain the card.

### Files

| File | Change |
|---|---|
| `src/model/types.ts`, `loader.ts` | `Notes`/`Part`/`LanguageShare`; `toNotes` guard: skip languages without a string `language` and parts without a `name`, `loc`/`files` must be finite and ≥ 0 (else 0), arrays default `[]`, unknown `role` → `"other"`, unknown keys dropped. Node `lang` is not read (the generator does not write it). Malformed `notes` → `undefined`, not a load failure; count nothing in `skipped`. |
| `src/model/overview.ts` (new, pure) | `languageBar(notes): { name; percent; colour }[]`: percent = `loc` ÷ Σ`loc` × 100, sorted desc, entries under 0.5 % merged into "Other" (last), Σ = 0 → `[]`. `formatPercent(p)` → one decimal, `<0.1` for tiny values. `partApproaches(notes)` → `Map<libraryName, "framework"\|"library">` from every part's lists. |
| `src/model/palette.ts` (new, pure) | `languageColour(name)`: lookup (case-insensitive) in a fixed table of common languages (GitHub-like hues), else a stable hash of the name → hue with fixed S/L. `APPROACH_COLOURS` for `framework`, `library`, `platform`, `tool` (distinct hues, ≥ 3:1 against `--card` in light and dark). "Other" is neutral grey. |
| `src/panels/Overview.tsx` (new) | `<dialog>` opened with `showModal()`: (1) **Languages**: a bar (`role="img"`, `aria-label` listing every language and percent; segments are flex items sized by `percent`, 2 px gaps, rounded ends, 8 px high) then a two-column legend (colour dot, **name**, muted percent) — see the screenshot. (2) **Parts**: one card per part: role label + name header; four labelled chip rows (Languages, Frameworks, Libraries, Platforms), each chip with its colour dot and text; a "Show on map" button when one of `packages` exists in `map.nodes` (calls `focusCard`, closes the dialog). Empty rows are omitted; no parts → "No parts detected". |
| `src/App.tsx` | **Overview** button in the toolbar (before Include Libraries), `disabled` with a `title` when `map.manifest.notes` is missing. Open state is local `useState`, reset in the effect that runs when `map` changes (no store field). |
| `src/canvas/cards.ts` | `CardModel.accent?: { kind: "language" \| "framework" \| "library" \| "tool"; colour: string }`, set in `buildCards`: code card → the only language of the files below it (extension), else its own file's, else the primary language of the part whose `packages` contain its nearest ancestor-or-self; library card → framework/library from `partApproaches`, `meta.category` of `build`/`testing` → tool; none → undefined (current look). |
| `src/canvas/Card.tsx`, `canvas.css` | 7 px stripe on the card's left edge and a 40 % tint on the header band from `accent.colour` (via `color-mix`, as the hover tints do); must not hide the hover/selected/focus tints or the library amber (library cards: stripe only). When every file in the card (itself and below) has the same language, the card border takes that colour too (`solo`); mixed or unknown keeps the normal border; the focus border wins. `dimmed` still applies to the whole card. Stripe has no text role: card label stays the only text. |
| `docs/codemap.schema.json`, `README.md`, `progress.md` | Mirror `notes`; Overview in the README feature list. |

### Data flow

`loadMap` → `manifest.notes` → (a) `Overview` reads it directly; (b) `buildCards` reads `notes` + node `lang` once per `openCards` change to set `accent`. Colour never changes layout, so no re-layout; `accent` is derived, not stored.

### Test data (done: `myMaps/map-news-hub.notes.json`)

The generator change is in another repo. Until it ships, check with a copy of `map-news-hub.json` that has a hand-written `notes` block (kept outside the repo, e.g. in `myMaps/`), plus the same file without `notes` to check the disabled button.

## Launcher (M9.5)

- `productName` is "Codemap Viewer" (was `codemap-viewer`), so the app shows with that name. The bundle `identifier` is unchanged, so the saved repo paths in the app data folder keep working.
- `npm run launcher` = `tauri build --bundles app` (only the `.app`, no `.dmg`) then `scripts/install-mac.sh`, which replaces `~/Applications/Codemap Viewer.app` with the build from `src-tauri/target/release/bundle/macos/`. Re-run it after code changes to update the launcher.
- Not signed or notarised: the first launch may need right-click → Open (Gatekeeper). Windows/Linux installers are not set up (`tauri build` without `--bundles` still produces them).
- The release app reads the same files and has the same commands as `tauri dev`; no dev server is needed.

## Extras mapping

| Extra | Where | Note |
|---|---|---|
| Features mode | `panels/LensMenus.tsx` (+`LensPanel.tsx`), `model/features.ts`, `highlight/lens.ts` | Order members by role (`entry`<`core`<`support`<`shared`), then `distance`; `origin:'history'` members have no `distance` → sort last within role. Opens cards for member paths, loads needed shards. |
| Load path | `highlight/loadPath.ts`, button in `panels/Details.tsx` (components) | Reverse walk of `renders` edges from a `component` to a root; read `meta.lazy`/`meta.conditional`. |
| Tools panel | `panels/LensMenus.tsx` (Tools menu) | Categories come from `libraryCategories` (a node's `meta.category`, else `manifest.tools`), same as the library cards; highlight = incoming `uses`/`imports` to each tool node. |
| Search | `panels/Search.tsx`, `model/search.ts` | Hand-rolled fuzzy match (no dependency) over `name` and `path`: exact > prefix > substring > path substring > loose subsequence, shorter names first, max 30; the project root is not a result. Nodes of unloaded shards are not in the map, so they are not found until M11. `/` or ⌘K focuses the box; ↑/↓, Enter, Esc; combobox/listbox roles. Picking a code result opens the ancestors' cards, clears focus, pins the row and scrolls it into view (turning on libraries if it is one). |
| Commit search | `panels/Search.tsx`, `model/history.ts` | `searchCommits(history, query)`: case-insensitive, every word of the query must appear in the **subject** (the codemap holds no message body, author or PR number); newest first; capped list. `commitFiles(commit, nodes)` → files present in the map vs missing (deleted, ignored or in an unloaded shard). Results sit in a "Commits" group under the "Code" group. Picking a commit sets `activeCommit` in the store: a side panel lists the changed files (click one to scroll it into view; missing ones greyed out), the cards needed to show the files are opened, and the files' rows and the rows on their path stay at full opacity while everything else dims (same dimming as highlight; status pill: `<hash> <subject>: N files, M not in map`). Esc or picking another commit/item clears it. |
| Open in editor | Tauri `open_in_editor` | `path` at `range.start`, or the edge's `at` line from a connection in the Details lists; tries VS Code's `code -g` (also at the Homebrew/`/usr/local`/app-bundle locations, since the GUI app has no shell PATH), then Xcode `xed -l`. Path is confined to the saved repo folder. Hidden until a repo folder is set. |
| Details panel | `panels/Details.tsx`, `panels/SourcePreview.tsx` | Right-hand panel (380 px, 14 px text, section titles in the blue of the Path colours) for the **pinned** item (hover does not change it): `note` first, then `doc`, path, metrics, badges, outgoing/incoming connections grouped by kind (8 per group, "+N more"; click selects the other end, `↗ line N` opens the editor at the edge location); a "Recent commits" list for a file (reverse lookup in `history`, newest first; click = same as picking that commit); second tab: source preview via `read_source_lines` (the item's range with 3 lines of context, a file without range shows its first 40 lines, max 400 lines, files over 2 MB or non-UTF-8 are refused with a message; shown as on disk now, with the map's `project.commit` noted; if no repo folder is set it offers "Choose repo folder…"). |

## Row/card rendering rules

- Row: kind icon, `name`, badges (`entry` from tags/`project.entrypoints`, `hub`, `lazy` from `meta.lazy`, `exported`), note marker if `note`, `metrics.loc`.
- File card with `metrics.hiddenSymbols > 0` gets a final muted row `+N internal`.
- `external` nodes are **libraries**: one library card per `meta.category` (fallback: manifest `tools`, then `other`), stacked in a column at the **left** edge, hidden until **Include Libraries** is on (off by default; disabled when the map has no externals). Library cards look different from code cards: dashed amber border and tinted fill, kind label `library`, version (`meta.version`) at the right of each row, no `+`, not clickable.
- Relationship lines to a library are drawn **library → code** (arrow ends at the importing row), even though the edge is stored code → library.
- Composition rows: within a card, a row that a sibling row `renders`/`imports` (an end inside a sibling folder counts for that folder) is placed under that sibling, indented (max 3 levels), muted, with a guide line. One parent per row (the sibling using most siblings); cycles and self-use ignored. Containment (cards, nesting lines) is unchanged.
- Focus view: a click on a code card header (or Enter) shows only that card and the cards opened from it and pins the card, so its connections are lit; libraries still shown are only those used by the visible code. Click outside any card clears pin and focus; Esc leaves the focus view (else clears the pin). Closing the focused card clears focus. A library header click pins it (libraries cannot be focused). Row clicks pin the row.
- **No lines inside a card** (fix after use test, 2026-11-27): a relationship line whose two ends are rows of the same card is not drawn. The loops at the card's right edge, with their arrowheads and `×N` labels, distracted more than they told; the indented composition rows show `renders`/`imports` inside a card, and the before/after row tints show the connection on hover. Such lines still count for highlighting (connected rows are lit and tinted) and for the status pill numbers. Lines between different cards are unchanged.
- Line style: solid = `exact`/`inferred`, dashed = `heuristic`, dotted = `manual`. Neutral colour at rest; blue/orange only for highlight.
- Default kind filter: `imports`, `renders`, `reads`, `writes`, `requests`.
- Initial view: project card + `package` cards open.
- Over 2,000 visible rows → notice suggesting collapsing.

## Tauri side

Commands return `Result<_, String>`; the frontend turns failures into visible, non-fatal error states. Repo path stored per machine (Tauri store/app data), suggested by matching `project.remote`/`project.name`. Reads are confined to the opened folder and the chosen repo root (reject `..` and absolute paths from the codemap).

# Assumptions & Decisions

| Tag | Item |
|---|---|
| EXPLICIT | Stack Tauri 2 + React + TypeScript; SVG rendering; ELK layered layout; Sereia-style highlight; folder layout in the new spec derived from Spec 3. |
| EXPLICIT | New spec + progress file written from Spec 3, as continuation of the codemap-generator project. |
| OBSERVED | Repo has no source, no `package.json`, no `docs/ARCHITECTURE.md`; only `docs/specs/01-visualiser/spec.md`, `docs/codemap.schema.json`, `.vscode/`. There are no existing conventions to follow. |
| OBSERVED | Spec 3 says "aligned with Spec 2 v0.2", but the generator's Spec 2 is **v1.1** (adds `changes-with` edge, `history`, `metrics.commits`, `meta.lastChanged`). `docs/codemap.schema.json` here includes them. |
| OBSERVED | Generator output goes to `~/Codemaps/<project>/` per Spec 2 §3; generator `progress.md` mentions `maps/<project>` and a `maps/news-hub` folder exists. |
| OBSERVED | `examples/lettore.codemap.json` exists only in the generator repo (`../codemap-generator/docs/examples`), not here. |
| INFERRED | **Ignore `changes-with` in the relationship lines in v1.** → Evidence: Spec 3 §3.2 lists 12 kinds without it; it is undirected and `heuristic`, which breaks the in/out blue/orange model. → Risk: users may expect to see co-change; low, can be added as a separate toggle later. |
| EXPLICIT | **Libraries left of the code, toggled by "Include Libraries"; click-to-focus; library lines drawn library → code** (user request, M5.5). No generator change needed: `external` nodes, `meta.category`, `meta.version` and `imports` edges to them are already in the codemap. |
| INFERRED | **Libraries off by default.** → Evidence: the toggle is named "Include Libraries"; library lines were the main clutter. → Risk: user may expect them on at open; one-line change in `viewerStore.ts`. |
| INFERRED | **In focus view, show only libraries the visible code uses, regardless of the kind filter.** → Risk: a library listed in `tools` but unused by the focused subtree is hidden. |
| EXPLICIT | **Click on a card header = focus + pin; click on a row = pin** (user, after M6 moved focus to double-click and it was missed; resolves OQ 9). → Header click-to-pin of Spec 3 §4.1 is merged with focus; unpin by empty click or Esc. |
| EXPLICIT | **Commit search in M8: find commits by a word, then see which files each changed** (user request). Data already in `codemap/1` as `history.commits[].{hash,date,subject,files}`; no generator change for subject search. |
| OBSERVED | The viewer does **not parse `history` yet**; M8 adds the types and loader guards. `history` holds only what the generator scanned (`scanned`, `truncated`; the news-hub map has 4 commits) and only the subject line, so a word in a commit body, the author or a PR number cannot be found. |
| EXPLICIT | **No generator change; keep no unused data in memory** (user). The loader keeps only what a shown or planned feature reads and drops the rest at load (the file is untouched). Dropped: `generator`; `project.root`, `project.languages`; `hash`, `metrics.children`, `metrics.commits`, `meta` keys other than `lazy`, `conditional`, `category`, `version`, tags other than `entry`/`hub`; edge `meta` other than `lazy`/`conditional`, `at` beyond the first location, all `changes-with` edges; feature `seeds`, `commits`, `source`; `diagnostics`; `rollups` when the map has no `shards`. Add a field to the loader only together with the feature that uses it. **Exception from M7.5:** `notes` is parsed (Overview); `project.languages` stays dropped (`notes.languages` replaces it). |
| INFERRED | **Search subject only; open and light the changed files' cards when a commit is picked; add a per-file "Recent commits" list to the Details panel.** → Evidence: only subjects exist in the data; Details panel is already in M8. → Risk: older commits are missing when `truncated`; see OQ 10–12. |
| INFERRED | **Hand-roll pan/zoom and fuzzy match** (search done in M8, no dependency) (no new deps). → Evidence: Spec 3 names only Tauri/React/TS/ELK. → Risk: more code than using d3-zoom/fuse.js; needs a dependency decision (OQ 1). |
| EXPLICIT | **M7.5: `notes` object in the codemap, an "Overview" button, a GitHub-style language bar, and colour-coded cards** (user). The generator computes `notes` deterministically from data it already has, no AI; it is being implemented in the generator repo. |
| OBSERVED | `docs/codemap.schema.json` has `project.languages` (a bare list of names, dropped at load today), node `lang`, `meta.category`/`meta.ecosystem`/`meta.version` on `external` nodes and a `tools` list. The news-hub map has `lang` on 40 of 69 nodes (all `typescript`), 3 `package` nodes (`.`, `client`, `server`) and categories `build`, `http-server`, `testing`, `other`. No `notes`, no per-language size. |
| OBSERVED | **`notes` shape is the generator's** (`languages[{language, files, loc}]`, `parts[{id, name, role, packages, languages, frameworks, libraries, platforms}]`; Spec 2 v1.3 §7.6, seen in `map-frostwire.json`). The first draft guessed other names and showed nothing. Also OBSERVED: no node has `lang`. (old draft: → Evidence: the request names languages and parts with languages/frameworks/libraries/platforms; `metrics.loc` is the size the codemap already has. → Risk: the generator's real field names differ; the guards and types change, the UI does not (OQ 13). |
| INFERRED | **Percentages are computed in the viewer from `loc`** (GitHub uses bytes; the codemap has no byte sizes). → Risk: shares differ slightly from GitHub's; non-code files (Mermaid, CSS in the screenshot) appear only if the generator counts them (OQ 14). |
| INFERRED | **No fallback when `notes` is missing:** the button is disabled. → Evidence: "no walking the whole graph"; one source of truth. → Risk: older maps show nothing until regenerated (OQ 17). |
| INFERRED | **Overview is a modal `<dialog>`, not a side panel.** → Evidence: the right-hand slot is used by Details/Commit panels and an overview is read once. → Risk: blocks the canvas while open (OQ 16). |
| INFERRED | **Colour coding = left stripe + light header tint; language colour for code cards, approach colour (framework/library/tool) for library cards.** → Evidence: header band and amber library style already exist; a full fill would fight the dimming and highlight tints. → Risk: user may want full-card colour or a switch (OQ 15). |
| INFERRED | **Hand-rolled colour table, no dependency.** → Evidence: no new deps allowed. → Risk: unknown languages get a hashed hue that may clash with a neighbour. |
| EXPLICIT | **M10: UI improvements, starting with Sereia-style whole-path hover: hovering an item lights the full path before and after it, with different colours for before and after** (user). The previous M10 (shards) is now **M11**. |
| OBSERVED | The M6 `Chain` mode already does the two-way walk with blue/orange lines, but it is not the default, stops at 6 steps and leaves rows uncoloured; M10 builds on `computeHighlight`, it does not add a second system. |
| EXPLICIT | **Sereia's exact colours; no step limit; card headers tinted too** (user answers to OQ 18, 19, 20; goal: "see the tree or execution"). Before = incoming = orange, after = outgoing = blue, as in Sereia. |
| EXPLICIT | **A "Color code" button that shows/hides a top-right reference of colours and languages, based on the Overview** (user), so the Overview need not be opened and closed. |
| INFERRED | **The legend also lists library approaches, card cues and the Before/After path colours; hidden by default; languages come from the file extensions when the map has no `notes`.** → Evidence: the user wants one place to read all the colour coding; extension colouring already works without `notes`. → Risk: a long language list crowds the corner (capped, scrolls); default hidden may hide the feature (OQ 22). |
| EXPLICIT | **Features menu: "All features" at the top, with a separator, returns to the full view** (user, M10). |
| INFERRED | **"All features" clears the lens but keeps the cards the feature opened open.** → Evidence: "full view of the app"; Collapse all already exists for the initial cards. → Risk: the user may expect the initial collapsed view (OQ 23). |
| INFERRED | **Path is the default mode.** → Evidence: "the whole path" is the requested hover behaviour. → Risk: in a densely connected map, a hub lights most of the canvas; `Direct` and the kind filter remain as escape hatches. |
| INFERRED | **Row tint + left bar for rows on the path, and a stacked tint on headers holding both sides.** → Evidence: rows are the components; today only lines are coloured. → Risk: header tint stacks with the M7.5 language tint and can read as a muddy mix; check on screen (OQ 20 follow-up). |
| INFERRED | **Hand-written type guards, not a JSON-schema validator.** → Evidence: no validator dep named. → Risk: guards can drift from `codemap.schema.json`. |
| INFERRED | **Rollups used only for unloaded shards**; otherwise edges are merged client-side. → Evidence: Spec 2 §8.2 (required when sharded, optional otherwise). → Risk: merged counts differ slightly between loaded and unloaded states. |
| INFERRED | **State lib is whatever the single store needs; default plain React context + `useSyncExternalStore`.** → Evidence: Spec 3 §7 says "one store" without naming a library. → Risk: perf with 2,000 rows; selectors must be narrow. |

# Pitfalls

- **Greenfield**: scaffold choices (bundler, package manager, lint config) set precedent; keep them minimal and standard (Vite + Tauri 2 template).
- **Layering**: `model/` and `highlight/` must not import React/Tauri (the Swift port mirrors them file by file).
- **Untrusted input**: codemaps can be malformed or hand-edited. Guard every array/optional field (`?? []`, `?? 1`); skip bad nodes/edges and surface a diagnostic instead of throwing. Dangling `parent` or edge ends must not crash; cyclic `parent` chains need a visited guard in `ancestors`.
- **Cycles and self-loops** in Path traversal; visited set (no depth cap since M10).
- **Edge end inside an unloaded shard** (`to` not in `nodes`): attach to nearest known ancestor or skip; never `undefined` lookups.
- **Stale async state**: shard loads and ELK layouts are async (shards: `epoch` + in-flight map, see M11). Tag each request with a monotonic token and drop results that no longer match `openCards`; cancel/ignore on map switch.
- **Hover**: there is no hover selection since M11.5; hover is CSS only. Do not trigger layout or re-derive card geometry from pointer movement.
- **Re-render cost**: lines for 2,000 rows are many SVG nodes; memoise rows and lines by id and highlight state, keep arrowheads as shared `<marker>` defs (three states).
- **Merged lines**: when merging, take weakest `confidence` for style (dotted `manual` only if all merged are manual).
- **Feature members** may reference unloaded shards or ids missing from the map; resolve lazily and skip silently with a count.
- **Source preview/open in editor**: path traversal, missing repo path, file changed since scan (`commit` mismatch) — show a clear fallback, never throw.
- **Accessibility**: row `aria-label` like "PdfView, component, 4 outgoing, 1 incoming"; honour `prefers-reduced-motion` and `prefers-reduced-transparency`; blue/orange pairs ≥ 4.5:1 per theme.
- **`notes` absent, empty or malformed** (old maps, hand-edited, partial generator output): every access defaults (`?? []`, `?? 0`); never throw; Σ`loc` = 0 hides the bar and shows "No language data".
- **Language name casing**: `project.languages` uses lowercase ids (`typescript`) while the legend shows display names (`TypeScript`); look up colours and names case-insensitively and fall back to the raw string. The same language must get the same colour in the bar, chips and card stripe.
- **Colour is not the only signal**: legend entries carry name + percent, chips are grouped under text labels, the bar has an `aria-label`; contrast ≥ 3:1 for stripes and bar segments in both themes; respect `prefers-reduced-transparency` (no reliance on tint for meaning).
- **Percent rounding**: shown values may not sum to 100; do not "fix" them. Tiny values show `<0.1%` and merge into "Other" under 0.5 %.
- **Esc in the dialog**: `Canvas` listens for Esc on `window` (clears pin, focus, commit); the dialog must stop Esc from reaching it, or closing the Overview also clears the user's pin.
- **Stale state**: close the Overview and drop nothing else when the map changes; `accent` is derived from the current `map`, never cached across maps.
- **Card colour vs. existing tints**: hover, selected, focused and dimmed states already change the header; the stripe stays constant, the tint is the lowest-priority layer.
- **`part.root` dangling** (shard not loaded or id missing): disable "Show on map", never look up `undefined`.
- **Library direction** (M10): library lines are *drawn* library → code, while the data edge is code → library. Decide before/after from the data direction (the existing `outgoing`/`incoming`) so a library is "after" the code that imports it, and check the tint matches the line colours.
- **Click cost** (M10): the walk must not rescan all lines per step, and `emphasised`/`side` must be memoised on (selection, mode, lines).
- **Highlight must include ancestors** (M10 fix): dimming is decided per card from `emphasised`; if ancestors are left out, only the parent card of a hovered row stays lit and the chain back to the project looks broken. Any new lit set (hover, lens, commit) must add the ancestors of its items.
- **Do not draw same-card lines** (M10 fix): they loop out of the card edge and pile up on large cards; never re-add them for a relationship view without a new decision.
- **Legend drift** (M10): build the legend from the same palette functions and `languageBar` as the cards and Overview; never hard-code a second colour table. Close nothing when the map changes, but recompute from the new map. Keep it out of the pan/zoom handlers and below the Overview dialog.
- **Hubs** (M10): a node connected to most of the map lights most of the map; do not special-case it, keep `Direct` one click away.
- **TypeScript**: `strict` on, no `any`; discriminate on `kind`; `meta` stays `Record<string, unknown>` and is narrowed at the point of use.

# Do NOT

- Do not create tests as part of this spec.
- Do not nest ternaries; use `if` or a small function (e.g. `edgeStrokeStyle(confidence)`).
- Do not add dependencies beyond Tauri 2, React, TypeScript, the bundler, and ELK without a decision on OQ 1.
- Do not write to the codemap folder or the analysed repo.

# Open Questions

1. **Dependencies:** OK to add `elkjs`, and a small pan/zoom + fuzzy-search library (e.g. `d3-zoom`, `fuse.js`), or hand-roll them? (Affects `canvas/Viewport.tsx`, `model/search.ts`.)
2. **Relationship lines at rest** (Spec 3 OQ1): always visible at ~40% opacity (proposed), or only shown while something is selected?
3. **Side panel** (Spec 3 OQ2): source preview only (proposed), or also a raw JSON tab?
4. ~~**Chain depth cap** (Spec 3 OQ4)~~ Resolved in M10: no cap.
5. **Card granularity** (Spec 3 OQ5): one card per directory (proposed) or flatten directories under packages?
6. **`changes-with` / history**: confirm ignoring in v1 (proposed), or add a "Co-changes" toggle and use `metrics.commits` for badges?
7. **Default codemap location**: `~/Codemaps/` (Spec 2 §3) or the generator's `maps/`? Determines the folder picker's start directory.
8. **State library**: stay dependency-free (React + `useSyncExternalStore`) or allow Zustand?
9. ~~**Card click**~~ Resolved: header click focuses and pins the card; row click pins the row; empty click or Esc clears.
10. ~~**Commit search scope**~~ Resolved: subject only, no generator change.
11. ~~**Picking a commit**~~ Resolved as proposed (to confirm): open the cards of all changed files and dim the rest.
12. ~~**Details panel**~~ Resolved as proposed (to confirm): includes the per-file "Recent commits" list.
13. ~~**Generator contract (M7.5)**~~ Resolved: the viewer follows generator Spec 2 v1.3 §7.6 (`language`, `role`, `packages`); my first proposal used `name`/`kind`/`root` and was wrong.
14. **Percentage basis:** `loc` summed per language (proposed) or bytes like GitHub? Does the generator include non-code files (CSS, Mermaid, Shell as in the screenshot) in `notes.languages`? Should it emit the percentage itself?
15. **Colour scope:** stripe + 12 % header tint (proposed) or full card colour; should a "Colour by: Language / Approach" switch exist?
16. **Overview placement:** modal dialog (proposed) or a right-hand panel that replaces Details?
17. **Maps without `notes`:** disabled button (proposed) or a basic fallback (language bar from node `lang` + `metrics.loc`, no parts)?
18. ~~**Direction and colours (M10)**~~ Resolved: Sereia's exact pairs (light `#1A5FB4`/`#C2410C`, dark `#5AA9FF`/`#FF8A4C`), blue = outgoing/after, orange = incoming/before.
19. ~~**Path depth (M10)**~~ Resolved: no step limit; Path is the default (Path | Direct labels).
20. ~~**Row marking (M10)**~~ Resolved: row tint + left bar, and tinted card headers.
21. **Other UI improvements:** to be added by the user after use tests; M10 stays open until then.
22. ~~**Color code defaults**~~ Built as proposed (to confirm): hidden at start and remembered only for the session (proposed), or visible at start / remembered between launches? Should it list only the languages of `notes` (proposed: also extension-found ones when there is no `notes`)?
23. ~~**"All features" (M10)**~~ Built as proposed (to confirm): clear only the dimming and numbering, keeping the opened cards (proposed), or also collapse back to the initial cards?
