# Codemap Viewer — v1 spec

Source: [docs/spec-3-visualiser.md](docs/spec-3-visualiser.md) (v0.2). Input format: `codemap/1` from the sibling project `/Users/zakzangrando/Local/LocalCode/codemap-generator` ([Spec 2 v1.1](../codemap-generator/specs/spec-2-codemap-schema.md), [schema](docs/codemap.schema.json)).

# Feature

**Goal:** A Tauri 2 + React + TypeScript desktop app that opens a codemap file and draws it as expandable cards (folders → files → symbols) with relationship lines. Hovering or pinning an item lights up its incoming/outgoing connections, so a codebase can be understood without reading code.

## Scope

- Open a codemap `.json` file (a single file, or a manifest with its `shards/` folder next to it), validate, build indexes.
- Cards/rows canvas with `+`/`−` expansion, nesting lines, relationship lines (merged to nearest visible ancestor), kind filter.
- ELK layered layout (nesting lines only), animated re-layout.
- Libraries (`external` nodes) as separate cards to the left of the code, behind an **Include Libraries** toggle; relationship lines run from the library into the code that imports it.
- Focus view: clicking a card header (or Enter on it) shows only that card and what comes after it (to its right) and pins the card; clicking empty canvas or pressing Esc restores the full map.
- Card headers are a filled band (rounded top corners) so the title area reads as a header.
- Composition rows: inside a card, a row that a sibling `renders`/`imports` is placed under it, indented.
- Highlighting: hover/pin, Direct/Chain (depth 6), card-level selection, status pill, keyboard + a11y.
- Extras: features mode, load path, tools panel, search, open in editor, details panel (with source preview).
- Commit search (M8): the search box also matches commit subjects from the codemap's `history`; picking a commit lists the files it changed and lights them up on the map.
- Lazy shard loading; per-machine repo location setting.

## Non-goals

- Generating or refreshing the codemap (generator project owns this). Spec 3 OQ8.
- Editing notes, manual edges or feature overrides (hand-edit `codemap.config.json`). Spec 3 OQ3.
- Storing node positions in the codemap. Highlight in exports.
- Canvas/WebGL rendering, Swift port, `.json.gz` loading.
- Auto-test creation in this spec.

# Implementation

Greenfield: nothing exists in this repo except `docs/` and `.vscode/`. Layout follows Spec 3 §7.

