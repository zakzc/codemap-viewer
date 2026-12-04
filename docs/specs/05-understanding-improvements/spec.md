# Understanding improvements (Spec 6)

Status: Approved (M24–M31 built; M35 done) · Last updated: 2026-12-04 · Continues from M23 · Milestones M24–M33, including M25.5 (M34 blocked; M35 holds carried-over checks and fixes)

## Summary

**Goal:** Make the viewer answer *what is this, how does it work, why is it like this* without reading code, using data the codemap already carries (`doc`, `note`, `exported`, edge `at`, `tests` edges, `history`, `entrypoints`, features) plus, where the repo folder is set, a few source lines.

**Scope:** 19 improvements from the list agreed on 2026-12-02, in 10 milestones:

| M | Improvements (list number) |
|---|---|
| M24 | One-line descriptions (1); public vs internal (3) |
| M25 | Call-site peek (6); file outline (7) |
| M25.5 | Syntax colouring in the Source tab (21) |
| M26 | Issues panel: cycles with weakest link (16), against-the-layers, god files, orphans (4), unstable packages, untested files |
| M27 | "Start here" tour (2) |
| M28 | Flow view (sequence of a call chain) (5) |
| M29 | Story of a file (11), changes-together coupling (12), Hotspots in the Treemap (13) |
| M30 | Neighbourhood view (8); semantic zoom in the Component view (10) |
| M31 | Tests ↔ code (9) |
| M32 | Back/forward and bookmarks (17); query bar (18) |
| M33 | Copy an architecture draft (19); README next to its folder (part of 14) |

**Non-goals:** generator changes; AI, network, API keys; new dependencies; writing into the repo or the codemap folder; drawing links in the File tree/Nested views; and (blocked, see Open Questions) comparing two maps (20), reformatting or re-indenting source, extra generator data such as authors or every call site (22), SVG export, listing `docs/`/ADR files.

## Requirements

Common to all: no throw on missing data (R1); every colour from the CSS variables, readable in all four themes (R2); map text is rendered as text (R3).

- **R1** IF the data a feature needs is missing (no `doc`, no `history`, no `at`, no `tests` edges, no repo folder, unloaded shard), THEN the feature SHALL show nothing or a one-line explanation, never an error, and SHALL NOT claim a result it cannot know (for example "0 tests"). WHILE any shard is unloaded, the Outline and Details' incoming connections SHALL say they cover loaded shards only, and Insights SHALL warn that counts may be incomplete, say "Nothing loaded so far depends on it." instead of "Nothing in the map depends on it.", and end a one-way pair with "no link back among what is loaded." instead of "never the reverse."
- **R2** The new controls and marks SHALL use CSS variables only and keep text contrast ≥ 4.5:1 in Dark, Light, Solarized and Sepia; in Light and Sepia muted text SHALL reach 7:1 on the page and on cards.
- **R3** Strings from the codemap or the source SHALL be rendered as text, never as markup.

### M24 — Descriptions and public API
- **R4** `describe(node)` SHALL return the first sentence of `note`, else of `doc`, with comment markers (`/**`, `*/`, `*`, `//`, `#`) removed, cut at 120 characters with `…`; `undefined` if empty.
- **R5** WHEN **Descriptions** is on (default on; Display group; remembered), File tree rows SHALL show `describe(node)` in muted text after the name, one line, ellipsis, row height unchanged (32 px).
- **R6** WHEN **Descriptions** is on, a Tree diagram box SHALL show it as one clamped line; box size unchanged.
- **R7** WHERE a Component card, header or row has a description, it SHALL be its `title` tooltip (no size change).
- **R8** WHEN **Public only** is on (default off; Display group; remembered), the File tree, Tree diagram, Nested view and Component cards SHALL hide symbols with `exported === false`; symbols with `exported` undefined, folders and files stay.
- **R9** IF the pinned symbol is internal while Public only is on, THEN it SHALL stay visible until unpinned.

### M25 — Peek and outline
- **R10** WHEN the user clicks **Peek** on a connection in Details or on a File tree relation row, and the edge has `at` and a repo folder is set, the UI SHALL show 9 source lines centred on `at.line` with line numbers and the call line marked.
- **R11** IF there is no `at`, no repo folder, or the read fails, THEN Peek SHALL show a one-line reason; after a failed read (a location and a repo folder exist) it SHALL keep "open in editor" available.
- **R12** WHEN another Peek opens, or Esc is pressed, or the pinned item changes, the open Peek SHALL close (Esc closes it before anything else).
- **R13** WHEN a file is pinned, Details SHALL show **Outline**: its direct symbols in source order (`range.start`, then name), each with kind, name, an exported mark, `describe`, line range and number of distinct incoming sources; a click pins the symbol.
- **R14** IF a file has no symbols THEN "No symbols in the map."; IF more than 200, THEN the first 200 and "+N more".

