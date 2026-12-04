Do one task at a time. Tick it only after its verification passes (for a failing-test task: it fails for the expected reason). Note deviations below.

Spec: [spec.md](spec.md). Before each milestone run the whole suite (`npm test`, `cargo test` in `src-tauri`) and stop if anything fails. Cargo commands run in `src-tauri`.

## M0: Safe git reads

* [ ] T1 (R4): failing tests for `check_relative` and for hash and line validation in `src-tauri/src/safe_path.rs`, `git.rs`. Verify: `cargo test`
* [ ] T2 (R4): implement the validation. Verify: `cargo test`
* [ ] T3 (R1, R2, R3): failing tests in `git.rs` on temporary repos (errors, repo unchanged, marker file never written). Verify: `cargo test`
* [ ] T4 (R1, R2, R3): implement the `git.rs` runner (fixed flags, environment, timeout, output cap). Verify: `cargo test`
* [ ] T5 (R6, R9): failing tests for the log read (only `HEAD`, no merges, subfolder, renames, cap, shallow). Verify: `cargo test`
* [ ] T6 (R6): implement the log read, async `read_git_log` in `lib.rs`, wrapper in `src/tauri/commands.ts`. Verify: `cargo test && npx tsc --noEmit`
* [ ] T7: milestone review (tests, security of the runner). Verify: `cargo test`

## M1: Full history in the app

* [ ] T8 (R9, R13): failing tests in `src/repo/gitLog.test.ts`. Verify: `node --test src/repo/gitLog.test.ts`
* [ ] T9 (R10): check on a real map that file ids are `file:<path>` and `node.path` matches git paths; record the result here. Verify: script prints counts and a sample
* [ ] T10 (R9, R13): implement `src/repo/gitLog.ts`. Verify: `node --test src/repo/gitLog.test.ts`
* [ ] T11 (R8, R10, R12, R25): failing tests in `src/repo/applyHistory.test.ts`. Verify: `node --test src/repo/applyHistory.test.ts`
* [ ] T12 (R8, R10, R12, R25): implement `src/repo/applyHistory.ts`. Verify: same
* [ ] T13 (R1, R7, R11, R15, R16): failing tests in `src/repo/repoState.test.ts`. Verify: `node --test src/repo/repoState.test.ts`
* [ ] T14 (R1, R6–R8, R11, R15, R16): implement `repoState.ts`, store field, loading effect, re-apply after shard merge, footer and Story notes. Verify: `node --test src/repo/repoState.test.ts && npx tsc --noEmit`
* [ ] T15 (R14): failing test in `src/sidebar/layout.test.ts`, then **Reload history** and **Repo folder…**. Verify: `node --test src/sidebar/layout.test.ts && npx tsc --noEmit`
* [ ] T16 (R17): failing test in `src/model/history.test.ts`, then author search in `history.ts` and `panels/Search.tsx`. Verify: `node --test src/model/history.test.ts && npx tsc --noEmit`
* [ ] T17 (R6–R8, R14): you check loading, Reload, a wrong folder and Overview staying open. Verify: you check
* [ ] T18: milestone review and doc sync. Verify: `npm test && npm run build`

## M2: People and ownership

* [ ] T19 (R18–R21, R23, R25): failing tests in `src/repo/ownership.test.ts`. Verify: `node --test src/repo/ownership.test.ts`
* [ ] T20 (R18–R21, R23, R25): implement `src/repo/ownership.ts`. Verify: same
* [ ] T21 (R5, R18, R19): `panels/People.tsx` in Details. Verify: `npx tsc --noEmit && npm run build`
* [ ] T22 (R20, R21): failing test in `src/treemap/treemap.test.ts`, then the three colours, `authorColour`, radios and legend. Verify: `node --test src/treemap/treemap.test.ts && npx tsc --noEmit`
* [ ] T23 (R22): failing test in `src/issues/issues.test.ts`, then **One-author files**. Verify: `node --test src/issues/issues.test.ts && npx tsc --noEmit`
* [ ] T24 (R23, R24): failing tests in `src/insights/insights.test.ts`, then activity sentences. Verify: `node --test src/insights/insights.test.ts`
* [ ] T25 (R18–R23): you check People, Treemap colours, Issues and Insights. Verify: you check
* [ ] T26: milestone review (incl. no names or emails leaving the screen) and doc sync. Verify: `npm test && npm run build`

## M3: Activity view

* [ ] T27 (R26–R29): failing tests in `src/repo/activity.test.ts`. Verify: `node --test src/repo/activity.test.ts`
* [ ] T28 (R26–R29): implement `src/repo/activity.ts`. Verify: same
* [ ] T29 (R26–R29): `src/activity/Activity.tsx`, register `"activity"` (views, icons, `App.tsx`, legend, `setView`). Verify: `npx tsc --noEmit && npm run build`
* [ ] T30 (R26–R29): you check the view, keyboard use and the four themes. Verify: you check
* [ ] T31: milestone review and doc sync. Verify: `npm test && npm run build`

## M4: Commit details and diff

* [ ] T32 (R30–R33): failing tests for the message and diff reads in `git.rs` (deleted, renamed, binary, unknown hash, cut, R3 marker). Verify: `cargo test`
* [ ] T33 (R30–R33): implement `read_git_commit`, `read_git_diff` and wrappers. Verify: `cargo test && npx tsc --noEmit`
* [ ] T34 (R31, R32): failing tests in `src/repo/diff.test.ts`. Verify: `node --test src/repo/diff.test.ts`
* [ ] T35 (R31, R32): implement `src/repo/diff.ts`. Verify: same
* [ ] T36 (R5): failing contrast test for the diff variables, then add them per theme. Verify: `node --test src/sidebar/contrast.test.ts`
* [ ] T37 (R30–R33): commit panel and `panels/Diff.tsx`, late results discarded. Verify: `npx tsc --noEmit && npm run build`
* [ ] T38 (R30–R33): you check commits and diffs. Verify: you check
* [ ] T39: milestone review and doc sync. Verify: `npm test && npm run build`

## M5: Blame

* [ ] T40 (R34, R36): failing tests for the blame read in `git.rs` (untracked, binary, 400 lines, clean filter never run). Verify: `cargo test`
* [ ] T41 (R34, R36): implement `read_git_blame` and wrapper. Verify: `cargo test && npx tsc --noEmit`
* [ ] T42 (R34, R35): failing tests in `src/repo/blame.test.ts`. Verify: `node --test src/repo/blame.test.ts`
* [ ] T43 (R34, R35): implement `src/repo/blame.ts`. Verify: same
* [ ] T44 (R34–R36): **Blame** switch in `panels/SourcePreview.tsx`. Verify: `npx tsc --noEmit && npm run build`
* [ ] T45 (R34–R36): you check blame on committed, edited and untracked files. Verify: you check
* [ ] T46: milestone review and doc sync (`README.md`, `spec.md`, `docs/architecture.md`). Verify: `npm test && npm run build && cargo test`

## Deviations

None yet.