```
src/
  model/       types.ts, loader.ts, shards.ts, indexes.ts, resolve.ts   (pure TS, no UI imports)
  highlight/   selection.ts, traverse.ts                                (pure TS, no UI imports)
  layout/      elk.worker.ts, layout.ts
  store/       viewerStore.ts
  canvas/      Canvas.tsx, Card.tsx, Row.tsx, Lines.tsx, Arrowheads.tsx, Viewport.tsx
  panels/      FloatingBar.tsx, StatusPill.tsx, Search.tsx, Features.tsx, Tools.tsx, Details.tsx, Minimap.tsx
  settings/    repoLocation.ts
src-tauri/     commands: open_codemap_file, read_codemap_file, read_source_lines, open_in_editor, get/set repo path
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
2. **Store** (`viewerStore.ts`, single store) holds only: `openCards: Set<NodeId>`, `focusedCard: NodeId|null`, `includeLibraries: boolean`, `selection: { hovered: NodeId|null; pinned: NodeId|null }`, `mode: 'direct'|'chain'`, `kindFilter: Set<EdgeKind>`, `activeFeature: string|null`, plus map + `repoPath`. Everything visual is derived.
3. **Derive** (memoised selectors): visible nodes from `openCards` → visible lines (`resolve.ts`: map each edge end to nearest visible ancestor, merge duplicates by (from,to,kind), sum `count`) → highlight result (`highlight/`) → layout input.
4. **Layout** — `layout.ts` posts only open cards + nesting lines to the ELK worker; on expand/collapse all open cards are re-laid out (cost scales with cards, not rows; see progress.md deviation); ~150 ms animation, instant under `prefers-reduced-motion`.
5. **Render** — SVG. Draw order: dimmed lines → highlighted lines → cards. Components read derived state; they never compute highlight.

## Highlight (`highlight/`)

- `selected = hovered ?? pinned`.
- `computeHighlight(sel: {id, kind: 'row'|'card'}, mode, lines, indexes, collapsed) → { outgoing: Set<EdgeKey>, incoming: Set<EdgeKey>, connected, emphasised, outCount, inCount, connectedInside }`. `lines` are the already resolved visible lines (`resolveLines`: kind filter + nearest-visible applied by the caller); `EdgeKey` = `lineKey()`; `emphasised` = selection ∪ connected (everything else is dimmed).
- Card selection = edges of the card node + all descendants (walk `childrenByParent`).
- Chain: BFS forward for outgoing, backward for incoming, visited set, depth cap const `CHAIN_MAX_DEPTH = 6`.
- Only edges whose kind is in `kindFilter` participate. Ends resolve via `resolve.ts` first.
- A collapsed row that a highlighted line lands on shows `N linked` (N = underlying edges merged into the line) in its badges, instead of a closed-card header badge, since collapsed items are rows here.
- Lines inside a card selection (both ends in the card) are not highlighted. In Chain a line can be both outgoing and incoming when a cycle closes; outgoing (blue) wins.
- Hover = pointer enter or keyboard focus on a row or card header; a row click pins (second click unpins); a code card header click focuses and pins. Libraries' rows and headers can be hovered and pinned too.
- Rows are focusable buttons (`aria-pressed` = pinned, `aria-label` "name, kind, N outgoing, M incoming"; → expands, ← collapses, Enter/Space pins); the `+`/`−` box is a mouse-only affordance (`aria-hidden`). Status pill is a polite live region at the bottom-left of the canvas. Direct/Chain is a radio group in the toolbar until the M7 floating bar.
- Press moving > 4 px is a pan, not a click; hover ignored while panning.

## Extras mapping

| Extra | Where | Note |
|---|---|---|
| Features mode | `panels/Features.tsx`, `model/features.ts` | Order members by role (`entry`<`core`<`support`<`shared`), then `distance`; `origin:'history'` members have no `distance` → sort last within role. Opens cards for member paths, loads needed shards. |
| Load path | `highlight/loadPath.ts` | Reverse walk of `renders` edges from a `component` to a root; read `meta.lazy`/`meta.conditional`. |
| Tools panel | `panels/Tools.tsx` | Uses `manifest.tools`; highlight = incoming `uses`/`imports` to each tool node. |
| Search | `panels/Search.tsx`, `model/search.ts` | Fuzzy over `name`, `path`, route/endpoint path; unloaded shards by path only. `/` or ⌘K. |
| Commit search | `panels/Search.tsx`, `model/history.ts` | `searchCommits(history, query)`: case-insensitive, every word of the query must appear in the **subject** (the codemap holds no message body, author or PR number); newest first; capped list. `commitFiles(commit, nodes)` → files present in the map vs missing (deleted, ignored or in an unloaded shard). Results sit in a "Commits" group under the "Code" group. Picking a commit sets `activeCommit` in the store: the panel lists the changed files (click one to open its cards and pin it; missing ones greyed out), the cards needed to show the files are opened, and the files' rows stay at full opacity while everything else dims (same dimming as highlight; status pill: `<hash> <subject>: N files, M not in map`). Esc or picking another commit/item clears it. |
| Open in editor | Tauri `open_in_editor` | `path` at `range.start` or edge `at[0].line`; VS Code `code -g` or Xcode `xed -l`. Disabled when repo path unset. |
| Details panel | `panels/Details.tsx` | `note` first, then `doc`, metrics, badges, grouped in/out lists; a "Recent commits" list for a file (reverse lookup in `history`, newest first; click = same as picking that commit); second tab: source preview via `read_source_lines`. |

## Row/card rendering rules

- Row: kind icon, `name`, badges (`entry` from tags/`project.entrypoints`, `hub`, `lazy` from `meta.lazy`, `exported`), note marker if `note`, `metrics.loc`.
- File card with `metrics.hiddenSymbols > 0` gets a final muted row `+N internal`.
- `external` nodes are **libraries**: one library card per `meta.category` (fallback: manifest `tools`, then `other`), stacked in a column at the **left** edge, hidden until **Include Libraries** is on (off by default; disabled when the map has no externals). Library cards look different from code cards: dashed amber border and tinted fill, kind label `library`, version (`meta.version`) at the right of each row, no `+`, not clickable.
- Relationship lines to a library are drawn **library → code** (arrow ends at the importing row), even though the edge is stored code → library.
- Composition rows: within a card, a row that a sibling row `renders`/`imports` (an end inside a sibling folder counts for that folder) is placed under that sibling, indented (max 3 levels), muted, with a guide line. One parent per row (the sibling using most siblings); cycles and self-use ignored. Containment (cards, nesting lines) is unchanged.
- Focus view: a click on a code card header (or Enter) shows only that card and the cards opened from it and pins the card, so its connections are lit; libraries still shown are only those used by the visible code. Click outside any card clears pin and focus; Esc leaves the focus view (else clears the pin). Closing the focused card clears focus. A library header click pins it (libraries cannot be focused). Row clicks pin the row.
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
| OBSERVED | Repo has no source, no `package.json`, no `docs/ARCHITECTURE.md`; only `docs/spec-3-visualiser.md`, `docs/codemap.schema.json`, `.vscode/`. There are no existing conventions to follow. |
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
| EXPLICIT | **No generator change; keep no unused data in memory** (user). The loader keeps only what a shown or planned feature reads and drops the rest at load (the file is untouched). Dropped: `generator`; `project.root`, `project.languages`; node `lang`, `hash`, `metrics.children`, `metrics.commits`, `meta` keys other than `lazy`, `conditional`, `category`, `version`, tags other than `entry`/`hub`; edge `meta` other than `lazy`/`conditional`, `at` beyond the first location, all `changes-with` edges; feature `seeds`, `commits`, `source`; `diagnostics`; `rollups` when the map has no `shards`. Add a field to the loader only together with the feature that uses it. |
| INFERRED | **Search subject only; open and light the changed files' cards when a commit is picked; add a per-file "Recent commits" list to the Details panel.** → Evidence: only subjects exist in the data; Details panel is already in M8. → Risk: older commits are missing when `truncated`; see OQ 10–12. |
| INFERRED | **Hand-roll pan/zoom and fuzzy match** (no new deps). → Evidence: Spec 3 names only Tauri/React/TS/ELK. → Risk: more code than using d3-zoom/fuse.js; needs a dependency decision (OQ 1). |
| INFERRED | **Hand-written type guards, not a JSON-schema validator.** → Evidence: no validator dep named. → Risk: guards can drift from `codemap.schema.json`. |
| INFERRED | **Rollups used only for unloaded shards**; otherwise edges are merged client-side. → Evidence: Spec 2 §8.2 (required when sharded, optional otherwise). → Risk: merged counts differ slightly between loaded and unloaded states. |
| INFERRED | **State lib is whatever the single store needs; default plain React context + `useSyncExternalStore`.** → Evidence: Spec 3 §7 says "one store" without naming a library. → Risk: perf with 2,000 rows; selectors must be narrow. |

# Pitfalls

- **Greenfield**: scaffold choices (bundler, package manager, lint config) set precedent; keep them minimal and standard (Vite + Tauri 2 template).
- **Layering**: `model/` and `highlight/` must not import React/Tauri (the Swift port mirrors them file by file).
- **Untrusted input**: codemaps can be malformed or hand-edited. Guard every array/optional field (`?? []`, `?? 1`); skip bad nodes/edges and surface a diagnostic instead of throwing. Dangling `parent` or edge ends must not crash; cyclic `parent` chains need a visited guard in `ancestors`.
- **Cycles and self-loops** in Chain traversal; visited set plus depth cap.
- **Edge end inside an unloaded shard** (`to` not in `nodes`): attach to nearest known ancestor or skip; never `undefined` lookups.
- **Stale async state**: shard loads and ELK layouts are async. Tag each request with a monotonic token and drop results that no longer match `openCards`; cancel/ignore on map switch.
- **Hover flicker**: hover sets only `selection.hovered`; do not trigger layout or re-derive card geometry from it.
- **Re-render cost**: lines for 2,000 rows are many SVG nodes; memoise rows and lines by id and highlight state, keep arrowheads as shared `<marker>` defs (three states).
- **Merged lines**: when merging, take weakest `confidence` for style (dotted `manual` only if all merged are manual).
- **Feature members** may reference unloaded shards or ids missing from the map; resolve lazily and skip silently with a count.
- **Source preview/open in editor**: path traversal, missing repo path, file changed since scan (`commit` mismatch) — show a clear fallback, never throw.
- **Accessibility**: row `aria-label` like "PdfView, component, 4 outgoing, 1 incoming"; honour `prefers-reduced-motion` and `prefers-reduced-transparency`; blue/orange pairs ≥ 4.5:1 per theme.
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
4. **Chain depth cap** (Spec 3 OQ4): fixed 6 (proposed) or user-set?
5. **Card granularity** (Spec 3 OQ5): one card per directory (proposed) or flatten directories under packages?
6. **`changes-with` / history**: confirm ignoring in v1 (proposed), or add a "Co-changes" toggle and use `metrics.commits` for badges?
7. **Default codemap location**: `~/Codemaps/` (Spec 2 §3) or the generator's `maps/`? Determines the folder picker's start directory.
8. **State library**: stay dependency-free (React + `useSyncExternalStore`) or allow Zustand?
9. ~~**Card click**~~ Resolved: header click focuses and pins the card; row click pins the row; empty click or Esc clears.
10. ~~**Commit search scope**~~ Resolved: subject only, no generator change.
11. **Picking a commit**: open the cards of all changed files and dim the rest (proposed), or only light the files that are already visible?
12. **Details panel**: add the per-file "Recent commits" list (proposed) or keep the panel to note/doc/metrics/connections?