### M25.5 — Syntax colouring in the Source tab
- **R50** WHEN the Source tab shows a TypeScript, JavaScript or Python file (by extension) (inferred list), comments, strings, numbers and keywords SHALL each have their own colour.
- **R51** The shown text SHALL be character-for-character what was read; line numbers, wrapping and the marked range SHALL NOT change.
- **R52** IF the language is not supported, or colouring fails, THEN the source SHALL be shown plain, as today, with no error.
- **R53** A block comment, Python triple-quoted string or template literal that starts inside the shown lines SHALL keep its colour on every line it spans.
- **R54** The syntax colours SHALL be CSS variables with contrast ≥ 4.5:1 against the source background, marked lines included, in Dark, Light, Solarized and Sepia.
- **R55** The Peek box SHALL colour its lines the same way (R50–R54).

### M26 — Issues panel
- **R15** WHEN the user opens **Issues** (Explore group), the panel SHALL list Cycles, Against the layers, God files, Orphans, Unstable packages and (only if the map has any `tests` edge) Untested files, each with a count.
- **R16** Cycles SHALL be strongly connected sets of ≥ 2 files from the same file-level edges as the Dependencies view; each shows its size, its first 3 members, and the **weakest link**: the edge inside the set with the lowest confidence (heuristic < inferred < exact < manual), then the lowest `count`, then the first by name. A 2-member cycle reads "A and B depend on each other."
- **R17** Against the layers SHALL list file-to-file edges that go up the order UI → Logic → Server → Libraries (a Logic file depending on a UI file), grouped by layer pair, ≤ 50 rows.
- **R18** God files SHALL be files whose distinct incoming and outgoing file neighbours are both ≥ max(5, the 90th percentile among files).
- **R19** Orphans SHALL be files with no incoming edge, not tagged `entry`, not in `project.entrypoints`, not a test file (no outgoing `tests` edge), sorted by `loc` descending.
- **R20** Unstable packages SHALL be packages with ≥ 3 distinct dependants and instability Ce / (Ca + Ce) ≥ 0.7, sorted by dependants descending.
- **R21** Untested files SHALL be files with no incoming `tests` edge (own or from a descendant symbol), sorted by incoming links descending.
- **R22** WHEN a row is clicked, the UI SHALL pin the item (the first member for a group) and reveal it in the current view; a cycle row also offers **Show in Dependencies** (file level).
- **R23** WHILE the map has unloaded shards, the panel SHALL say the results cover loaded shards only (N not loaded). An empty section SHALL read "None found." IF the map records no link between files, THEN the panel SHALL say so instead of listing sections.
- **R24** The computation SHALL be iterative (no recursion) and handle a 3,000-file chain without error.

### M27 — Start here
- **R25** WHEN the user opens **Start here**, the UI SHALL show up to 10 steps in this order: entry points (`project.entrypoints`, `entry`-tagged files; ≤ 3), hubs (the `hub`-tagged, then highest fan-in files; ≤ 3), core (members with role `core`; ≤ 2), shared (role `shared`; ≤ 2); an item appears once.
- **R26** Each step SHALL show "Step n of m", the item name, its group and one sentence made from `insightLines` and `describe`.
- **R27** WHEN Next/Previous is used, the UI SHALL pin the step's item and reveal it in the current view; Esc closes the tour and keeps the pin.
- **R28** IF a group has no items, it SHALL be skipped; IF no step exists, THEN "Not enough information in this map for a tour."

### M28 — Flow view
- **R29** WHEN the **Flow** view is shown with a pinned item, the UI SHALL draw a sequence diagram: lifelines for the files involved (≤ 8; the rest grouped as "+N more files"), and numbered arrows for the outgoing `calls`, `renders`, `requests`, `routes`, `spawns`, `reads`, `writes` edges, followed transitively to depth 6 and at most 60 steps.
- **R30** Steps of one caller SHALL be ordered by the edge's `at.line`; edges without `at` follow, by name. The view SHALL say "ordered by where each call first appears in the source, not by run time".
- **R31** WHEN a step leads to an item already on the current path, it SHALL be drawn once as "↺ back to X" and not followed.
- **R32** WHEN a step's target is clicked, it SHALL be pinned (and the diagram re-rooted only through **Make root**).
- **R33** IF the map records no call-like link, THEN "This map records no calls, so there is no flow to draw."; IF nothing is pinned, THEN "Pin an item to see its flow."; IF it has no outgoing edges, THEN "Nothing is called from here."; IF a cap is hit, THEN "+N steps not shown".
- **R34** The walk SHALL be iterative and deterministic (same map → same steps).

