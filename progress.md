# Codemap Viewer — progress

Spec: [spec.md](spec.md) · Source: [docs/spec-3-visualiser.md](docs/spec-3-visualiser.md) · Format: `codemap/1` (see [docs/codemap.schema.json](docs/codemap.schema.json))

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
| M7 | Floating bar, pan/zoom/fit, minimap | Todo |
| M8 | Search (code **and commits**: word → commits → changed files, lit on the map), Details panel (with per-file recent commits), source preview, open in editor | Todo |
| M9 | Features mode, load path, Tools panel | Todo |
| M10 | Shards: lazy loading, rollups, 2,000-row notice, stale-request guards | Todo |

## Doing

- Nothing yet. `spec.md` written 2026-11-26.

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
  - A package whose shard is not loaded has no rows, hence no `+` (lazy shard loading is M10).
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
  - Pan-vs-click (4 px) and ignoring hover while panning wait for pan/zoom (M7). Rows and headers do not re-render selectively yet (whole canvas re-renders on hover); revisit with M10 sizes.
  - Not seen in a real window yet.
- 2026-11-26 — Header click and header band: M6 had moved focus view to double-click/F, so clicking a card no longer focused it. Now a click (or Enter) on a code card header focuses it **and** pins it (`focusCard` in the store); a library header click pins; row click pins; Esc leaves the focus view (else unpins); empty click clears both. Double-click and F removed. Card headers are now a filled band (`--header`, rounded top corners, hover and selected tints; library headers use the amber tint). Spec synced (focus bullets, decision row, OQ 9).
- 2026-11-27 — Spec sync for M8 commit search (no code): `spec.md` Scope, `Commit`/`History` types, Extras row "Commit search", decisions (EXPLICIT request; OBSERVED that `history` is not parsed yet and holds subjects only), OQ 10–12. M8 will add `model/history.ts` (`searchCommits`, `commitFiles`), loader guards for `history`, `activeCommit` in the store, a Commits group in `panels/Search.tsx`, and dimming of everything but the commit's files.
- 2026-11-27 — No unused data in memory (user rule; spec decision row): the loader now drops `changes-with` edges (also no longer counted in the toolbar's edges or as skipped), `metrics.commits` and `meta.lastChanged`. Spec OQ 10 resolved: commit search is subject-only, no generator change. +1 test (59 total).
- 2026-11-27 — Full load-time pruning (user approved the audit): the loader now drops `generator`, `project.root`/`languages`, node `lang`/`hash`, `metrics.children`, `meta` keys other than `lazy`/`conditional`/`category`/`version` (nodes and edges), tags other than `entry`/`hub`, `at` beyond the first location (`CodeEdge.at` is now one location), feature `source` (`seeds`/`commits` were never read), `diagnostics` (type, levels and parsing removed) and `rollups` when the map has no shards. test extended and 1 added (60 total). Kept for planned features: `path`, `range`, `doc`, `note`, `fanIn`/`fanOut`, `at[0]` (M8), `features` (M9), `rollups` with shards (M10). `history` will be parsed in M8 with only `hash`, `date`, `subject`, `files`.

## Notes

- Repo is greenfield: no source, no `docs/ARCHITECTURE.md`.
- Spec 3 targets Spec 2 v0.2; generator is at v1.1 (`changes-with`, `history`, `metrics.commits`). Handling decided in spec OQ 6.
- Sample codemap to test against: `../codemap-generator/docs/examples/lettore.codemap.json`.

## Open questions

See [spec.md](spec.md) §Open Questions (1–12).
