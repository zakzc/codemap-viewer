# Understanding improvements — progress

Do one task at a time. Tick it only after its verification passes (for a failing-test task: it fails for the expected reason). Note deviations below.

Spec: [spec.md](spec.md) · Starts after M23 · Status markers: `[ ]` not started, `[~]` partial, `[x]` done · Full suite: `npm test` · Types: `npx tsc --noEmit` · Build: `npm run build` (no lint script exists)

## Milestones

| M | Scope | Status |
|---|---|---|
| M24 | Descriptions, public only | Done (2026-12-02); checked by you (M35) |
| M25 | Peek, outline | Done (2026-12-02); checked by you (M35) |
| M25.5 | Source syntax colouring | Done (2026-12-02); checked by you (M35) |
| M26 | Issues panel | Done (2026-12-03); checked by you (M35); commit `a7050c2` |
| M27 | Start here | Done (2026-12-03); checked by you (M35); commit `c536b9a` |
| M28 | Flow view | Done (2026-12-03): checked by you; commit `35e1410` |
| M29 | Story, changes-together, Hotspots | Done (2026-12-03); checked by you (M35); commit `49acc85` |
| M30 | Neighbourhood view, semantic zoom | Done (2026-12-03): built, tests pass; checked by you |
| M31 | Tests ↔ code | Done (2026-12-04): built, tests pass; on-screen check pending (T87) |
| M32 | Back/forward, bookmarks, query bar | Not started |
| M33 | Architecture draft, README | Not started |
| M34 | Compare maps, SVG export, docs listing, generator data | BLOCKED (spec Open Questions 1–5) |
| M35 | Pending checks and fixes | Done (2026-12-03): fixes (T73, T82); checked by you; commit `7e2caa3` |

Open mismatches (R23–R38): Spec 6 Open Question 8.

Next: M32, T52.

## Tasks

M24 — Descriptions and public API

* [x] T1 (R4, R8): failing tests in `src/model/describe.test.ts` (note over doc, first sentence, marker stripping, 120 cut, empty; `isInternal`). Verify: `node --test src/model/describe.test.ts` fails because the module is missing
* [x] T2 (R4, R8): implement `src/model/describe.ts`. Verify: `node --test src/model/describe.test.ts`
* [x] T3 (R5, R8, R9): failing tests in `src/tree/treeRows.test.ts` (row `description`; public-only hides `exported === false`, keeps undefined, keeps the pinned one). Verify: `node --test src/tree/treeRows.test.ts` fails on the new cases
* [x] T4 (R5, R8, R9): implement in `src/tree/treeRows.ts` (`description` on `TreeRow`, `publicOnly` option) and store fields `showDescriptions`, `publicOnly` with guarded `localStorage` (`codemap-viewer.descriptions`, `codemap-viewer.public-only`) in `src/store/viewerStore.ts`. Verify: `node --test src/tree/treeRows.test.ts`
* [x] T5 (R8, R9): failing tests then implementation for cards in `src/canvas/cards.test.ts` / `cards.ts`. Verify: `node --test src/canvas/cards.test.ts`
* [x] T6 (R5, R6, R7): UI: `tree/TreeRowView.tsx`, `chart/TreeChart.tsx` (one clamped line, `NODE_H` unchanged), card/row `title`, CSS. Verify: `npx tsc --noEmit && npm run build`
* [x] T7 (R5, R8): Display-group toggles **Descriptions** and **Public only** in the sidebar; Nested uses the same row builder. Verify: `npx tsc --noEmit && npm test`
* [x] T8 (R1–R3, R5–R9): data-driven script on a real map (rows, counts). Verify: script output (the on-screen part is now T79)
* [x] T9 (—): milestone review (tests, security), sync root `spec.md`, `progress.md`, `docs/architecture.md`. Verify: `npm test`
* [x] T71 (R2): palette text colours readable (4.5:1 all themes; muted 7:1 in Light and Sepia). Verify: `node --test src/sidebar/contrast.test.ts`

M25 — Peek and outline

