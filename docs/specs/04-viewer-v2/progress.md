# Codemap Viewer — progress

Spec: [spec.md](spec.md) (v2, consolidated; archives: [v1 viewer](../02-viewer-v1/spec.md), [Spec 4 draft](../03-views-and-sidebar/spec.md)) · Source: [docs/specs/01-visualiser/spec.md](../01-visualiser/spec.md) · Formats: `codemap/1` (see [docs/codemap.schema.json](../../codemap.schema.json)) and `schemaVersion: 5` (M36–M38, tracked in [07-codemap-v5-data](../07-codemap-v5-data/progress.md))

## Milestones

| M | Scope | Status |
|---|---|---|
| M0 | Scaffold Tauri 2 + React + TS, strict TS, folder layout from spec §Implementation | **Done** (2026-11-26) |
| M1 | `model/`: types, loader with guards, indexes, nearest-visible resolution + line merging | **Done** (2026-11-26) |
| M2 | Tauri commands: open folder, read file, repo-path setting | **Done** (2026-11-26) |
| M3 | Canvas: cards, rows, `+`/`−`, nesting lines, Tools card, initial view | **Done** (2026-11-26) |
| M4 | Layout: ELK worker, subtree re-layout, animation, reduced motion | **Done** (2026-11-26), with one deviation (see below) |
| M5 | Relationship lines: styles by confidence, merged counts, kind filter, arrowheads | **Done** (2026-11-26) |
| M5.5 | Libraries as distinct cards left of the code + "Include Libraries" toggle; click a card to focus its subtree, click empty canvas to restore | **Done** (2026-11-26) |
| M6 | `highlight/`: hover/pin, Direct/Chain (depth 6), card-level selection, status pill, keyboard + a11y | **Done** (2026-11-26) |
| M7 | Floating bar, pan/zoom/fit, minimap | **Done** (2026-11-27) |
| M7.5 | Overview: `notes` from the generator, **Overview** button (GitHub-style language bar + parts), colour-coded cards | **Done** (2026-11-27), on the spec's proposed defaults (OQ 13 resolved by the real generator contract; 14–17 still to confirm) |
| M8 | Search (code **and commits**: word → commits → changed files, lit on the map), Details panel (with per-file recent commits), source preview, open in editor | **Done** (2026-11-27) |
| M9 | Features mode, load path, Tools panel | **Done** (2026-11-27) |
| M9.5 | Clickable launcher: release `.app` installed in `~/Applications` (macOS) | **Done** (2026-11-27) |
| M10 | UI improvements: whole-path hover highlight (Sereia's before/after colours on rows, headers and lines), "Color code" legend, "All features" entry; more items after use tests | **Done** (2026-11-27); more items to come from use tests |
| M11 | Shards: lazy loading, rollups, 2,000-row notice, stale-request guards | **Done** (2026-11-27) |
| M11.5 | Click-to-highlight: the path lights on click (pin), not on hover (all views) | **Done** (2026-12-01) |
| M12 | Views foundation: shared `useInteraction`, `view` in the store, top view buttons (Component view unchanged) | **Done** (2026-12-01) |
| M13 | File tree: pure model with tests (rows, isolation, relations) | **Done** (2026-12-01) |
| M13.5 | Recent maps: reopen previously opened codemap files from a menu and the start screen | **Done** (2026-12-01), checked by you (M35) |
| M14 | File tree: UI, windowing, keyboard, highlight, collapse/isolate | **Done** (2026-12-01); checked by you in the app |
| M15 | File tree: libraries, lenses, search/commit reveal, docs | **Done** (2026-12-01); checked by you in the app |
| M15.5 | Nested view (concentric boxes, from diagram-design's `nested`) | **Done** (2026-12-01); checked by you in the app |
| M16 | Sidebar: full and icon-only layout, grouped controls, Open recent, Light/Dark switch | **Done** (2026-12-01); checked by you in the app |
| M17 | Render tree (flow chart) | **Done** (2026-12-01); checked by you in the app |
| M18 | Dependencies (arc diagram, hubs, cycles) | **Done** (2026-12-01); checked by you in the app |
| M19 | Treemap (size, language/changes) | **Done** (2026-12-01); checked by you in the app |
| M20 | Layers | **Done** (2026-12-01); checked by you in the app |
| M21 | Insights (no AI) in Details + a copy-paste brief for Claude | **Done** (2026-12-01); checked by you in the app |
| M22 | UI improvements: richer File tree, Nested click-to-focus, Tree diagram view | **Done** (2026-12-01); checked by you in the app |
| M23 | Themes: Dark, Light, Solarized (dark), Sepia + dotted-background toggle (after Sereia) | **Done** (2026-12-02); checked by you in the app |
| M24 | Descriptions (one line on rows/boxes/tooltips) and Public only; first milestone of Spec 6 (`docs/specs/05-understanding-improvements/`) | **Done** (2026-12-02): built, tests pass; checked by you (M35) |
| M25 | Call-site Peek and file Outline (Spec 6) | **Done** (2026-12-02): built, tests pass; checked by you (M35) |
| M25.5 | Syntax colouring in the Source tab and Peek (Spec 6) | **Done** (2026-12-02): built, tests pass; checked by you (M35) |
| M26 | Issues panel (Spec 6) | **Done** (2026-12-03): built, tests pass; checked by you (M35); commit `a7050c2` |
| M27 | "Start here" tour (Spec 6) | **Done** (2026-12-03): built, tests pass; checked by you (M35); commit `c536b9a` |
| M28 | Flow view (Spec 6) | **Done** (2026-12-03): checked by you in the app; commit `35e1410` |
| M29 | Story, changes-together, Hotspots (Spec 6) | **Done** (2026-12-03): built, tests pass; checked by you (M35); commit `49acc85` |
| M30 | Neighbourhood view and semantic zoom (Spec 6) | **Done** (2026-12-03): built, tests pass; checked by you in the app |
| M31 | Tests ↔ code (Spec 6) | **Done** (2026-12-04): built, tests pass; checked by you; commit `98a710b` |
| M35 | Pending checks and fixes carried over from earlier milestones | **Done** (2026-12-03): fixes done; checked by you in the app; commit `7e2caa3` |

## Doing

- M0–M31 and M35 are done; next is M32. M10 stays open for the UI items you add after use tests (OQ 21).

## Done

- 2026-11-26 — `spec.md` and `progress.md` created from Spec 3 v0.2 and generator Spec 2 v1.1.
- 2026-11-26 — M0 scaffold: `create-tauri-app` (react-ts, npm) → Tauri 2, React 19, TS 6, Vite 8. Template demo (greet command, opener plugin, logos, CSS) removed; placeholder `App.tsx`; window 1280×800; `strict` TS already on. Empty `src/{model,highlight,layout,store,canvas,panels,settings}` with `.gitkeep`. `tsc`, `npm run build` and `cargo check` pass.
  - No extra dependencies added: ELK, pan/zoom and fuzzy search wait on OQ 1; state library on OQ 8 (default: React `useSyncExternalStore`).
  - `src-tauri/src` has no commands yet (M2).

- 2026-11-26 — M1 `src/model/`: `types.ts` (schema types, `Result`), `loader.ts` (`parseDocument`/`parseCodemapText`, hand-written guards, malformed entries skipped and counted), `indexes.ts` (children, outgoing, incoming, ancestors with cycle/missing-parent guard), `resolve.ts` (`nearestVisible`, `resolveLines` with merged counts), `shards.ts` (`loadCodemap`, `loadShard`, immutable merge, injected `ReadFile`). 18 tests via `node --test` (`npm test`).
  - `resolveLines` drops edges that collapse into one visible item (no self-loops on cards) and merges confidence as: weakest automatic one wins, `manual` only if all are manual.
  - `changes-with` stays out of `DEFAULT_KIND_FILTER` (spec OQ 6 default).
- 2026-11-26 — M2 `src-tauri/`: `open_codemap_file` (native picker, requires `codemap.json`, remembers the folder), `read_codemap_file` (confined to that folder: no absolute paths, `..` or escaping symlinks; `safe_path.rs`), `get_repo_path` / `pick_repo_path` (per-machine `repo-paths.json` in the app data dir, corrupt file = empty; `repo_paths.rs`). 6 Rust tests (`cargo test`). Frontend wrappers: `src/tauri/commands.ts`.
  - New dependencies: `tauri-plugin-dialog` (Rust only, for the folder picker) and `@types/node` (dev; `node:test` types, `tsconfig` `types: ["node"]`).
  - `src/settings/` stays empty: the repo-path calls live in `src/tauri/commands.ts`.
  - Not run in a real window yet (`tauri dev`); the picker and file reads are covered by unit tests and `cargo check` only.
- 2026-11-26 — M3 canvas (SVG): `src/canvas/cards.ts` (pure `buildCards`: rows = children, badges `entry`/`hub`/`lazy`/`exported`, note marker, `loc`, "+N internal", `external` nodes grouped into one Tools card per category from `meta.category` → manifest `tools` → `other`), `Card.tsx`, `Row.tsx` (`+`/`−` toggle, keyboard Enter/Space), `Canvas.tsx`, `canvas.css` (light/dark). `src/store/openCards.ts` (initial view = project + packages; `openCard` also opens ancestors; `closeCard` closes descendants) and `viewerStore.ts` (`useSyncExternalStore`, no new dependency). `src/layout/simple.ts`: placeholder column layout (child card next to its row, no overlaps, Tools column last) with bezier nesting lines. M4 replaces it with ELK. `App.tsx` has a temporary "Open codemap…" button that uses the M2 commands. 13 new tests (31 total).
  - Checked on `lettore.codemap.json`: 33 nodes, 0 skipped, 17 cards, 12 nesting links when fully expanded.
  - Project-card children that are `external` never show as rows (they live in Tools cards).
  - A package whose shard is not loaded has no rows, hence no `+` (lazy shard loading is M11).
  - Not seen in a real window yet (`tauri dev`).
- 2026-11-26 — M4 layout: added `elkjs` (named by the spec; resolves OQ 1 for ELK only). `layout/layout.ts` (`buildElkGraph`, `computeLayout(cards, runElk)`: cards are nodes, nesting lines are edges leaving a fixed EAST port at the parent's row, `layered` direction RIGHT, model order kept for stability; Tools cards stacked in a last column), `layout/elk.worker.ts` + `elkClient.ts` (module worker, request ids, errors reject), `layout/geometry.ts` (sizes, `nestingLinks`, `lerpLayout`), `canvas/useLayout.ts` (stale results dropped, a failure keeps the previous layout and shows "Layout failed: …", ~150 ms ease-out tween, instant with `prefers-reduced-motion`). `simple.ts` removed. 6 new tests (37 total); Lettore fully expanded: 17 cards, 12 links, ~150 ms.
  - **Deviation:** the spec says re-layout only the changed subtree. Every expand/collapse re-lays out all open cards (cheap: cost scales with cards, not rows) and tweens old → new positions. ELK keeps model order, but cards may still shift somewhat. Revisit if it feels unstable or slow on large maps.
  - Relationship lines are not part of the layout (M5).
  - The ELK worker chunk is ~1.4 MB; it loads off the main thread.
  - Not seen in a real window yet (`tauri dev`).
- 2026-11-26 — Fix: "Open codemap…" froze the app. `open_codemap_file` and `pick_repo_path` were sync commands (main thread), where `blocking_pick_folder` deadlocks on macOS. Now `async`. `cargo check` passes; not confirmed in a real window.
- 2026-11-26 — Fix: the picker required a folder with a file named `codemap.json`, so single-file maps like `map-news-hub.json` failed. Command renamed `open_codemap_file`: picks a `.json` file, confines reads to its folder (shards still resolve there); `loadCodemap(readFile, manifestPath)`. +1 test.
- 2026-11-26 — Composition in rows: rows used (`renders`/`imports`) by a sibling row are placed under it, indented with a guide line and muted name (`composeRows` in `cards.ts`, `depth` on `RowModel`). One parent per row (the sibling using most siblings), cycles dropped, depth capped at 3; an edge ending inside a sibling folder counts for that folder. +2 tests. Not seen in a real window.
- 2026-11-26 — M5 relationship lines: `canvas/lines.ts` (`visibleRowIds`, `lineShapes`, `dashFor`), drawn in `Canvas.tsx` between nesting lines and cards using the animated boxes, via `resolveLines` (merged to the nearest visible row, counts summed → `×N` label, tooltip with kind and confidence). Solid = exact/inferred, dashed = heuristic, dotted = manual; arrowhead marker; neutral colour (blue/orange is M6). `canvas/KindFilter.tsx` in the toolbar (12 kinds, `changes-with` not offered; default = `DEFAULT_KIND_FILTER`); `kindFilter` + `toggleKind` in `viewerStore.ts`. 5 new tests (45 total).
  - Cards side by side: line runs edge to edge; same card or overlapping columns: it loops out of the right edges.
  - Lines are straight beziers and may cross cards; no routing. The project root has no row, so edges to it are not drawn.
  - Not seen in a real window yet.
- 2026-11-26 — M5.5 libraries and focus: `layout.ts` puts library (Tools) cards in a column at the left and shifts the code right; `canvas/view.ts` (`selectCards`, `focusSubtree`) picks the cards to lay out; `lines.ts` draws a line to a library from the library into the code. Library cards: dashed amber border, tinted fill, kind label `library`, version from `meta.version` (`RowModel.detail`), not clickable (`card-library`). Toolbar button "Include Libraries" (`aria-pressed`, disabled with no externals, off by default). Click a code card → `focusedCard` (only it and the cards opened from it; only libraries those use); click outside a card or Esc → cleared; `+`/`−` do not change focus; closing the focused card clears it. Store: `focusedCard`, `includeLibraries`, `focusCard`, `clearFocus`, `toggleLibraries`. 6 new tests (51 total); `layout.test.ts` updated for the left column.
  - **No generator change needed:** externals, `meta.category`, `meta.version` and `imports` edges to them are already in `codemap/1`.
  - Libraries are stacked from the top, not aligned with the rows that use them.
  - Esc and click clear focus; cards are not keyboard-focusable yet (M6 a11y). Card click vs. M6 pin: spec OQ 9.
  - Not seen in a real window yet.
- 2026-11-26 — Spec sync: `spec.md` updated for the single-file picker (`open_codemap_file`, async), composition rows, library cards and focus view, layout deviation, store fields, new decisions and OQ 9.
- 2026-11-26 — M6 highlight: `highlight/selection.ts` (`Sel`, hover/pin, `togglePinned`) and `highlight/traverse.ts` (`computeHighlight`: Direct = one line away, Chain = BFS both ways with visited set and `CHAIN_MAX_DEPTH = 6`; card selection = node + descendants, lines inside the card ignored; `connectedInside` for collapsed rows). Pure, no React. `lineKey` added to `model/resolve.ts`. Store: `selection`, `mode`, `setHovered`, `togglePin`, `clearAll`, `escape`, `setMode`. UI: rows and card headers hover/pin; selected/connected rows and cards stay at full opacity, the rest 0.25; lines blue (out) / orange (in) at 1.9 px, others 0.08, drawn dimmed → normal → highlighted, three arrowhead markers; light/dark colours chosen for ≥ 4.5:1; `StatusPill` (`<name>: N outgoing, M incoming`, 📌 when pinned, idle hint); Direct/Chain radios in the toolbar. Keyboard/a11y: rows and headers are focusable buttons (Tab = hover, Enter/Space pins a row or focuses a card header, →/← expand/collapse a row, Esc leaves the focus view), `aria-label` with counts, `aria-pressed`, `prefers-reduced-motion` stops the opacity transition, `prefers-reduced-transparency` makes the pill opaque. 7 new tests (58 total).
  - **Gesture change from M5.5 was reverted the same day** (see the 2026-11-26 "Header click" entry below): click on a header focuses and pins.
  - Deviations: `computeHighlight` takes already resolved lines (not `kinds`/`visible`); the "connected inside" badge is `N linked` on the collapsed row, not on a closed-card header.
  - Pan-vs-click (4 px) and ignoring hover while panning wait for pan/zoom (M7). Rows and headers do not re-render selectively yet (whole canvas re-renders on hover); revisit with M11 sizes.
  - Not seen in a real window yet.
- 2026-11-26 — Header click and header band: M6 had moved focus view to double-click/F, so clicking a card no longer focused it. Now a click (or Enter) on a code card header focuses it **and** pins it (`focusCard` in the store); a library header click pins; row click pins; Esc leaves the focus view (else unpins); empty click clears both. Double-click and F removed. Card headers are now a filled band (`--header`, rounded top corners, hover and selected tints; library headers use the amber tint). Spec synced (focus bullets, decision row, OQ 9).
- 2026-11-27 — Spec sync for M8 commit search (no code): `spec.md` Scope, `Commit`/`History` types, Extras row "Commit search", decisions (EXPLICIT request; OBSERVED that `history` is not parsed yet and holds subjects only), OQ 10–12. M8 will add `model/history.ts` (`searchCommits`, `commitFiles`), loader guards for `history`, `activeCommit` in the store, a Commits group in `panels/Search.tsx`, and dimming of everything but the commit's files.
- 2026-11-27 — No unused data in memory (user rule; spec decision row): the loader now drops `changes-with` edges (also no longer counted in the toolbar's edges or as skipped), `metrics.commits` and `meta.lastChanged`. Spec OQ 10 resolved: commit search is subject-only, no generator change. +1 test (59 total).
- 2026-11-27 — Full load-time pruning (user approved the audit): the loader now drops `generator`, `project.root`/`languages`, node `lang`/`hash`, `metrics.children`, `meta` keys other than `lazy`/`conditional`/`category`/`version` (nodes and edges), tags other than `entry`/`hub`, `at` beyond the first location (`CodeEdge.at` is now one location), feature `source` (`seeds`/`commits` were never read), `diagnostics` (type, levels and parsing removed) and `rollups` when the map has no shards. test extended and 1 added (60 total). Kept for planned features: `path`, `range`, `doc`, `note`, `fanIn`/`fanOut`, `at[0]` (M8), `features` (M9), `rollups` with shards (M11). `history` will be parsed in M8 with only `hash`, `date`, `subject`, `files`.
- 2026-11-27 — M8 search, commits, Details, source, editor. **Model:** `history` parsed into `CodemapDocument.history` (valid commits only: `hash`, `date`, `subject`, `files`); `model/history.ts` (`searchCommits` all words in the subject, newest first; `commitFiles` present/missing; `commitsTouching` for a node, a symbol uses its file); `model/search.ts` (`searchNodes`, hand-rolled fuzzy, no dependency). **Store:** `activeCommit`, `repoPath`, `reveal`; `revealAndPin`, `showCommit`, `closeCommit`, `scrollToNode`, `setRepoPath`; `revealNode` in `openCards.ts`; Esc closes the commit view first. **UI:** `panels/Search.tsx` (Code and Commits groups, `/` or ⌘K, keyboard, combobox roles), `panels/CommitPanel.tsx` (changed files, missing ones greyed), `panels/Details.tsx` + `SourcePreview.tsx` (tabs Details/Source, connections, recent commits, open in editor, "Choose repo folder…"). Commit view lights the changed files' rows and their path, dims the rest, status pill `<hash> <subject>: N files, M not in map`. Picking a result scrolls the row into view. **Tauri:** `source.rs` (`read_slice`: context, 400-line cap, 2 MB cap, UTF-8 only), `editor.rs` (`code -g`, then `xed -l`), commands `read_source_lines` and `open_in_editor`, both confined to the saved repo folder (`safe_path`). 7 new TS tests (66 total) and 5 new Rust tests (11 total). Checked on `map-news-hub.json`: "search" finds "Add Monitor search" with its 8 files; `App` has 4 commits.
  - Deviations: search of unloaded shards by path waits for M11 (those nodes are not in the map). A file picked from a commit's list scrolls but does not pin, so the commit stays lit. Scrolling used `scrollIntoView`; M7 now centres the row.
  - Open in editor and source preview need a repo folder; not tried in a real window or with a real editor yet (`xed` only on macOS).
  - Spec OQ 11 and 12 resolved as proposed, to confirm.
- 2026-11-27 — M7 floating bar, pan/zoom/fit, minimap. **Viewport:** the native scroll area is gone; the SVG fills the view and its content sits in one `<g transform>`. `canvas/viewport.ts` (pure: `fitTransform`, `zoomAt`, `zoomTo`, `centerOn`, `visibleRect`; scale 10%–400%) with 8 tests; `canvas/useViewport.ts` (drag to pan, wheel/trackpad scroll pans, pinch or Ctrl/⌘+wheel zooms at the cursor, `ResizeObserver`). A press moving more than 4 px is a pan: the click that ends it is swallowed (capture phase) so nothing is pinned or cleared, and cards ignore the pointer while panning. **Fit:** runs on open, and when the focus view or Include Libraries changes; expanding or collapsing keeps your view. Focus on an off-screen row (Tab) centres it. **Bar:** `canvas/FloatingBar.tsx` bottom centre: Fit, −, zoom % (click = 100%), +, Collapse all, Expand one level, Direct/Chain and a "Kinds" pop-up (moved from the toolbar). Store: `collapseAll` (back to the initial cards, leaves the focus view), `expandRows` (opens every expandable row on screen). **Minimap:** `canvas/Minimap.tsx` bottom right, shown only when part of the map is off screen; cards as rectangles, the visible area outlined, press or drag to move. **Reveal:** search results and commit files now centre the row in the view (was `scrollIntoView`) after the 150 ms layout animation. 74 tests (8 new).
  - Deviations: search stays in the toolbar (it has `/` and ⌘K and the Details/commit panels share the row); "Include Libraries" stays in the toolbar too. Zoom is not animated. Wheel without a modifier pans (trackpad-first); mouse-only users zoom with Ctrl/⌘+wheel or the bar.
  - Not seen in a real window yet; check pan feel, pinch on the trackpad and the minimap on a large map.
- 2026-11-27 — M7.5 Overview and colour coding, built on the spec's proposed defaults (OQ 13–17 unanswered). **Model:** `Notes`/`Part`/`LanguageShare`/`PART_KINDS` in `types.ts`; `toNotes` in the loader (entries without a name dropped, `loc`/`files` default 0, unknown `kind` → `other`, malformed `notes` → none, no load error); node `lang` is kept again (loader test updated); `notes` mirrored in `docs/codemap.schema.json`. `model/overview.ts` (`languageBar`: share of `loc`, largest first, under 0.5 % merged into "Other"; `formatPercent`; `partApproaches`), `model/palette.ts` (fixed colours for common languages, case-insensitive, hashed hue for unknown ones; framework/library/tool/platform colours). **UI:** toolbar **Overview** button (disabled with a hint when the map has no `notes`, closes on map change) opens `panels/Overview.tsx`, a modal `<dialog>`: language bar + two-column legend as in the GitHub screenshot, then a card per part with Languages/Frameworks/Libraries/Platforms chips and **Show on map** (`showPart` in the store: opens the card, focuses and pins it; disabled when `root` is missing from the map). Esc inside the dialog does not reach the canvas, so the pin survives. **Cards:** `CardModel.accent`; code cards get a left stripe and a 40 % header tint from the node's `lang` (or the primary language of the part that contains it); library cards use tool (category `build`/`testing`), framework (a row is listed as a framework by a part) or library colours. Checked: tsc, 74 tests, `vite build`, and the parser/bar on a copy of the news-hub map with a hand-written `notes` block (`myMaps/map-news-hub.notes.json`: TypeScript 91.0 %, CSS 6.8 %, Mermaid 2.0 %, Other 0.2 %; unknown part kind → `other`; `"notes": 5` → ignored).
  - Follow-up (same day): a code card whose contents are all one language (own `lang` plus every node below it, computed once per map) also gets its **border** in that colour; mixed-language cards keep the normal border. The focused card's accent border still wins. Card colour for such cards now comes from that single language.
  - **Correction (same day, after opening `map-frostwire.json`):** my contract guess was wrong. The generator writes `notes.languages[].language`, `parts[].role` and `parts[].packages`, and **no node `lang`** (its Spec 2 v1.2). The viewer now follows that (types, `toNotes`, Overview, schema mirror, OQ 13 resolved), derives a file's language from its extension (`languageOfPath`) and falls back to the part's primary language through `packages`; node `lang` is dropped again at load. frostwire: Python 94.7 %, JavaScript 5.3 %, cards in the Python colour (the package card is mixed, so it has no coloured border; `dir:.github` is all Python, so it has).
  - Deviations: no new test files (your rule), the one loader test that asserted `lang` was dropped now asserts it is kept. Library cards are coloured per card, not per row.
  - Not seen in a real window; check the dialog, colours in light/dark and the stripe next to hover/selected tints. The generator's real field names may differ (OQ 13).
- 2026-11-27 — M9 features mode, load path, tools. **Model (pure):** `model/features.ts` (`orderedMembers`: role `entry`<`core`<`support`<`shared`, then `distance`, members without one last, members missing from the map counted), `model/libraries.ts` (`libraryCategories`, moved out of `canvas/cards.ts`; library cards and the Tools menu share it), `highlight/loadPath.ts` (`loadPath`: shortest chain of `renders` edges from an entry nothing renders down to the node, cycle-safe, each step marked `lazy`/`conditional` for how the previous step renders it), `highlight/lens.ts` (`Lens` = feature | tool | loadPath, `lensResult` → title, pill text, items with order/detail). **Store:** `lens`, `showLens` (opens the cards for every item; a tool lens also turns on libraries), `closeLens`; picking a commit, a search result or a part clears the lens; Esc closes commit, then lens, then focus, then pin. **UI:** toolbar menus **Features** and **Tools** (`panels/LensMenus.tsx`, disabled with a hint when the map has none); **Show load path** button in Details for `component` nodes; `panels/LensPanel.tsx` on the right (numbered list, ↑/↓ step through the items and scroll each into view, "N not in the map"); lit rows keep full opacity and the rest dims (same mechanism as the commit view); feature and load-path rows show `#n`; status pill text per lens. **Tools lens:** the libraries of the category plus everything with an incoming `uses`/`imports` edge to them. Checked on the news-hub map plus a hand-written feature (`map-news-hub.notes.json`): feature ordered App(entry) → MonitorSearch(core) → main.tsx(shared, history) with 1 missing member; load path main.tsx → App → MonitorSearch (conditional); tools http-server → express used by index.ts; unknown feature/category → no change. tsc, 74 tests, `vite build` pass.
  - Deviations: the Tools menu lists categories from the libraries (`meta.category` or `tools`), not only `manifest.tools`, so it matches the library cards. Feature and tool lenses do not load unloaded shards (M11). Members that are collapsed into a card row show no `#n` (the number sits on the member's own row only).
  - No new test files (your rule). Not seen in a real window yet.
- 2026-11-27 — M9.5 clickable launcher. `productName` is now "Codemap Viewer" (identifier unchanged, so saved repo paths keep working); `npm run launcher` = `tauri build --bundles app` + `scripts/install-mac.sh`, which installs `~/Applications/Codemap Viewer.app` (4.5 MB). Built and installed. README section and spec "Launcher (M9.5)" added. Also: the row `+`/`−` box is 15 % bigger (21×21 px, symbol 16 px; counts and badges shifted 3 px).
  - Not signed or notarised: first launch needs right-click → Open. macOS only. Re-run `npm run launcher` after code changes. Not opened from Finder by me.
- 2026-11-27 — M10 UI improvements. **Path highlight:** `highlight/traverse.ts` rewritten on adjacency maps (O(lines) per hover), modes `path` (default, **no step limit**, cycle-safe) and `direct`; `CHAIN_MAX_DEPTH` removed; the result gains `before` (upstream) and `after` (downstream). `canvas/interaction.ts`: `pathSides`, `cardSide`, `Interaction.side`. Rows on the path get a 14 % tint and a 3 px left bar (orange before, blue after, split bar when both), **card headers are tinted** (own node's side, else the sides of the path rows they hold, stacked when both); `aria-label`s end with "before / after the selection"; colours are Sereia's exact pairs (light `#1A5FB4`/`#C2410C`, dark `#5AA9FF`/`#FF8A4C`) for lines, arrowheads, rows and headers; status pill wording unchanged. Switch is **Path | Direct**. Two existing tests renamed (`chain` → `path`), the depth-cap test replaced by "no step limit". **Color code:** toolbar button (`aria-pressed`) shows a top-right panel (`panels/ColourCode.tsx`, data from `canvas/legend.ts`): languages with percent from `notes` (else found by extension), library approaches that occur, card cues, before/after; hidden by default, session only. **Features menu:** **All features** at the top with a separator, `aria-current` on the active entry; it clears the lens and keeps the opened cards. Checked on the news-hub map: `App` before 1 / after 3 in Path and Direct (no cap needed there); legend languages for frostwire (Python 94.7 %, JavaScript 5.3 %), the notes copy and a map without `notes` (TypeScript by extension). tsc, 74 tests, `vite build` pass.
  - Deviations: spec §4.2/Spec 3's depth 6 is gone from `spec.md`. OQ 22 and 23 built as proposed, to confirm. No new test files.
  - Not seen in a real window; check the header tints next to the language tints, the legend over a small window, and hover speed on frostwire.
- 2026-11-27 — M10 fixes after use tests (two bugs; spec rules added so a rebuild from the spec does not repeat them). (1) **Nesting path lit:** hovering a row in a nested card lit only its parent card; every ancestor of the selection and of what it connects to is now in `emphasised` (`withAncestors` in `highlight/traverse.ts`), so all cards back to the project, and the nesting lines between them, stay lit. (2) **Same-card lines removed:** the loops at a card's right edge (arrows and `×N` labels) between two rows of one card are no longer drawn (`canvas/lines.ts`); highlighting and the pill counts still include them and the rows are still tinted. One existing test changed (a line inside a card is now skipped). tsc and 74 tests pass. Spec: Highlight and rendering rules plus two pitfalls. Not rebuilt into the launcher yet.
- 2026-11-27 — M11 shards. `model/shards.ts` split `loadShard` into `readShard` (read + validate, no map change) and `mergeShard` (pure, same map if already loaded); `model/sharding.ts`: `unloadedShardOf`, `needsShard`, `shardsForIds`, `linkEdges` (loaded edges + inferred stand-ins for rollups whose `from` shard is unloaded). Store: `loadingShards`, `epoch`, one in-flight read per shard, `afterShards`; `toggleCard` loads the shard first when a package/directory is in an unloaded shard (its row shows `+` even with no known children), `showCommit` and feature `showLens` load the shards their files/members probably live in. Canvas and the library view use `linkEdges`; 2,000-row notice with **Collapse all** (`hasTooManyRows`); toolbar info shows `loading …`. Checked with a sharded copy of the news-hub map (`myMaps/sharded-news-hub/`: manifest 27 nodes / 11 edges / 11 rollups, shards `client` and `server`): `pkg:client` and `pkg:server` show `+`; 21 lines drawn before loading (11 edges + 10 rollup stand-ins), 53 after loading `client` (real edges only, no double count); `shardsForIds` finds `client` and `server`; re-merge returns the same map; unknown shard → error text. tsc, 74 tests, `vite build` pass.
  - Deviations: nodes of unloaded shards cannot be searched (nothing in the manifest to search); tool lens, load path and Details links do not load shards. No new test files (your rule). Not seen in a real window.

## Notes

- The architecture overview is `docs/architecture.md` (keep it in sync with `spec.md`).
- Spec 3 targets Spec 2 v0.2; generator is at v1.1 (`changes-with`, `history`, `metrics.commits`). Handling decided in spec OQ 6.
- Sample codemap to test against: `../codemap-generator/docs/examples/lettore.codemap.json`.

## Open questions

See [spec.md](spec.md) §Open Questions (1).

## Spec 4 — view modes

Order: pure logic with tests first, then UI. Each view is a milestone and its top button appears when it is built, so the app is usable after every milestone. Close each milestone with the review from CLAUDE.md (tests, security).

M11.5 — Click-to-highlight (TDD)

* [x] Test first: `selectedOf` returns the pinned item only (rewrite the hovered-wins test in `traverse.test.ts`), run it red
* [x] `Selection` = `{ pinned }`; `selectedOf`, `togglePinned` updated (`src/highlight/selection.ts`)
* [x] Store: remove `hovered`, `setHovered`; fix every `selection: { hovered: null, … }` literal
* [x] `Row.tsx`, `Card.tsx`, `interaction.ts`, `Canvas.tsx`, `App.tsx`: remove `onHover` and the enter/leave/focus/blur handlers; hover = CSS only; focus ring kept
* [x] Click still pins, second click unpins, empty click and Esc clear; keyboard Enter/Space pins; status pill idle text "Click to explore"
* [x] Update v1 spec highlight sections (`docs/specs/02-viewer-v1/spec.md`); README has no hover wording
* [x] Milestone review (tests: `selectedOf` test rewritten, 74 pass, tsc and `vite build` clean; security: no input, dependency or permission change)

M12 — Views foundation

* [x] Record baseline for Component view on `map-news-hub.json`: line count and lit rows for `App` in Path and Direct (proves the extraction is neutral) (news-hub fully expanded: 27 cards, 39 lines; `App.tsx` path/direct, row/card sets identical before and after)
* [x] `src/model/views.ts`: `ViewMode`, `VIEWS` registry
* [x] Extract `src/canvas/useInteraction.ts` from `Canvas.tsx` with no behaviour change; the existing tests and the baseline still pass (pure parts in `canvas/derive.ts`: `degreesOf`, `collapsedRows`, `commitView`, `lensView`; 6 new tests)
* [x] Extract `rowClasses(side, dimmed, selected)` from `Row.tsx` (now in `canvas/interaction.ts`)
* [x] Store: `view`, `setView`, reset to Component view when a map opens (reveal-on-switch helper moves to M14: with one view there is nothing to reveal)
* [x] `App.tsx`: row of view buttons at the top (`aria-pressed`) fed by `VIEWS`, headed by a visible **View:** label (added 2026-12-01; button names are short: Component, File tree…); shared `ViewControls` (Path/Direct, Kinds) in `canvas/ViewControls.tsx` (one button for now, until the next view exists)
* [x] Milestone review (tests: 80 pass, tsc and `vite build` clean; behaviour baseline identical; security: no input, dependency or permission change; not seen in a real window)

M13 — File tree model (TDD: test, red, green)

* [x] `initialTreeExpanded(map)`: project and packages
* [x] `buildTreeRows` (relation rows are spliced in by the view in M14, not by this function): depth-first order, `depth`, `canExpand`/`expanded`, symbols under files, externals not in code rows, unknown kind and missing `name`/`loc` do not throw
* [x] Isolation: `buildTreeRows` with `isolated` lists only that subtree; `breadcrumb(map, id)` returns the ancestor chain; cyclic parent terminates
* [x] `sizeRatio`: relative to the largest sibling with `loc`, none without `loc` and none for folders
* [x] `revealInTree`: expands every ancestor; unknown id changes nothing; reveal outside the isolation reports it
* [x] `relationRows`: before/after groups, merged counts, 8-per-group cap with "+N more", descendants of a file included, dangling ends skipped
* [x] Libraries group (`libraries` and `tools:<category>`) only with `includeLibraries`
* [x] Milestone review (tests: 97 pass (17 new: `tree/treeRows.test.ts`, `tree/relations.test.ts`), tsc clean; run on news-hub: 19 initial rows, 28 after revealing `App.tsx`, relations as expected; security: pure functions, no I/O or new dependency)

M13.5 — Recent maps (TDD: Rust and TS tests first)

* [x] Rust test + `recent_maps.rs`: `push` moves to front, dedupes, caps at 10; round trip; missing or corrupt file = empty; non-string entries ignored
* [x] Rust: `get_recent_maps` (existing files only), `open_recent_map` (only paths in the list, must be a file; sets `OpenedFolder`; moves to front), `clear_recent_maps`; `open_codemap_file` records the picked file; recording errors never fail the open
* [x] Rust test: `open_recent_map` refuses a path that is not in the list
* [x] TS test + `recentLabel(path)` (`/` and `\\`, root-level files, empty path)
* [x] `src/tauri/commands.ts`: `getRecentMaps`, `openRecentMap`, `clearRecentMaps`
* [x] `panels/RecentMaps.tsx`: toolbar **Recent** menu (file name + folder, Clear recent) and the empty start screen list; reloaded after every open; opening one shows errors like a normal open
* [x] Milestone review (tests: 99 TS and 16 Rust pass, `tsc` and `cargo clippy` clean; security: the page can only reopen paths already in the saved list, so it cannot choose the read-confinement folder; the list file is parsed tolerantly and capped; no new dependency)

M14 — File tree UI

* [x] Store (also `view` gains `"tree"`, `setView` reveals the pinned item in the target view, Esc leaves the isolation before the focus view, `revealAndPin` expands the tree): `treeExpanded`, `treeIsolated`, `toggleTreeNode`, `isolateTree`, `collapseTree`, `expandTreeLevel`
* [x] `TreeView.tsx` + `tree.css`: windowed list (28 px rows, overscan; 32 px since M22), `role="tree"`, roving tabindex
* [x] `TreeRowView.tsx`: chevron on every expandable level, icon, name, language dot, badges, note marker, `loc`, size bar, `↓N ↑M`; memoised
* [x] **Show only this** on folder rows + breadcrumb with ✕; Esc leaves the isolation
* [x] Hover/pin, before/after tints, left bar, ancestors lit, dimming, `aria-label` suffix (shared `rowClasses`)
* [x] `RelationRows.tsx` under the pinned row (click reveals and pins; ↗ opens the editor at `at`)
* [x] Keyboard: ↑/↓/←/→/Home/End/Enter/Space/Esc
* [x] Tree bar: Collapse all, Expand one level, Path/Direct, Kinds; 2,000-row notice
* [x] Expanding a folder in an unloaded shard loads it through the store (no duplicated loader code) (no per-row spinner; the toolbar shows `loading …`)
* [x] Check on news-hub and frostwire in the real app (checked by you): switching view keeps the pin; scrolling and click speed on the large map (not done: no browser is installed here for an automated check, and it was not opened in the app)
* [x] Milestone review (tests: 108 pass (9 new for items, library links, selection kind), tsc and `vite build` clean; security: all text is rendered as text, no new commands or dependencies; open in editor reuses the confined `open_in_editor`; closed after your check in the app)

M15 — File tree integration

* [x] Libraries group in the tree, versions, pin only (built in M14: group per category, lines land on the library, its group or the Libraries row; `tree/libraryLinks.ts`)
* [x] Lenses (feature, tool, load path) and commit view in the tree: lit rows, ancestors expanded, `#n` markers (store: `showCommit`, `showLens`, `showPart`, `scrollToNode` expand the tree with `revealManyInTree`, leave the isolation if an item is outside it, and scroll to the first item only while the tree is shown; news-hub: commit "Add Monitor search" lights 5 rows before the reveal and 14 after; feature "Monitor search" numbers 3 rows after it, 1 before)
* [x] Search result, commit file and Overview "Show on map" reveal in the tree (and still work in Component view after switching back)
* [x] Color code panel: "dot = language, bar = size" (a Tree rows group in the tree view; "On hover" heading fixed to "On click", missed in M11.5)
* [x] `README.md`, `docs/specs/02-viewer-v1/spec.md` Views pointer, this file
* [x] Milestone review (tests: 109 pass (`revealManyInTree` added), tsc clean; security: no new input, command or dependency); `npm run launcher` on request, and the real-app check of M14 and M15 is yours

M15.5 — Nested view (TDD for the pure part)

* [x] Test + `buildNestedBoxes(rows)`: rows → box tree by `depth`, children in order, a collapsed row has no children, an empty list gives none, 5,000-row chain builds without a stack overflow
* [x] Test + `shadeLevel(depth)`: one step per level, capped
* [x] `NestedView.tsx` + `nested.css`: boxes with the label tag on the top border (name, kind, `↓N ↑M`), document icon on files, symbols as chips, wrapping flow, shade per level, accent border only on the pinned box
* [x] Own expansion and isolation (`nestedExpanded`, `nestedIsolated`; user: the two views may differ), first view = project, packages and directories open, files closed; libraries group, breadcrumb (`tree/Breadcrumb.tsx`, shared) and **Show only this**; ▸/▾ on the label; a closed box shows its child count; reveals (search, lens, commit, view switch) update both views' state together
* [x] Click pins; before/after tints on borders and fills, ancestors lit, dimming, `aria-label`s (same `useInteraction`, `rowClasses`)
* [x] Keyboard as the tree (`tree/keys.ts` `keyAction`, extracted from `TreeView` and shared; 4 tests); Esc order unchanged; scroll to the revealed box (`scrollIntoView`), lenses, commit view, search and Overview reveal work
* [x] 2,000-row notice with Collapse all; Color code explains the shade and the accent
* [x] **Nested** button in the `VIEWS` registry (appears when built)
* [x] Checked by you in the real app (by data: news-hub 39 boxes, 5 levels; frostwire 1,802 boxes at first, 14 levels; not seen on screen)
* [x] Milestone review (tests: 119 pass (10 new: boxes, shade, first view, keys), tsc and `vite build` clean; security: all text is rendered as text, no new command or dependency; closed after your check in the app)

M16 — Sidebar (TDD for the pure parts)

* [x] Test + `controlStates(map)`: Overview (needs `notes`), Features (needs features), Tools (needs libraries), Include Libraries (needs externals) give enabled/disabled and a hint; no map disables all but Open codemap
* [x] Test + `readCollapsed` / `writeCollapsed`: default expanded; stored `"1"`/`"0"`; invalid value, missing storage and a storage that throws all give expanded
* [x] `sidebar/icons.tsx`: inline SVG icons (`aria-hidden`) for toggle, open, recent, each view, search, overview, features, tools, libraries, colour code
* [x] Sidebar shell: expanded (~240 px) and collapsed (~56 px), toggle button (`aria-expanded`), tooltip on hover and focus when collapsed, state remembered, width change off under `prefers-reduced-motion`
* [x] Group **Maps**: Open codemap…, Open recent (last 10, inline when expanded, flyout when collapsed, Clear recent)
* [x] Group **View**: one item per `VIEWS` entry, current one highlighted and `aria-current`
* [x] Group **Explore**: Search (field; collapsed icon expands and focuses; `/` and ⌘K work in both states), Overview, Features, Tools (inline or flyout, disabled with a hint as today)
* [x] Group **Display**: Include Libraries, Color code (`aria-pressed`)
* [x] Footer: project name, nodes, edges, skipped, `loading <shard>…`
* [x] `App.tsx` shell: remove the top toolbar and `.view-buttons`; error banner, Overview dialog, side panels and views keep working; Search results open beside the bar
* [x] Split `FeaturesMenu`, `ToolsMenu`, `RecentMenu` into item lists reused by the sidebar and the start screen; delete the old `<details>` menus
* [x] Esc closes an open flyout first and is not swallowed otherwise; Tab order and focus rings checked in both states
* [x] Checked by you in the real app: both states, a map opened from Recent, every view still switches, every old toolbar control has a place, the theme switch (not seen on screen: no browser here)
* [x] README (screenshot-free description), `spec.md`, this file
* [x] **Light | Dark** switch in the footer (collapsed: one sun/moon button): `sidebar/theme.ts` (`readTheme`, `writeTheme`, `effectiveTheme`, 3 tests), `useTheme`, `<html data-theme>` set before the first paint (`initTheme` in `main.tsx`); the dark variables now sit under `:root[data-theme="dark"]` (user: yes to the switch)
* [x] Milestone review (tests: 132 pass (13 new: `controlStates`, collapsed storage, theme), tsc and `vite build` clean; security: no new command or dependency, storage reads are guarded, all text rendered as text)

M17 — Render tree (flow chart)

* [x] Test + `renderRole(node)`: `entry` (tag), `provider` (name ends `Provider`/`Context`), hook, store, library, else component
* [x] Test + `buildRenderGraph`: roots = nothing renders them, entries first; shared nodes once; `lazy`/`if` labels from `meta`; cycle and self-render safe; kind filter decides `renders`/`calls`/`uses`
* [x] ELK layout: `render/renderLayout.ts` builds its own graph (DOWN, fixed-size nodes, orthogonal routes) instead of adding a `direction` parameter to `layout/layout.ts`, so Component view is untouched (3 tests with a stub ELK; checked with the real ELK on news-hub, lettore and diagramma)
* [x] Render-tree role/kind colours in `model/palette.ts` (contrast ≥ 3:1 light/dark) + Color code entries
* [x] `RenderTree.tsx`: ELK DOWN, nodes coloured by kind, labelled edges, `+`/`−`, start = roots + 2 levels, Expand all / Collapse all, pan/zoom/fit via `useViewport`
* [x] Hover/pin path tints through `useInteraction`; load path from Details still works
* [x] 2,000-node notice; stale layout guard
* [x] Check in the real app (checked by you)
* [x] Milestone review (tests: 144 pass (12 new: graph, roles, layout), tsc and `vite build` clean; security: all text rendered as text, no new command or dependency)

M18 — Dependencies (arc diagram)

* [x] Test + `stronglyConnected` (iterative Tarjan): cycle, self-loop, disconnected, 10k-node chain without stack overflow
* [x] Test + `arcNodeIds` for package/directory/file (nested directories, libraries first), `arcItems` fan-in/out, `arcLayout` order = tree order
* [x] `Dependencies.tsx`: axis, arcs (thickness = count, capped), node size = fan-in, cycles in the accent, level selector (default `file`), Include Libraries adds libraries on the axis, Kinds filter and a one-click Imports toggle (same `kindFilter`) hide arcs by kind
* [x] Click path tints (before/after, accent border on the clicked item), dimming of the rest; arcs are drawn normally at rest, not dimmed (they are only dimmed when something is lit); the "N not loaded" note for unloaded shards is **not done** (the axis only holds loaded nodes)
* [x] Check in the real app (checked by you)
* [x] Milestone review (tests: 158 pass (14 new: Tarjan, axis levels, lines, cycles, items, layout), tsc and `vite build` clean; checked by data on news-hub, diagramma and frostwire at every level; security: all text rendered as text, no new command or dependency)

M19 — Treemap

* [x] Test + `squarify`: areas proportional, no overlap, empty input, zero values, empty box
* [x] Test + `buildTreemap`: folder `loc` = sum, files without `loc` get a minimum weight, `commitCounts(history)`, `layoutTreemap` (depth, containment)
* [x] `Treemap.tsx`: nested cells, labels only when they fit, drill-down + breadcrumb (unloaded shard loads via the store), colour by Language / Changes (disabled without `history`), tooltip, pin tints
* [x] Milestone review (tests: 167 pass; security: no new input paths, ids only looked up in the loaded map, no new dependencies)

Notes: fixed 1200×720 layout scaled by the SVG (no pan/zoom); depth 3 per drawing; `commitCounts` is a lower bound since `history` is truncated; real maps checked by script (news-hub 21 cells, diagramma 50, frostwire 14; frostwire has no history).

M20 — Layers

* [x] Test + `layerOf(kind)` (exhaustive over `NodeKind`), `fileLayers`, `layerGroups`, `layerEdges` with `against`, `layoutLayers`
* [x] `Layers.tsx`: UI / Logic / Server / Libraries bands, files grouped by package, aggregated arrows with counts, against-the-flow edges in the accent
* [x] Click tints on chips and arrows; 2,000-item notice
* [x] README; `npm run launcher`
* [x] Milestone review (tests: 172 pass; security: no new input paths, no new dependencies)

Notes: files are the items (symbols decide the band); no pan/zoom (fixed drawing scaled by the SVG); real maps by script: news-hub 24 items (ui 4, logic 13, libraries 7), diagramma 120, frostwire 12 (no UI).

M21 — Insights and the Claude brief (TDD)

* [x] Test + `insightsFor`: composition (files, counts by kind, `loc`, language shares, `hiddenSymbols`); node with no children; unknown id gives nothing
* [x] Test: `usedBy` / `uses` grouped by the nearest `directory`/`package` of the other end, subtree edges excluded, edge records counted, top 8, dangling ends skipped; libraries listed by name
* [x] Test: `twoWay` / `oneWay` between sibling folders (`controllers → data`, never back; two-way pair)
* [x] Test: signals (`entry`/`hub` tags, nothing uses it, fan-in rank among siblings) and history (commits touching it, 3 recent subjects, most changed files)
* [x] Test: `partial` is true when the subtree belongs to an unloaded shard
* [x] Test + `insightLines`: one sentence per non-empty fact, none for empty ones, singular/plural
* [x] Test + `claudeBrief`: item, contents, facts, history and the four questions; cuts lists with "+N more"; stays under the cap; fences codemap strings as data; no absolute path and no file contents unless a source block is passed in; says when counts are partial
* [x] `panels/Insights.tsx`: **Insights** and **Ask Claude** sections (read-only text box, **Copy**, clipboard failure selects the text and says so), placed in `Details.tsx` after the connection lists; memoised per `(map, id)`
* [x] Works from every view (it hangs off the pinned item); checked by script on news-hub (packages, directories) (a symbol, a library and a sharded map are covered by unit tests, not on screen)
* [x] **Include source preview** checkbox in Ask Claude (off by default; only for a file or symbol with a repo folder set; 60 lines via `read_source_lines`; failure shows a message and the brief stays valid; the source block is added only when given)
* [x] README, `spec.md`
* [x] Milestone review (tests: 183 pass (11 new); security: no network, nothing sent, codemap and source strings fenced so they cannot close the block, no repo path in the text, no new command or dependency)

Notes: "used by / uses" count edge records (not `count`); the fan-in rank counts edges entering each sibling's subtree from outside; sentences are mechanical by design; a symbol's history comes from its file; the 6,000-character cap leaves out the source block.

M22 — UI improvements (TDD for the pure parts)

* [x] File tree: richer rows (tags ROOT/PKG/DIR, symbol kind coloured by layer, extension badge in the language colour, tinted top levels, `↓`/`↑` pills, language-coloured size bar, 32 px rows)
* [x] Test + `clickAction(pinnedId, isolatedId, id, kind)`: pin unless already pinned, isolate unless already isolated or a symbol chip
* [x] Nested: a click pins and shows only that box, drawn bigger (`zoom` 1.35), **← Back** bar at the top to the full view (Esc and the breadcrumb still work)
* [x] Test + `layoutChart`: leaves side by side, parent centred over children, tiers, orthogonal links, several roots, empty input, 3,000-node chain
* [x] `chart/TreeChart.tsx` + `chart.css`: top-down diagram after `tree.png` (corner tags, coral root, tiers, legend, dotted background, +N/− buttons, double-click to isolate); shares the File tree's expansion/isolation (reveal, search, lenses, Esc work); sidebar icon, Color code entry, `--root` colour
* [x] README, `spec.md`, this file
* [x] Milestone review (tests: 189 pass (6 new); security: no new input, command or dependency; all text rendered as text)

Notes: interpretation of the request: items 1 and 3 became two things — the File tree list got richer rows, and the diagram-design `tree.png` look is a new view, **Tree diagram**. Not seen on screen.

Use-test fixes (2026-12-01)

* [x] File tree: chevrons and the ◎ button 20 % larger (16 px, 22 px hit area)
* [x] File tree: `tree`-command look from `docs/Refs/FiletreeSample.png`: monospace, connector lines (`tree/guides.ts` `treeGuides`, 5 tests), no kind icons (symbols show the kind as text), lines continue through the pinned row's relation rows
* [x] Check the look in the real app (checked by you)
* [x] M22 later made the rows richer (tags, extension badges, pills; symbols show the kind in a coloured tag)

M23 — Themes (TDD for the pure parts)

* [x] Test + `theme.ts`: `THEMES` (dark, light, solarized, sepia), `readDots`/`writeDots` (default off, guarded storage)
* [x] `ThemeSwitch`: four themes with round arrow swatches + dotted-background toggle; `solarized` (dark only) and `sepia` variable blocks in `canvas.css`; `data-dots` on `<html>` dots `.main`
* [x] `spec.md`, `docs/architecture.md`, `README.md`
* [x] Milestone review (tests: 191 pass (2 new); security: no new input, command or dependency; storage reads and writes are guarded)
* [x] Check the look in the real app (checked by you, 2026-12-02; the gray text you found is fixed under Spec 6 T71)

M23 code commit: `eb90e9a`

Use-test fix (2026-12-03): File tree folder rows (project, package, directory) have a filled folder icon, open or closed (`folderIconOf`, 1 test; 273 pass, `tsc` and build clean; security: decorative icon, no new input or dependency; checked by you).

Use-test fix (2026-12-02): theme switch moved from the top right to the top center of the canvas (centered left of the side panel when open); the row notice moved down to clear it. Checked by you.

M24 — Descriptions and Public only (Spec 6, TDD for the pure parts)

* [x] Test + `model/describe.ts`: `describe` (note over doc, first sentence, markers stripped, 120 cut), `isInternal`, `hideInternal` (the pinned symbol stays), 5 tests
* [x] Test + `store/preferences.ts`: remembered flags (`codemap-viewer.descriptions` default on, `codemap-viewer.public-only` default off), guarded storage, 2 tests
* [x] `description` on `TreeRow` and `CardModel`/`RowModel`; `hide` option in `buildTreeRows`, `buildCards`, `childNodes` (3 new tests)
* [x] UI: description after the name on File tree rows, in the sub-line of Tree diagram boxes (full text in the tooltip), tooltip on cards and rows; Display toggles **Descriptions** and **Public only**; Nested follows Public only
* [x] README, `spec.md`, `docs/architecture.md`
* [x] Milestone review (tests: 201 pass (9 new); security: no new input, command or dependency; storage guarded; text rendered as text)
* [x] Test + palette text colours (Spec 6 T71, R2): darker, palette-tinted muted text in Light and Sepia; Solarized raised; 2 tests (211 pass; security: colours only; your on-screen check is open)

Notes: on the only sample map (`lettore`) no symbol has `exported: false` (the generator seems to emit only exported symbols and counts the rest in `hiddenSymbols`), so Public only changes nothing there; it will act on maps that carry `exported: false`.

M25 — Peek and Outline (Spec 6, TDD for the pure parts)

* [x] Test + `insights/outline.ts`: `outlineOf` (source order, distinct used-by, empty, 200 cap), `peekRange`, `peekLines`, 6 tests
* [x] Test + `store/peek.ts`: one peek at a time, same one closes, closes on pin or map change, 2 tests
* [x] `panels/Outline.tsx` in Details; `panels/Peek.tsx` floating box; **Peek** on Details connections and File tree relation rows; Esc closes it first
* [x] README, `spec.md`, `docs/architecture.md`
* [x] Milestone review (tests: 209 pass (8 new); security: reads go through the existing confined `read_source_lines`; source and map text rendered as text; no new command or dependency)
* [x] Test + sharded maps (Spec 6 T72, R1): `hasUnloadedShards`; Outline and Details notes, softened Insights sentence; 2 tests (213 pass; security: fixed text only; not seen on screen)

M24 and M25 code commit: `aa1a266`; M25 sharded maps: `b6daa90`; M24 palette text: `9cb9a12`

M25.5 — Source syntax colouring (Spec 6, TDD for the pure parts)

* [x] Test + `model/syntax.ts` (`colourLines`): comments, strings, numbers, keywords for TypeScript/JavaScript and Python; text unchanged; 8 tests (T74, T75)
* [x] Test + `--syn-*` colour variables ≥ 4.5:1 in all four themes, marked lines included; 1 test (T76)
* [x] Coloured lines in the Source tab and Peek (`panels/CodeText.tsx`) (T77)
* [x] README, `spec.md`, `docs/architecture.md` (T78)
* [x] Milestone review (tests: 222 pass (9 new); security: source rendered as text spans, no markup injection; no new command or dependency; a 600 KB single-line string is tested)

M25.5 code commit: `6012939`

M26 — Issues panel (Spec 6, TDD for the pure parts)

* [x] Test + `issues/issues.ts`: cycles with weakest link, against the layers, god files, orphans, unstable packages, untested files, shard and no-links notes, 3,000-file cycle, 16 tests (T16–T19)
* [x] `panels/Issues.tsx`, **Issues** in Explore, **Show in Dependencies** (T20)
* [x] Run on the real maps; orphan counts match an independent count (T21)
* [x] README, `spec.md`, `docs/architecture.md` (T22)
* [x] Milestone review (tests: 238 pass (16 new), `tsc` and build clean; security: map names rendered as text; no new command, dependency or storage)

M27 — Start here (Spec 6, TDD for the pure parts)

* [x] Test + `tour/tour.ts` (`tourSteps`): order, caps, dedupe, skipped groups, empty, fan-in, sentence, 6 tests (T23, T24)
* [x] `panels/Tour.tsx`, **Start here** in Explore, Esc closes it keeping the pin (T25)
* [x] README, `spec.md`, `docs/architecture.md` (T26)
* [x] Milestone review (tests: 244 pass (6 new), `tsc` and build clean, steps checked on four real maps; security: map text rendered as text; no new command, dependency or storage)

M28 — Flow view (Spec 6, TDD for the pure parts)

* [x] Test + `flow/flow.ts`: `flowSteps` (source order, kinds, depth 6, 60 steps, back-edges, determinism, empty), `layoutFlow` (8 lifelines), root rule, no-calls note, 13 tests (T27–T29)
* [x] `flow/Flow.tsx`, view registered with icon, legend, store root and **Make root** (T30)
* [x] The "ordered by where each call first appears" note seen on screen (T31; checked by you)
* [x] README, `spec.md`, `docs/architecture.md` (T32)
* [x] Milestone review (tests: 257 pass (13 new), `tsc` and build clean, walk run on every real map; security: map names rendered as text; no new command, dependency or storage)

M29 — Story, changes-together, Hotspots (Spec 6, TDD for the pure parts)

* [x] Test + `insights/story.ts`: `storyOf`, `coChange`; loader keeps `bulk` and `scannedCommits` (T33–T35)
* [x] `panels/Story.tsx` in Details: **Story**, **Changes together with** (T36)
* [x] Test + `treemap/hotspot.ts` `hotspotScore`; Treemap **Hotspots** radio and legend (T37, T38)
* [x] README, `spec.md`, `docs/architecture.md` (T39)
* [x] Milestone review (tests: 271 pass, `tsc` and build clean, builders run on real maps, slowest 9 ms per file; security: commit subjects and names rendered as text, new fields type-checked by the loader; no new command, dependency or storage)

M30 — Neighbourhood and semantic zoom (Spec 6, TDD for the pure parts)

* [x] Test + `neighbourhood/neighbourhood.ts`: `buildNeighbourhood` (sides, 12 cap, order, Kinds, libraries), `layoutNeighbourhood`, 8 tests (T40, T41)
* [x] `neighbourhood/Neighbourhood.tsx`, view registered with icon, legend and `setView` (T42)
* [x] Test + `zoomLevel`; Component view hides row details below 50 % and rows below 30 % (T43, T44)
* [x] Layout and card sizes unchanged while zooming, and the view seen on screen (T45; checked by you)
* [x] README, `spec.md`, `docs/architecture.md` (T46)
* [x] Milestone review (tests: 282 pass (9 new), `tsc` and build clean; builders run on five real maps, slowest 8 ms; security: map text rendered as text; no new command, dependency or storage)

M35 — Pending checks and fixes (done last)

* [x] M11.5 check on news-hub: moving the pointer lights nothing; a click lights before/after; tab focus lights nothing (checked by you)
* [x] M13.5 check: open a map, restart, it is listed and opens in one click; a deleted file is not listed (checked by you; list also covered by Rust tests)
* [x] M24 check in the real app: Descriptions, Public only, and the new text colours in the four themes (Spec 6 T70, T79)
* [x] M25 check in the real app: Peek with a repo folder set, Outline, Esc (Spec 6 T80)
* [x] M25.5 check in the real app: syntax colours in the Source tab and Peek, four themes (Spec 6 T81)
* [x] M26 check in the real app: Issues panel, row clicks, Show in Dependencies (Spec 6 T83)
* [x] M27 check in the real app: tour card, Previous/Next, Esc, placement (Spec 6 T84)
* [x] M28 check in the real app: Flow view, ordering note, click, Make root (Spec 6 T31, T85)
* [x] M29 check in the real app: Story, Changes together with, Hotspots (Spec 6 T86)
* [x] Insights "never the reverse" with unloaded shards (Spec 6 T73, R1; reproduced by a test, sentence softened)
* [x] Move the Esc doc comment in `store/viewerStore.ts` from `togglePeek` back to `escape` and mention Peek (Spec 6 T82)
* [x] Milestone review (272 tests pass, `tsc` and build clean; security: fixed text, no new input, command or dependency; on-screen checks by you)

Open mismatches (R23–R38): Spec 6 Open Question 8.

M31 — Tests ↔ code (Spec 6, TDD for the pure part)

* [x] Check real maps for `tests` links (none in 19 files; the generator does not create them) (T47)
* [x] Test + `insights/coverage.ts`: `hasTests`, `testedBy`, `testsOf`, 5 tests; Issues' Untested section uses `hasTests` (T48–T50)
* [x] `panels/TestLinks.tsx` in Details (T49)
* [x] README, `spec.md`, `docs/architecture.md` (T51)
* [x] Milestone review (tests: 287 pass (5 new), `tsc` and build clean; run on four real maps with a link added in memory; security: map names rendered as text; no new command, dependency or storage)
* [x] You check **Tested by** / **Tests** in the app (Spec 6 T87)

Next: M32 — Navigation and query bar (T52).