### M29 — History: story, coupling, hotspots
- **R35** WHEN a file or folder is pinned and the map has `history`, Details SHALL show **Story**: first commit (date, subject), commit count, last commit, the 3 commits touching most files (bulk commits excluded), the top 5 subject groups by prefix (text before `:` or `(`, else first word, lower case) with counts, and up to 3 "why" commits whose subject contains `because`, `revert`, `instead`, `workaround`, `migrate` or `fix`.
- **R36** IF `history.truncated`, THEN Story SHALL say it covers the last N scanned commits.
- **R37** WHEN a file is pinned, Details SHALL show **Changes together with**: up to 5 files sharing ≥ 3 commits with it, counting only commits that are not `bulk` and touch ≤ 30 files; each marked "no link in the map" when there is no edge between them in either direction.
- **R38** WHEN **Hotspots** is chosen in the Treemap colour radio, cells SHALL be coloured by the percentile of commits × (1 + incoming links), with a legend; IF the map has no history, THEN the option is disabled with a tooltip.

### M30 — Neighbourhood and semantic zoom
- **R39** WHEN the **Neighbourhood** view is shown with a pinned item, it SHALL draw the item in the middle, its direct sources on the left (orange) and direct targets on the right (blue), ≤ 12 per side ordered by edge `count` then name, with "+N more"; lines follow the Kinds filter and Include Libraries.
- **R40** WHEN a neighbour is clicked, it SHALL become the pinned, centred item. IF nothing is pinned THEN "Pin an item to see what is around it."
- **R41** WHILE the Component view zoom is below 0.5, card rows SHALL show names only (no badges, counts, notes); below 0.3, rows SHALL be hidden and headers kept. Card sizes and the layout SHALL NOT change.

### M31 — Tests ↔ code
- **R42** WHEN an item is pinned and a `tests` edge points to it or to a descendant, Details SHALL list **Tested by** (the test files, ≤ 10, with "+N more"); for a test file it SHALL list **Tests** (what it covers).
- **R43** IF the map has no `tests` edges, THEN neither section nor any "untested" wording SHALL appear.

### M32 — Navigation and query
- **R44** WHEN the pinned item changes by a user action, it SHALL be added to a history (≤ 50; consecutive duplicates collapsed; pushing after going back drops the forward entries); **Back/Forward** buttons and the `[` and `]` keys (not in text fields) SHALL move through it, pinning and revealing; ids no longer in the map SHALL be skipped; opening a map clears it.
- **R45** WHEN the star in Details is toggled, the item SHALL be added to or removed from **Bookmarks** (Explore group; ≤ 50 per project, saved per project key in `localStorage`); a click pins and reveals it. IF storage throws, THEN bookmarks work for the session only.
- **R46** WHEN the search text has filter tokens `uses:X`, `usedby:X`, `in:text`, `kind:K`, `tested:yes|no`, `exported:yes|no`, the results SHALL be the nodes that satisfy all tokens and match the remaining words (fuzzy, as today); `uses:X` means an outgoing edge to a node named X (case-insensitive), `usedby:X` an incoming edge from one; ≤ 50 results.
- **R47** IF a token is unknown, has no value, or `tested:` is used on a map without `tests` edges, THEN the UI SHALL show a one-line hint and treat the rest as words.

