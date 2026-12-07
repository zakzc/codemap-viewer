# Progress: schema 5 codemap

Do one task at a time. Tick it only after its verification passes (for a failing-test task: it fails for the expected reason). Note deviations below.

Spec: [spec.md](spec.md). Before each milestone run the whole suite (`npm test`, `cargo test` in `src-tauri`) and stop if anything fails.

## Progress control

| M | Scope | Status |
|---|---|---|
| M36 | Read and validate schema 5 | Done (2026-12-07); tests pass; commit `cbea1cd` |
| M37 | Project into the app model and open it | Done (2026-12-07); tests pass; commit `e53413f` |
| M38 | UI notes, docs, checks on screen | Done (2026-12-07); tests pass; commit `228f1bd` |

Next: none; all milestones of this spec are done.

## M36: Read and validate schema 5

* [x] M36.1 (R5, R6): types in `src/model/v5Types.ts`, including the typed `meta` of seven kinds. Verify: `npx tsc --noEmit`
* [x] T36.1 (R3, R4): failing tests in `src/model/v5Parse.test.ts` for fatal and per-entry errors. Verify: `node --test src/model/v5Parse.test.ts` fails as expected
* [x] M36.2 (R3, R4): implement `parseV5` in `src/model/v5Parse.ts`. Verify: `node --test src/model/v5Parse.test.ts`
* [x] T36.2 (R5): failing tests on `sample-react-app.json` for counts, kept fields and taxonomy. Verify: `node --test src/model/v5Parse.test.ts` fails as expected
* [x] M36.3 (R5): keep all node, edge, profile and taxonomy data. Verify: `node --test src/model/v5Parse.test.ts`
* [x] T36.3 (R6, R7): failing tests for wrong field types, `colorHint`, kept unknown values, unknown kinds and types. Verify: `node --test src/model/v5Parse.test.ts` fails as expected
* [x] M36.4 (R6, R7): field validation and `warnings` counts. Verify: `node --test src/model/v5Parse.test.ts`
* [x] M36.5: milestone review (tests, security of untrusted input) and commit, with `docs/NewCodemapJson/`. Verify: `npm test && npx tsc --noEmit` (found and fixed: error messages could throw on hostile objects; no new dependencies)

## M37: Project into the app model and open it

* [x] T37.1 (R8, R11): failing tests in `src/model/v5Project.test.ts` for the node table, paths, ranges and cycles. Verify: `node --test src/model/v5Project.test.ts` fails as expected
* [x] M37.1 (R8, R11, R15): `projectV5` nodes and `sourceKind` in `src/model/v5Project.ts`, `types.ts`. Verify: `node --test src/model/v5Project.test.ts`
* [x] T37.2 (R9, R10): failing tests for lifting, merging and the edge table. Verify: `node --test src/model/v5Project.test.ts` fails as expected
* [x] M37.2 (R9, R10): edge projection. Verify: `node --test src/model/v5Project.test.ts`
* [x] T37.3 (R12–R14): failing tests for features, libraries, entry points and `hub`. Verify: `node --test src/model/v5Project.test.ts` fails as expected
* [x] M37.3 (R12–R14): features, project info and tags. Verify: `node --test src/model/v5Project.test.ts`
* [x] T37.4 (R1, R2, R18): failing tests in `src/model/loader.test.ts` and `shards.test.ts`. Verify: `npm test` fails as expected
* [x] M37.4 (R1, R2, R18): format dispatch in `loader.ts`, `detail` kept in the manifest, schema 5 shard rejected in `shards.ts`. Verify: `npm test && npx tsc --noEmit`
* [x] M37.5: milestone review and commit. Verify: `npm test && npm run build` (no new dependencies; derived paths stay confined by the Rust reads; sample run through every view's logic, not yet seen on screen)

## M38: UI notes, docs, checks on screen

* [x] T38.1 (R16): failing test in `src/model/v5Project.test.ts` for the footer note text. Verify: `node --test src/model/v5Project.test.ts` fails as expected
* [x] M38.1 (R16): note function and `src/sidebar/Sidebar.tsx` footer. Verify: `npm test && npx tsc --noEmit`
* [x] T38.2 (R17): failing test in `src/sidebar/layout.test.ts` for the Overview hint. Verify: `node --test src/sidebar/layout.test.ts` fails as expected
* [x] M38.2 (R17): hint in `src/sidebar/layout.ts`. Verify: `node --test src/sidebar/layout.test.ts`
* [x] M38.3 (R15): header kind in `src/panels/Details.tsx`. Verify: `npx tsc --noEmit && npm run build`
* [x] M38.4: describe schema 5 in `README.md`, `docs/architecture.md`, `docs/specs/README.md`, `docs/specs/04-viewer-v2/`. Verify: links open
* [x] M38.5 (R1, R8, R15, R17, R18): you check the sample in every view, Source with a repo folder, and one `codemap/1` map. Verify: you check (closed at your request, 2026-12-07)
* [x] M38.6: milestone review (tests, security) and commit. Verify: `npm test && npm run build && (cd src-tauri && cargo test)` (325 → 328 tests; footer and header text rendered as text only; no new command, storage or dependency)

## Deviations

- M36: T36.3 was written before M36.3, and M36.3 and M36.4 implemented in one pass (same field readers).
- M36: parsing is split into `v5Parse.ts`, `v5Taxonomy.ts` and `v5Fields.ts`; type guards moved to `guards.ts`.
- M37: a folded node's link to its own parent stays (R9), e.g. `onToggle` writes `UserCard` in the sample, so `UserCard` is not a Render tree root. Still open: not decided at M38.
