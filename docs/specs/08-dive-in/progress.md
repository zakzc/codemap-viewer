# Progress: Dive in

Do one task at a time. Tick it only after its verification passes (for a failing-test task: it fails for the expected reason). Note deviations below.

Spec: [spec.md](spec.md). Before each milestone run the whole suite (`npm test`, `cargo test` in `src-tauri`) and stop if anything fails.

## Progress control

| M | Scope | Status |
|---|---|---|
| M39 | Dive model, layout and lines (pure) | Done (2026-12-07); tests pass; commit `c50e0fa` |
| M40 | Eye button and dive view | Done (2026-12-07); tests pass; commit `e4d1042` |
| M41 | Dive further, look, colour by type, docs, your check | In progress (M41.4); code in commits `88e09b7`, `7148a22`, `5a393bc` |

Next: M41, M41.4: your on-screen check (spec Open Questions 1 and 3 await your decision).

## M39: Dive model, layout and lines (pure)

* [x] T39.1 (R8, R9): row tests in `diveModel.test.ts`
* [x] M39.1 (R8–R10): component rows, schema 5 row kinds and icons
* [x] T39.2 (R12–R18): tests for outside cards, links, empty component, highlight
* [x] M39.2 (R12–R18): outside cards and links
* [x] T39.3 (R11, R15): line option tests in `lines.test.ts`
* [x] M39.3 (R11, R15): `LineOptions`
* [x] T39.4 (R12–R14): layout test
* [x] M39.4 (R12–R14): `layoutDive`
* [x] M39.5: review passed; deep nesting overflow found and fixed

## M40: Eye button and dive view

* [x] T40.1 (R1): `canDive` tests in `cards.test.ts`
* [x] M40.1 (R1): `canDive`
* [x] T40.2 (R2, R4–R7): store tests in `dive.test.ts`
* [x] M40.2 (R2, R4–R7): dive state in the store
* [x] M40.3 (R1, R2): eye button and `D` key
* [x] M40.4 (R3, R4, R10, R11, R16–R19): `DiveView` over the canvas
* [x] T40.3 (R8): indent cap test
* [x] M40.6 (R8): indent capped at `MAX_ROW_DEPTH`
* [x] M40.5: review passed: 357 TypeScript and 16 Rust tests; no new command, storage or dependency; not seen on screen

## M41: Dive further, look, colour by type, docs, your check

* [x] T41.1 (R20): failing tests in `src/store/dive.test.ts` for the trail and loops. Verify: `node --test src/store/dive.test.ts` fails as expected
* [x] M41.1 (R3, R20): dive from outside component rows; trail bar. Verify: `npm test && npx tsc --noEmit`
* [x] T41.2 (R21): failing test in `src/sidebar/contrast.test.ts` for the dive colours. Verify: `node --test src/sidebar/contrast.test.ts` fails as expected
* [x] M41.2 (R21): dive background and accented card, per theme. Verify: `node --test src/sidebar/contrast.test.ts && npm run build`
* [x] T41.3 (R22, R23): failing tests in `src/dive/diveTypes.test.ts` for the type of each row and the legend. Verify: `node --test src/dive/diveTypes.test.ts` fails as expected
* [x] M41.6 (R22): `src/dive/diveTypes.ts` and coloured rows in the dive. Verify: `node --test src/dive/diveTypes.test.ts && npx tsc --noEmit`
* [x] T41.4 (R22): failing test in `src/sidebar/contrast.test.ts` for the type colours. Verify: `node --test src/sidebar/contrast.test.ts` fails as expected (passed at once with the chosen colours; seen failing with the Render tree's function colour)
* [x] M41.7 (R22): type colours per theme. Verify: `node --test src/sidebar/contrast.test.ts`
* [x] M41.8 (R23): dive legend in `ColourCode.tsx`, shown over the dive. Verify: `npx tsc --noEmit && npm run build`
* [x] M41.9 (R3): back arrow in the dive bar. Verify: `npx tsc --noEmit && npm run build`
* [x] M41.3: document Dive in (`README.md`, `docs/architecture.md`, `docs/specs/README.md`, `docs/specs/04-viewer-v2/`). Verify: links open
* [x] T41.5 (R24): failing tests in `src/dive/diveModel.test.ts` for the hook arrows. Verify: `node --test src/dive/diveModel.test.ts` fails as expected
* [x] M41.10 (R24): move hook calls to effect and state rows in `src/dive/diveModel.ts`. Verify: `npm test && npm run build`
* [x] T41.6 (R25): failing tests in `src/dive/diveModel.test.ts` for reads of props. Verify: `node --test src/dive/diveModel.test.ts` fails as expected
* [x] M41.11 (R25): reads of parameters in `src/dive/diveModel.ts`. Verify: `npm test`
* [x] T41.7 (R11): left-loop tests in `lines.test.ts` (replacing the right-edge one) and `diveLayout.test.ts`. Verify: `npm test` fails as expected
* [x] M41.12 (R11): left loops in `src/canvas/lines.ts`, room in `diveLayout.ts`. Verify: `npm test && npm run build`
* [~] M41.4 (R2–R6, R10, R11, R16, R19, R21–R25): you check the dive on the sample in the app. Verify: you check (you tried it with `tauri dev` and asked for the arrow changes, M41.10–M41.12, not yet confirmed)
* [x] M41.5: milestone review (tests, security) and commit. Verify: `npm test && npm run build && (cd src-tauri && cargo test)` (374 TypeScript and 16 Rust tests, M41.10–M41.12 included; map names rendered as text; no new command, storage or dependency)

## Deviations

- M39–M41: design changes are in the spec's change log.
- The dive's drawing is checked by type check, build and a markup render of the sample; your on-screen check is M41.4.