* [x] T10 (R13, R14, R10): failing tests in `src/insights/outline.test.ts` (`outlineOf` order, `usedBy` distinct sources, none, 200 cap; `peekWindow` clamps). Verify: `node --test src/insights/outline.test.ts` fails
* [x] T11 (R13, R14, R10): implement `src/insights/outline.ts`. Verify: `node --test src/insights/outline.test.ts`
* [x] T12 (R13, R14): `panels/Outline.tsx` in Details (file only). Verify: `npx tsc --noEmit && npm run build`
* [x] T13 (R10–R12): store `peek` (id of the open edge) with Esc first in the order and a request epoch; `panels/Peek.tsx` using `readSourceLines`; **Peek** button in `Details.tsx` connections and `tree/RelationRows.tsx`. Verify: `npx tsc --noEmit && npm run build`
* [x] T14 (R11, R12, R1): failing-then-passing tests for the store rules where pure (close on pin change, one open at a time). Verify: `npm test`
* [x] T15 (—): milestone review and doc sync. Verify: `npm test`
* [x] T72 (R1): sharded maps no longer claim complete incoming counts (Outline and Details notes; Insights warns and says "Nothing loaded so far depends on it."). Verify: `node --test src/model/shards.test.ts src/insights/insights.test.ts`

M25.5 — Source syntax colouring

* [x] T74 (R50–R53): failing tests in `src/model/syntax.test.ts`
* [x] T75 (R50–R53): `src/model/syntax.ts`
* [x] T76 (R54): contrast tests for the syntax variables
* [x] T77 (R50–R52, R54, R55): colour variables, coloured Source tab and Peek (`panels/CodeText.tsx`); on-screen check is T81
* [x] T78 (—): milestone review and doc sync

M26 — Issues panel

* [x] T16 (R16, R24): failing tests for cycles and `weakestLink`
* [x] T17 (R17, R18): failing tests for against-the-layers and god files
* [x] T18 (R19–R21): failing tests for orphans, unstable packages, untested files
* [x] T19 (R15–R21, R23, R24): `src/issues/issues.ts`
* [x] T20 (R15, R22, R23): `panels/Issues.tsx`, Explore entry, **Show in Dependencies**; on-screen check is T83
* [x] T21 (R15–R24): run on the real maps
* [x] T22 (—): milestone review and doc sync

M27 — Start here

* [x] T23 (R25, R26, R28): failing tests in `src/tour/tour.test.ts`
* [x] T24 (R25, R26, R28): `src/tour/tour.ts`
* [x] T25 (R27): `panels/Tour.tsx`, Explore entry, Esc; on-screen check is T84
* [x] T26 (—): milestone review and doc sync

M28 — Flow view

* [x] T27 (R29–R31, R33, R34): failing tests in `src/flow/flow.test.ts` (`flowSteps`: kinds followed, depth 6, 60 steps, `at.line` order, back-edge, determinism, empty cases). Verify: `node --test src/flow/flow.test.ts` fails
* [x] T28 (R29–R31, R33, R34): implement `flowSteps` iteratively. Verify: `node --test src/flow/flow.test.ts`
* [x] T29 (R29, R33): failing then passing tests for `layoutFlow` (≤ 8 lanes, "+N more files", step rows). Verify: same file
* [x] T30 (R29–R33): `flow/Flow.tsx` + `flow.css`; register `"flow"` in `model/views.ts`, `VIEW_ICONS`, `App.tsx`, `ColourCode.tsx`, `setView` reveal; click pins, **Make root**. Verify: `npx tsc --noEmit && npm run build`
* [x] T31 (R30): the "ordered by where each call first appears" note on screen. Verify: you check (the note is in `flow/Flow.tsx`; not seen on screen)
* [x] T32 (—): milestone review and doc sync. Verify: `npm test`

M29 — Story, changes-together, Hotspots

