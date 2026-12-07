# Progress: Dive in

Do one task at a time. Tick it only after its verification passes (for a failing-test task: it fails for the expected reason). Note deviations below.

Spec: [spec.md](spec.md). Before each milestone run the whole suite (`npm test`, `cargo test` in `src-tauri`) and stop if anything fails.

## Progress control

| M | Scope | Status |
|---|---|---|
| M39 | Dive model, layout and lines (pure) | Done (2026-12-07); tests pass; commit `c50e0fa` |
| M40 | Eye button and dive view | Done (2026-12-07); tests pass |
| M41 | Dive further, look, docs, your check | Not started |

Next: M41, T41.1.

## M39: Dive model, layout and lines (pure)

* [x] T39.1 (R8, R9): failing tests in `src/dive/diveModel.test.ts` for the component card's rows. Verify: `node --test src/dive/diveModel.test.ts` fails as expected
* [x] M39.1 (R8, R9, R10): rows in `src/dive/diveModel.ts`; schema 5 row kinds and icons in `cards.ts`, `Row.tsx`. Verify: `node --test src/dive/diveModel.test.ts && npx tsc --noEmit`
* [x] T39.2 (R12–R18): failing tests for outside cards, links, empty component and highlight. Verify: `node --test src/dive/diveModel.test.ts` fails as expected
* [x] M39.2 (R12–R18): outside cards and links; export `projectEdges` from `src/model/v5Project.ts`. Verify: `npm test`
* [x] T39.3 (R11, R15): failing tests in `src/canvas/lines.test.ts` for the two options and unchanged defaults. Verify: `node --test src/canvas/lines.test.ts` fails as expected
* [x] M39.3 (R11, R15): options in `src/canvas/lines.ts`. Verify: `node --test src/canvas/lines.test.ts`
* [x] T39.4 (R12–R14): failing test in `src/dive/diveLayout.test.ts`. Verify: `node --test src/dive/diveLayout.test.ts` fails as expected
* [x] M39.4 (R12–R14): `src/dive/diveLayout.ts`. Verify: `node --test src/dive/diveLayout.test.ts`
* [x] M39.5: milestone review (tests, security) and commit. Verify: `npm test && npm run build` (found and fixed: deep nesting overflowed the stack; names stay plain text; no new dependency)

## M40: Eye button and dive view

* [x] T40.1 (R1): failing test in `src/canvas/cards.test.ts` for `canDive`. Verify: `node --test src/canvas/cards.test.ts` fails as expected
* [x] M40.1 (R1): `canDive` in `src/canvas/cards.ts`. Verify: `node --test src/canvas/cards.test.ts`
* [x] T40.2 (R2, R4–R7): failing tests in `src/store/dive.test.ts`. Verify: `node --test src/store/dive.test.ts` fails as expected
* [x] M40.2 (R2, R4–R7): `src/store/dive.ts` and `viewerStore.ts`. Verify: `npm test && npx tsc --noEmit`
* [x] M40.3 (R1, R2): eye button and `D` key in `Row.tsx`, `Card.tsx`, `interaction.ts`, `canvas.css`. Verify: `npx tsc --noEmit && npm run build`
* [x] M40.4 (R3, R4, R10, R11, R16–R19): `src/dive/DiveView.tsx` over `Canvas` in `App.tsx`. Verify: `npx tsc --noEmit && npm run build`
* [x] T40.3 (R8): failing test in `src/dive/diveModel.test.ts` for the indent cap. Verify: `node --test src/dive/diveModel.test.ts` fails as expected
* [x] M40.6 (R8): cap the depth in `src/dive/diveModel.ts` at `MAX_ROW_DEPTH`. Verify: `node --test src/dive/diveModel.test.ts`
* [x] M40.5: milestone review (tests, security) and commit. Verify: `npm test && npm run build && (cd src-tauri && cargo test)` (names rendered as text; no new command, storage or dependency; not yet seen on screen)

## M41: Dive further, look, docs, your check

* [ ] T41.1 (R20): failing tests in `src/store/dive.test.ts` for the trail and loops. Verify: `node --test src/store/dive.test.ts` fails as expected
* [ ] M41.1 (R3, R20): dive from outside component rows; trail bar. Verify: `npm test && npx tsc --noEmit`
* [ ] T41.2 (R21): failing test in `src/sidebar/contrast.test.ts` for the dive colours. Verify: `node --test src/sidebar/contrast.test.ts` fails as expected
* [ ] M41.2 (R21): dive background and accented card, per theme. Verify: `node --test src/sidebar/contrast.test.ts && npm run build`
* [ ] M41.3: document Dive in (`README.md`, `docs/architecture.md`, `docs/specs/README.md`, `docs/specs/04-viewer-v2/`). Verify: links open
* [ ] M41.4 (R2–R6, R10, R16, R19, R21): you check the dive on the sample in the app. Verify: you check
* [ ] M41.5: milestone review (tests, security) and commit. Verify: `npm test && npm run build && (cd src-tauri && cargo test)`

## Deviations

- M39: inner hooks are rows and inner classes are not (spec R8, R9 were silent).
- M39: the R17 message is in the model; M40.4 draws it and gives the card room for it.
- M40: the view is checked by type check, build and a markup render of the sample only; your on-screen check is M41.4.