### M33 — Architecture draft and README
- **R48** WHEN the user chooses **Copy architecture draft** (Overview), the UI SHALL copy Markdown with: project name, languages, parts, entry points, top hubs, layers with counts, cycle count, features; no absolute paths; map strings with backticks neutralised; ≤ 20,000 characters, cut with a note. A failed clipboard write SHALL select the text and say so.
- **R49** WHEN the repo folder is set and a project, package or directory is pinned, Details SHALL show the first 12 lines of its `README.md` (tried as `README.md`, `readme.md`, `README` under the node's `path`); IF none is readable, nothing is shown.

## Implementation

**New pure modules (all with tests):** `src/model/describe.ts` (`describe`, `isInternal`, `hideInternal`) · `src/model/syntax.ts` (`colourLines`) · `src/store/preferences.ts` (`readFlag`, `writeFlag`) · `src/insights/outline.ts` (`outlineOf`, `peekRange`, `peekLines`) · `src/store/peek.ts` (`togglePeekTarget`, `keepPeek`) · `src/issues/issues.ts` (`issuesFor`, `weakestLink`, `shardNote`, `noLinksNote`) · `src/tour/tour.ts` (`tourSteps`) · `src/flow/flow.ts` (`flowSteps`, `layoutFlow`) · `src/insights/story.ts` (`storyOf`, `coChange`) · `src/treemap/hotspot.ts` (`hotspotScore`) · `src/neighbourhood/neighbourhood.ts` (`buildNeighbourhood`, `layoutNeighbourhood`) · `src/insights/coverage.ts` (`testedBy`, `testsOf`, `hasTests`) · `src/store/navHistory.ts`, `src/store/bookmarks.ts` · `src/model/query.ts` (`parseQuery`, `runQuery`) · `src/insights/architectureDraft.ts` · `src/insights/readme.ts` (`readmeCandidates`).

**New components:** `src/panels/Issues.tsx`, `Tour.tsx`, `Bookmarks.tsx`, `Peek.tsx`, `Outline.tsx`, `TestLinks.tsx`, `CodeText.tsx`, `Story.tsx`; `src/flow/Flow.tsx` + `flow.css`; `src/neighbourhood/Neighbourhood.tsx` + css.

**Changed:** `model/views.ts` (`"flow"`, `"neighbourhood"`), `sidebar/icons.tsx` (`VIEW_ICONS` exhaustive; Issues/Tour/Bookmarks icons), `App.tsx` (`viewElement`, panels), `panels/ColourCode.tsx` (legend per new view, Hotspots), `panels/Details.tsx` (Peek, Outline, Story, Changes together, Tested by / Tests, README, star), `panels/Search.tsx` + `model/search.ts` (filters), `tree/treeRows.ts`, `tree/TreeRowView.tsx` (`description` on `TreeRow`), `chart/TreeChart.tsx`, `canvas/cards.ts` + `Card.tsx`/`Row.tsx` (tooltip, public only, zoom class), `panels/SourcePreview.tsx` and `panels/Peek.tsx` (lines drawn through `CodeText`), `model/sharding.ts` (`hasUnloadedShards`), `issues/issues.ts` (Untested gated by `hasTests`), `store/viewerStore.ts` (`flowRoot`, `pinItem`, `makeFlowRoot`), `canvas/view.ts` (`zoomLevel`), `treemap/treemap.ts` (`TreemapColour` adds `"hotspots"`), `model/types.ts` and `loader.ts` (`Commit.bulk`, `scannedCommits`), `tour/tour.ts` (`fanInOf` exported), `store/viewerStore.ts` (`showDescriptions`, `publicOnly`, `peek`, `tour`, `navHistory`, `bookmarks`, `setView` reveal for the two new views, Esc order), sidebar Display/Explore groups, `canvas.css`.

**Types:**
```ts
export interface OutlineItem { id: NodeId; kind: NodeKind; name: string; exported?: boolean; text?: string; start?: number; end?: number; usedBy: number }
export interface Issue { id: NodeId; members: NodeId[]; text: string; detail?: string; group?: string }
export interface IssueSection { key: "cycles" | "layers" | "god" | "orphans" | "unstable" | "untested"; items: Issue[]; total: number }
export interface Outline { items: OutlineItem[]; more: number }
export interface Coverage { ids: NodeId[]; more: number }
export interface PeekTarget { title: string; at?: { path: string; line: number } }
export interface TourStep { id: NodeId; group: "entry" | "hub" | "core" | "shared"; text: string }
export interface Story { count: number; first: Commit; last: Commit; biggest: Commit[]; groups: SubjectGroup[]; why: Commit[]; note?: string }
export interface CoChange { id: NodeId; shared: number; linked: boolean }
export interface FlowStep { n: number; from: NodeId; to: NodeId; kind: EdgeKind; back: boolean }
export type Query = { words: string; filters: QueryFilter[]; hints: string[] };
```

**Data flow:** each builder takes `LoadedMap` (and the store's `kindFilter`/`includeLibraries`) and returns plain data; components memoise per `(map, id)` like `Insights.tsx`. Peek and README call `readSourceLines(projectKey, relativePath, start, end)` (confined to the saved repo folder; 2 MB, UTF-8, 400-line caps). **No Rust change** is needed for R1–R49.

**Reuse:** `stronglyConnected`, `arcNodeIds`, `arcEdges` (graph/), `fileLayers`/`layerOf` (layers/), `insightsFor`/`insightLines` (insights/), `commitsTouching` (model/history.ts), `useViewport`/`FloatingBar`, `selectionKindOf`, `revealAndPin`.

## Tests

Node's runner on pure modules (`npm test`); React components have no DOM tests in this repo, so their rows are checked by `tsc`, `vite build` and a data-driven script on a real map, then by use.

| Req | Level | File | Asserts |
|---|---|---|---|
| R1, R3 | unit | each module's test | missing data → empty result, no throw; markup characters stay text |
| R1 (shards) | unit + manual | `model/shards.test.ts`, `insights/insights.test.ts` | `hasUnloadedShards`; partial insights and softened sentences (nothing depends on it, one-way pair); the Outline and Details notes are manual |
| R2 | unit + manual | `sidebar/contrast.test.ts` | `--text` and `--muted` ≥ 4.5 on `--bg`, `--card`, `--header` in all themes; muted ≥ 7 in Light and Sepia; the look is manual |
| R4 | unit | `model/describe.test.ts` | note over doc, first sentence, markers stripped, 120 cut, empty → undefined |
| R5–R7 | manual + unit | `tree/treeRows.test.ts`, `store/preferences.test.ts` | row carries `description`; remembered flags, throwing storage; height constant unchanged (manual) |
| R8, R9 | unit | `model/describe.test.ts`, `tree/treeRows.test.ts`, `canvas/cards.test.ts` | `isInternal`; hidden rows; pinned internal stays; undefined `exported` stays |
| R10–R12 | unit + manual | `insights/outline.test.ts`, `store/peek.test.ts` | `peekRange`/`peekLines` clamp at 1 and file end; one peek at a time, closes on pin or map change; the read, the reasons and Esc manual |
| R13, R14 | unit | `insights/outline.test.ts` | order, usedBy distinct sources, none, 200 cap |
| R50–R53 | unit + manual | `model/syntax.test.ts` | token kinds per language; joined tokens equal the input; unknown language and unfinished constructs; multi-line spans; the look is manual |
| R54 | unit | `sidebar/contrast.test.ts` | each syntax variable ≥ 4.5 in all themes |
| R55 | manual | — | Peek draws its lines with `panels/CodeText.tsx`; checked by `tsc`, `vite build` and by use |
| R15–R24 | unit | `issues/issues.test.ts` | each section on a fixture; weakest link rules; ties; percentile; shard note; 3,000-chain |
| R25, R26, R28 | unit | `tour/tour.test.ts` | order, caps, dedupe, skipped groups, empty, fan-in, the sentence |
| R26–R28 | manual | — | the card, Previous/Next, Esc; checked by `tsc`, `vite build` and by use |
| R29–R31, R33, R34 | unit | `flow/flow.test.ts` | ordering by `at.line`, kinds, back-edge, caps, depth, determinism, empty cases, no-calls note, lanes ≤ 8, root rule |
| R30, R32, R33 | manual | — | the view, ordering note, clicking, **Make root**; checked by `tsc`, `vite build` and by use |
| R35–R37 | unit | `insights/story.test.ts` | groups, why-commits, bulk and > 30 files ignored, hidden-link flag, truncated |
| R38 | unit + manual | `treemap/treemap.test.ts` | percentile score, ties, nothing without history; the radio, disabled state and legend are manual |
| R35–R37 | manual | — | the Story and Changes together with sections; checked by `tsc`, `vite build`, a script on real maps and by use |
| R35, R36 | unit | `model/history.test.ts` | the loader keeps `bulk` and the scanned count of a truncated history |
| R39, R40 | unit | `neighbourhood/neighbourhood.test.ts` | sides, 12 cap, order, re-centre, empty |
| R41 | unit | `canvas/view.test.ts` | `zoomLevel` thresholds 0.5 / 0.3 |
| R42, R43 | unit | `insights/coverage.test.ts` | descendants count; symbols listed as their file; 10 + more; no edges or missing ends → nothing |
| R42 | manual | — | the two sections and the shard note in Details (T87) |
| R44 | unit | `store/navHistory.test.ts` | push, collapse, truncate, cap, skip missing |
| R45 | unit | `store/bookmarks.test.ts` | toggle, cap, throwing storage |
| R46, R47 | unit | `model/query.test.ts` | each token, combined, unknown, empty value, no tests edges |
| R48 | unit | `insights/architectureDraft.test.ts` | sections, no absolute path, fenced, cap |
| R49 | unit | `insights/readme.test.ts` | candidate paths per node kind; none for symbols |

## Constraints for implementation

- Write the test first and see it fail for the expected reason.
- No nested ternaries. Use `if` statements or a named function.
- Preserve graceful behavior on errors and breaking inputs.
- If the code contradicts this spec, stop and update the spec before continuing.
- Do not add behavior or dependencies that are not in this spec.

Project rules that also apply (`CLAUDE.md`, `docs/architecture.md`): TypeScript strict, no `any`; keep only data a shipped feature uses; at the end of each milestone run its review (tests and security), then update `docs/specs/04-viewer-v2/` (`spec.md`, `progress.md`) and `docs/architecture.md` (this spec is the plan; they stay the record).

## Assumptions & Decisions

| Topic | Source | Statement | Evidence | Risk if wrong |
|---|---|---|---|---|
| Scope | EXPLICIT | Spec "all the elements" of the list | Request | — |
| Blocked items | INFERRED | #20, #21, #22, SVG export and `docs/` listing wait for a decision | Spec non-goals (no generator change, no new dependency; reads are confined and write-free) | You may want some now |
| Data available | OBSERVED | `doc`, `exported`, `tags` (entry, hub), `at` (first location), `tests` kind, `history.commits[].files`, `entrypoints` survive loading | `model/loader.ts`, `model/types.ts` | — |
| `changes-with` | OBSERVED | Dropped at load; R37 derives coupling from `history` instead | `loader.ts` l.232 | A real `changes-with` edge may be better data |
| `tests` direction | OBSERVED | A `tests` edge goes from the test file to the file | Generator `specs/spec-2-codemap-schema.md`; no real map has one yet (T47) | A generator that emits them the other way would reverse R21, R42 |
| `tests` data | OBSERVED | The generator does not create `tests` edges today; only manual links would | No test detector in its source; 0 in 19 real map files | R21, R42 and `tested:` (R46) show nothing until it does |
| Order of calls | INFERRED | `at.line` order approximates execution order | `at` is "first place the relationship appears" | Misleading order; the view says so (R30) |
| Description source | INFERRED | `note` (the generator's plain statement) is preferred over `doc` | `note` is written for readers, `doc` is a code comment | Reverse order reads worse |
| Thresholds | INFERRED | God ≥ p90 and ≥ 5; unstable ≥ 0.7 with ≥ 3 dependants; co-change ≥ 3 commits, ≤ 30 files; zoom 0.5 / 0.3 | Common rules of thumb, no repo evidence | Noisy lists; constants are named and easy to tune |
| Issues placement | INFERRED | Issues takes the side panel and stays open while rows are clicked (as lens panels do); Details returns when it is closed; Esc does not close it | `App.tsx` `sidePanel` | You may want Details beside it |
| Issues edges | INFERRED | Cycles use `imports` and `renders` whatever the Kinds filter says; layers and God files ignore `tests` edges; Orphans counts any incoming edge; test files are left out of Untested | `graph/arcs.ts` `CYCLE_KINDS` | Counts differ from a filtered view |
| Tour placement | INFERRED | A card over the lower left of the canvas, so Details stays beside it; opening it pins step 1 | `panels/Tour.tsx`, `store/viewerStore.ts` `toggleTour` | You may want it in the side panel |
| Tour choices | INFERRED | Fan-in = distinct other files, `tests` edges aside; hub-tagged items first; core and shared in the order features list them; the sentence is `describe`, else the "Used by" insight, else the first insight | `tour/tour.ts` | Another choice of items or sentence may read better |
| Flow root | INFERRED | The root is the first pin and stays while steps are clicked (a click never unpins); picking an item elsewhere (search, Details, tour, Issues) or switching to the view re-roots | `store/viewerStore.ts`, `flow/flow.ts` `keepFlowRoot` | You may want only **Make root** to move it |
| Flow walk | INFERRED | Depth first; an item speaks for what is inside it, and calls staying inside are not steps; libraries only with Include Libraries; the Kinds filter does not apply; beyond the caps the count stops at about 1,000 or at the depth limit and says "or more" | `flow/flow.ts` | Calls inside one file are not shown when the file is the root |
| Story choices | INFERRED | Story covers files, folders, packages and the project, and is hidden when no commit touches the item; "biggest" is the whole commit's file count; "why" words match inside other words (`prefix` counts for `fix`) | `insights/story.ts` | Some "why" commits may be noise |
| Coupling and hotspot links | INFERRED | A symbol-level edge links its files; "incoming links" in R38 means distinct other files, `tests` edges aside; files that never changed are uncoloured | `insights/story.ts`, `treemap/hotspot.ts` | Counting every edge would rank differently |
| Row height | OBSERVED | Tree rows are fixed 32 px (virtualised) and chart boxes 172 × 62, so descriptions go on the same line / one clamped line | `tree/items.ts`, `chart/chartLayout.ts` | A taller row would break windowing |
| Component layout | OBSERVED | Card sizes feed ELK, so semantic zoom must not change sizes | `layout/layout.ts` | Re-layout while zooming |
| Peek on lines | INFERRED | Peek is from Details and relation rows, not from canvas lines (they are not click targets today) | `Details.tsx`, `tree/RelationRows.tsx` | You may expect clicking a drawn line |
| README | INFERRED | Only the three fixed names are tried, via the existing command | `source.rs` reads any confined text file | A README under another name is missed |
| Peek placement | OBSERVED | Peek is one floating box over the canvas holding a `PeekTarget`; a virtualised row cannot grow | `panels/Peek.tsx`, `store/peek.ts` | You may expect it inside the row |
| Descriptions by view | OBSERVED | File tree rows, Tree diagram sub-line (replaces loc and badges, cut at 30 characters, full text in the tooltip) and card tooltips; Nested only follows Public only | `chart/TreeChart.tsx`, `nested/NestedView.tsx` | You may want them in Nested too |
| Meaning of "formatting" | INFERRED | Colouring only; the code is never re-indented or rewritten | Request: "syntax formatting when seeing the code on Sources right tab" | You may want re-indentation too |
| Where | EXPLICIT | The Source tab of the side panel and the Peek box | Request; approval of OQ 7 | — |
| Method | EXPLICIT | A small hand-written tokenizer (`model/syntax.ts`), no dependency | Approval of OQ 4 | Approximate on rare cases (regular expressions, nested templates) |

## Pitfalls

- Exhaustive records (`VIEW_ICONS`, `layerOf`, legends): adding two views needs every record and `viewElement` updated, or `tsc` fails.
- Virtualised tree: no extra row height, no `nth-child` styling; descriptions must not change `ROW_HEIGHT`.
- `setView` keeps the pin and reveals it in the target view: Flow and Neighbourhood must work from the pin and need no expansion state.
- Esc order today: commit → lens → tree/nested isolation → focus view → pin; add Peek first and the tour next, and update `docs/architecture.md`.
- Stale async: Peek and README reads are async; guard with an epoch so a late result for a previous pin is dropped.
- `at` in the schema is an array (≤ 3); the loader keeps the first. Do not assume more.
- Unloaded shards hide nodes and edges: Issues, Tour, Story and query results are partial then; say so (R23).
- Big maps: all builders iterative and memoised per map; no per-render recomputation.
- `localStorage` can throw: wrap reads and writes as `theme.ts` does.
- The architecture draft and Peek show map and source text: fence and render as text; no absolute repo paths (as `claudeBrief`).
- The Source tab shows a slice: if it starts inside a block comment or multi-line string, the colouring cannot know and may be wrong for those lines.
- Public only must not hide the item the user has pinned or is reading (R9).

## Assumptions added with M30

| Topic | Confidence | Assumption | Evidence | If wrong |
|---|---|---|---|---|
| Neighbour | INFERRED | The item speaks for what is inside it; a neighbour is the other end of the edge as it is (file or symbol, not rolled up); one that both uses and is used shows on both sides | `neighbourhood/neighbourhood.ts` | You may want neighbours grouped by file |
| Neighbourhood controls | INFERRED | Only the Kinds filter (no Path/Direct: the view is direct by definition); the **+/−** boxes stay at names-only zoom | `neighbourhood/Neighbourhood.tsx`, `canvas.css` | You may want Path there, or the boxes hidden |

## Open Questions

1. **[NEEDS CLARIFICATION]** Compare two maps (#20, a stated non-goal): lift the non-goal and spec it as its own milestone? (Recommended: later, after M28.)
2. **[NEEDS CLARIFICATION]** SVG export (and saving the draft to a file) needs a save dialog and a new write command to a path you choose. Allow it? (Recommended: yes, as a separate small milestone; M33 stays copy-only.)
3. **[NEEDS CLARIFICATION]** Listing `docs/` and ADR files next to a part needs a new read-only, confined Rust command (directory listing). Allow it? (Recommended: yes.)
4. Resolved (2026-12-02): hand-written tokenizer, no dependency.
5. **[NEEDS CLARIFICATION]** Authors, every call site per edge, data-flow edges (#22) need generator changes: raise them with the generator's owner? Not done here.
6. Defaults: Descriptions on and Public only off (R5, R8), and the milestone order M24 → M33: change any?
7. Resolved (2026-12-02): Peek is coloured too (R55); no other languages yet.
8. **[NEEDS CLARIFICATION]** Open mismatches between code and requirements, committed as built (2026-12-03). Is the code or the requirement right? (Recommended: the code.)
   - R23: the Issues panel also says when the map records no links between files.
   - R27: opening the tour pins step 1; clicking the step's name pins it again.
   - R29: calls inside a root file are omitted; over 8 files shows 7 lifelines plus "+N more files"; libraries need Include Libraries; the Kinds filter is ignored.
   - R32: picking an item elsewhere or switching to Flow also re-roots; clicking a file heading pins it.
   - R33: adds a "no calls" message and "+N or more steps not shown"; a lens or commit also dims steps (no requirement).
   - R35: Story also appears for packages and the project, and is hidden when no commit touches the item.
   - R36: the truncated-history note appears only with a Story.
   - R38: only files are coloured; "incoming links" is distinct other files, `tests` edges aside; never-changed files stay uncoloured.
9. **[NEEDS CLARIFICATION]** The generator creates no `tests` edges, so R21, R42 and R43 show nothing on generated maps: add its test detector (`codemap-generator`, `spec-1-generator.md` Tests rule)? Not done here. (Recommended: yes, before `tested:` in R46.)

## Change log

- 2026-12-02: M24 and M25 built. Technical sync: added `store/preferences.ts` and `store/peek.ts`; `Outline`/`PeekTarget` types; Peek is a floating box; test table updated.
- 2026-12-02: R11 narrowed (approved): "open in editor" only where there is a location and a repo folder. R1 (Outline on sharded maps) and R2 (contrast) are open: `progress.md` T71, T72.
- 2026-12-02: R2 tightened after your use test (gray text in light palettes); muted colours changed in `canvas.css`, plus Sepia and Solarized `--text`.
- 2026-12-02: R1 extended for sharded maps (T72, approved): `hasUnloadedShards` in `model/sharding.ts`; Insights `partial` now means any shard is unloaded.
- 2026-12-02: added M25.5 (R50–R54, syntax colouring in the Source tab) at your request; replaces blocked item #21. Status back to Draft.
- 2026-12-02: M25.5 approved: OQ 4 and OQ 7 resolved, R55 added.
- 2026-12-02: M25.5 built (`model/syntax.ts`, `panels/CodeText.tsx`).
- 2026-12-02: your decision: M24, M25 and M25.5 are done; their open checks and fixes moved to M35 (T70, T73, T79–T82).
- 2026-12-03: M26 built; R23 extended for maps with no links between files (R1); `Issue` gained `detail` and `group`.
- 2026-12-03: M25.5 consolidated: technical sync only (R55 test row, changed files).
- 2026-12-03: M27 built (`tour/tour.ts`, `panels/Tour.tsx`).
- 2026-12-03: M26 and M27 consolidated: technical sync of the test table.
- 2026-12-03: M28 built (`flow/`); R33 extended for maps with no call-like links (R1); `keepFlowRoot`, `noCallsNote` and `FlowResult` added.
- 2026-12-03: M28 consolidated: technical sync (test table, store fields); T31 open.
- 2026-12-03: M29 built (`insights/story.ts`, `panels/Story.tsx`, `treemap/hotspot.ts`).
- 2026-12-03: M35 (T73): R1 extended: a one-way pair is not claimed as "never the reverse" while a shard is unloaded.
- 2026-12-03: M30 built (`neighbourhood/`, `zoomLevel`); checked by you in the app.
- 2026-12-03: M35 consolidated: R1 wording repaired (a word lost in the T73 edit), status line and test table synced.
- 2026-12-04: M31 built (`insights/coverage.ts`, `panels/TestLinks.tsx`); both lists name files and note unloaded shards (R1); `tests` direction confirmed from the generator's spec.
- 2026-12-04: M31 consolidated: changed files synced; OQ 9 added (no `tests` edges from the generator); T87 checked by you.