* [x] T33 (R35, R36): failing tests in `src/insights/story.test.ts` (`storyOf`: first/last, counts, biggest 3 without bulk, prefix groups, why-commits, truncated). Verify: `node --test src/insights/story.test.ts` fails
* [x] T34 (R37): failing tests for `coChange` (≥ 3 shared, bulk and > 30 files ignored, "no link" flag, top 5). Verify: same
* [x] T35 (R35–R37): implement `src/insights/story.ts`. Verify: `node --test src/insights/story.test.ts`
* [x] T36 (R35–R37): `panels/Story.tsx` and **Changes together with** in Details. Verify: `npx tsc --noEmit && npm run build`
* [x] T37 (R38): failing tests in `src/treemap/treemap.test.ts` for `hotspotScore` percentile and disabled-without-history. Verify: `node --test src/treemap/treemap.test.ts` fails
* [x] T38 (R38): implement `src/treemap/hotspot.ts`, `TreemapColour` `"hotspots"`, radio, legend. Verify: `node --test src/treemap/treemap.test.ts && npx tsc --noEmit`
* [x] T39 (—): milestone review and doc sync. Verify: `npm test`

M30 — Neighbourhood and semantic zoom

* [x] T40 (R39, R40): failing tests in `src/neighbourhood/neighbourhood.test.ts` (sides, 12 cap, order by count then name, re-centre, empty, Kinds and libraries). Verify: `node --test src/neighbourhood/neighbourhood.test.ts` fails
* [x] T41 (R39, R40): implement `buildNeighbourhood`, `layoutNeighbourhood`. Verify: same, passing
* [x] T42 (R39, R40): `neighbourhood/Neighbourhood.tsx`; register `"neighbourhood"` (views, icons, `App.tsx`, legend, `setView`). Verify: `npx tsc --noEmit && npm run build`
* [x] T43 (R41): failing test for `zoomLevel(k)` in `src/canvas/view.test.ts` (0.5 and 0.3 boundaries). Verify: `node --test src/canvas/view.test.ts` fails
* [x] T44 (R41): implement `zoomLevel`, a class on the canvas and CSS (no size change). Verify: `node --test src/canvas/view.test.ts && npm run build`
* [x] T45 (R41): check that layout and card sizes are unchanged while zooming. Verify: you check
* [x] T46 (—): milestone review and doc sync (282 tests, `tsc` and build clean; builders run on five real maps, slowest 8 ms; security: map text rendered as text, no new command, dependency or storage)

M31 — Tests ↔ code

* [x] T47 (R42, R43): check on a real map that `tests` edges exist and which way they point (resolves the inference). Verify: script prints counts and a sample; record the result in this file (result: 0 `tests` links in 19 map files; the generator has no detector that creates them; direction test → file taken from its specs, see Deviations)
* [x] T48 (R42, R43): failing tests in `src/insights/coverage.test.ts` (descendants count, test file lists what it covers, no edges → nothing, ≤ 10 + "+N more"). Verify: `node --test src/insights/coverage.test.ts` fails
* [x] T49 (R42, R43): implement `src/insights/coverage.ts`; **Tested by** / **Tests** in Details. Verify: `node --test src/insights/coverage.test.ts && npx tsc --noEmit`
* [x] T50 (R21, R43): make sure the Issues "Untested" section uses `hasTests`. Verify: `node --test src/issues/issues.test.ts`
* [x] T51 (—): milestone review and doc sync. Verify: `npm test` (287 tests pass, `tsc` and build clean; security: map names rendered as text, no new command, dependency or storage)
* [ ] T87 (R42, R43): you check **Tested by** / **Tests** in the app (needs a map with a `tests` link). Verify: you check

M32 — Navigation and query bar

* [ ] T52 (R44): failing tests in `src/store/navHistory.test.ts` (push, collapse, truncate forward, cap 50, skip missing, clear). Verify: `node --test src/store/navHistory.test.ts` fails
* [ ] T53 (R44): implement `navHistory.ts`, store wiring, Back/Forward buttons and `[` / `]` keys (not in inputs). Verify: `node --test src/store/navHistory.test.ts && npx tsc --noEmit`
* [ ] T54 (R45): failing tests in `src/store/bookmarks.test.ts` (toggle, cap 50, per project key, throwing storage). Verify: `node --test src/store/bookmarks.test.ts` fails
* [ ] T55 (R45): implement `bookmarks.ts`, star in Details, `panels/Bookmarks.tsx`, sidebar entry (flyout when collapsed). Verify: `node --test src/store/bookmarks.test.ts && npx tsc --noEmit`
* [ ] T56 (R46, R47): failing tests in `src/model/query.test.ts` (each token, combined, case-insensitive names, unknown token, empty value, `tested:` without `tests` edges, 50 cap). Verify: `node --test src/model/query.test.ts` fails
* [ ] T57 (R46, R47): implement `src/model/query.ts` and wire `panels/Search.tsx` (hint line). Verify: `node --test src/model/query.test.ts && npm run build`
* [ ] T58 (—): milestone review and doc sync. Verify: `npm test`

M33 — Architecture draft and README

* [ ] T59 (R48): failing tests in `src/insights/architectureDraft.test.ts` (sections, no absolute path, backticks neutralised, 20,000 cap with note). Verify: `node --test src/insights/architectureDraft.test.ts` fails
* [ ] T60 (R48): implement `architectureDraft`; **Copy architecture draft** in Overview with the clipboard fallback used by `Insights.tsx`. Verify: `node --test src/insights/architectureDraft.test.ts && npm run build`
* [ ] T61 (R49): failing tests in `src/insights/readme.test.ts` (candidate paths for project/package/directory, none for symbols). Verify: `node --test src/insights/readme.test.ts` fails
* [ ] T62 (R49): implement `readmeCandidates`; README block in Details with an epoch guard. Verify: `node --test src/insights/readme.test.ts && npx tsc --noEmit`
* [ ] T63 (—): milestone review and doc sync. Verify: `npm test`

M34 — Blocked (no work until the spec Open Questions are answered)

* [ ] T64 BLOCKED (OQ 1): compare two maps
* [ ] T65 BLOCKED (OQ 2): SVG export and saving the draft (new write command)
* [ ] T66 BLOCKED (OQ 3): list `docs/` and ADR files (new read-only command)
* T67 Removed (syntax highlighting is now M25.5, T74–T78)
* [ ] T68 BLOCKED (OQ 5): generator data (authors, all call sites, data flow)

M35 — Pending checks and fixes (done last)

* [x] T70 (R2): the four themes checked in the real app by you. Verify: you check
* [x] T73 (R1): Insights' "A → B, never the reverse." could be wrong with a shard unloaded (reproduced by a failing test); it now ends "no link back among what is loaded."
* [x] T79 (R2, R5–R9): you check Descriptions, Public only and the four themes in the real app (carried from T8). Verify: you check
* [x] T80 (R10–R14): you check Peek with a repo folder set, Outline and Esc. Verify: you check
* [x] T81 (R50–R55): you check the syntax colours in the Source tab and Peek in the four themes (carried from T77). Verify: you check
* [x] T83 (R15–R23): you check the Issues panel, row clicks and **Show in Dependencies** in the real app. Verify: you check
* [x] T84 (R25–R28): you check the **Start here** card, Previous/Next, Esc and its placement in the real app. Verify: you check
* [x] T85 (R29–R33): you check the **Flow** view, the ordering note, clicking a step and **Make root** in the real app. Verify: you check
* [x] T86 (R35–R38): you check **Story**, **Changes together with** and **Hotspots** in the real app. Verify: you check
* [x] T82 (R12): move the Esc doc comment in `src/store/viewerStore.ts` back to `escape` and mention Peek. Verify: `npx tsc --noEmit`

## Final checks (after each milestone and at the end)

* [ ] T69 (R1–R49): `npx tsc --noEmit`, `npm test`, `npm run build` all clean. Verify: the three commands

## Deviations

M31: built without real data (T47): none of the real maps has a `tests` link and the generator does not create them (`packages/generator/src/detect` has no test detector, although its `spec-1-generator.md` describes one); today only manual links in `codemap.config.json` would. Direction test file → file: `spec-2-codemap-schema.md`. Builders checked on four real maps with one link added in memory.
M35: started before M30–M34 on your request; those stay open.

M26: added a note for maps with no links between files (R1; spec.md R23), found on two of your maps (539 and 196 files, only library edges).
M26: none of your maps in `myMaps` that load has a `tests` edge, so Untested is hidden on all of them and test files show up under Orphans and Against the layers; T47 cannot be verified on them.
M24: where descriptions appear: see spec.md, Assumptions (Descriptions by view).
M24: on the sample map no symbol has `exported: false`, so Public only is a no-op there (T8 found it); R8 is unchanged.
M25: floating Peek box and `store/peek.ts`: see spec.md, Assumptions (Peek placement).
