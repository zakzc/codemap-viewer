# Reading the repo: git history (Spec 7)

Status: Draft · Last updated: 2026-12-04 · Milestones M0–M5 (own numbering, see [progress.md](progress.md))

## Summary

**Goal:** When the repo folder of the open codemap is set, read its git history locally and read-only, and use it to show who changed what, when, how much and how. The map's cut-down `history` is replaced by the real one, and people, activity, diffs and blame are added.

### Scope

| M | Slice |
|---|---|
| M0 | Safe, read-only `git` runner and the log command (Rust) |
| M1 | Parse the full history, follow renames, feed the existing history features; status and Reload |
| M2 | People and ownership: Details, Treemap colours, one-author files, activity sentences |
| M3 | **Activity** view: change over time |
| M4 | Commit details: author, full message, lines per file, diff |
| M5 | Blame in the Source tab |

### Non-goals

- Working state: current branch, uncommitted changes, drift from the map's commit (blame only marks lines that differ from the last commit).
- Reading docs, manifests or files outside git history; TODO, env or full-text scans; parsing code.
- Opening a repo without a codemap; changing the codemap, its format or the generator.
- Network (no fetch, no GitHub/PR/issue data), any write to the repo or the codemap folder, new dependencies (npm or crates).
- Merge commits, other branches than `HEAD`, replaying the map at an older commit, saving history to disk.
- Authors in the Ask Claude brief.

## Requirements

### Common
- **R1** IF the repo folder is not set, `git` is not available, the folder is not a git work tree, it has no commit, git refuses it, or a git call fails or times out, THEN the app SHALL keep working with the map's own history (or none) and show one line naming the operation, the reason and what to do.
- **R2** The app SHALL only read: no file in the repo (including `.git`) is created or changed, and nothing is contacted over the network.
- **R3** WHEN git is run in a repository whose configuration or `.gitattributes` names programs (fsmonitor, external diff, textconv, clean/smudge filters, signature checker, pager), the app SHALL NOT execute them.
- **R4** IF a hash, path or line number sent to a git command is invalid (not 7–40 hex digits; absolute path, `..` or empty path; start < 1), THEN the command SHALL be refused before git runs.
- **R5** Author names, commit messages, paths, diff and source lines SHALL be rendered as text, never as markup. New colours SHALL be CSS variables with text contrast ≥ 4.5:1 in Dark, Light, Solarized and Sepia.

### M0/M1 — History
- **R6** WHEN a map is open and its repo folder is known or gets chosen, the app SHALL read the history of `HEAD` for files under that folder, newest 5,000 non-merge commits (inferred), without blocking the UI.
- **R7** WHILE the history is being read, the sidebar footer SHALL say "Reading git history…" and every view SHALL stay usable with the map's history.
- **R8** WHEN the history has been read, it SHALL replace the map's history in commit search, the commit view, Details (recent commits, Story, Changes together with), Insights, and the Treemap's Changes and Hotspots, also on maps that have no history.
- **R9** WHEN a file was renamed, commits made under its old name SHALL count for its current file.
- **R10** IF a changed path has no file in the loaded map (deleted, ignored, unloaded shard), THEN the commit SHALL still be listed and the path shown as "not in the map".
- **R11** IF the history is capped at 5,000 commits or the clone is shallow, THEN the footer and Story SHALL say how many commits are covered and why.
- **R12** IF no changed path matches any file of the map (all shards loaded), THEN the app SHALL keep the map's history and say "No file of this map appears in this folder's history; check the repo folder."
- **R13** IF some log entries cannot be parsed, THEN they SHALL be skipped and their number shown in the footer.
- **R14** WHEN the user chooses **Reload history** (Maps group), the history SHALL be read again; **Repo folder…** in the same group SHALL choose or change the folder. IF no map is open, THEN both are disabled with a hint.
- **R15** WHEN another map or repo folder is chosen while a read is running, the late result SHALL be discarded.
- **R16** IF the open commit view's commit is not in the new history, THEN it SHALL close; the pinned item, view and lenses SHALL stay.
- **R17** WHEN commits are searched, a commit SHALL match if every word is in its subject or author name.

### M2 — People and ownership
- **R18** WHEN a file, folder, package or the project is pinned and the repo history is read, Details SHALL show **People**: the number of authors, up to 5 authors with commit count, share and last change date, "+N more", and the first and last change dates. A symbol shows its file's.
- **R19** IF one author made every commit touching the item and the repo has 2 or more authors, THEN People SHALL say "Only <name> has changed this."
- **R20** WHEN **Main author**, **Last change** or **Churn** is chosen as Treemap colour, file cells SHALL be coloured by the author with most commits, by age relative to the newest commit, or by lines added plus deleted (bulk commits aside), with a legend and the value in the tooltip. WHILE no repo history is read, these options SHALL be disabled with a tooltip.
- **R21** WHILE no file history exists for a cell, it SHALL be neutral.
- **R22** WHEN the Issues panel is opened and the repo has 2 or more authors, it SHALL list **One-author files**: files with ≥ 5 commits where one author made ≥ 90% of them (inferred thresholds), most commits first. IF the repo has fewer than 2 authors or no repo history, THEN the section is absent.
- **R23** WHEN an item with history is pinned, Insights SHALL add: commits in the 90 days up to the newest commit and in the 90 days before, and how long before the newest commit the item last changed. These sentences SHALL contain no author name.
- **R24** The Ask Claude brief SHALL contain no author name or email (inferred).
- **R25** Author emails SHALL only be used to tell authors apart: never shown, copied or stored (inferred). Names and emails are those git reports with `.mailmap` applied.

### M3 — Activity view
- **R26** WHEN the **Activity** view is shown, it SHALL draw bars over time for the pinned item, or the project if nothing is pinned: commits per period, with lines added and deleted; periods are weeks if the span is ≤ 26 weeks, else months, and empty periods are shown.
- **R27** WHEN a bar is clicked or activated by keyboard, the view SHALL list that period's commits (newest first, 50 at most, "+N more"), its authors and the 5 files changed most; clicking a commit opens the commit view, clicking a file pins it.
- **R28** WHILE history is loading the view SHALL say so; IF there is no repo history, THEN it SHALL say why and offer **Repo folder…**; IF the pinned item has no commit, THEN "No commit in the read history changed this."
- **R29** IF the span needs more than 120 periods (inferred), THEN the newest 120 SHALL be drawn and the view SHALL say how many are left out.

### M4 — Commit details and diff
- **R30** WHEN a commit is open and the repo folder is set, the commit panel SHALL show author, date, the full message and, per file, lines added and deleted ("binary" for binary files).
- **R31** WHEN a file of the commit is expanded, its diff SHALL be shown with added, removed and context lines told apart by sign and colour, including files that were deleted or are not in the map.
- **R32** IF a diff is longer than 2,000 lines, THEN it SHALL be cut and say so; IF it is binary or empty, THEN it SHALL say so; WHILE it loads, "Loading…".
- **R33** IF the commit is unknown to the repo (a map-history commit with a different folder), THEN the panel SHALL keep the file list and show the reason.

### M5 — Blame
- **R34** WHEN **Blame** is switched on in the Source tab, each shown line SHALL get the author, date and short hash of the last commit (`HEAD`) that changed it; clicking it opens that commit.
- **R35** IF a shown line differs from the same line number at `HEAD`, THEN it SHALL read "not in last commit" instead of an author.
- **R36** IF the file is untracked, binary, or blame fails, THEN the source SHALL stay as it is with a one-line reason. Switching item SHALL discard a late blame result.

## Implementation

### Rust (`src-tauri/src/`)

- `git.rs` **(new)**: one runner used by all four reads.
  - Finds `git` like `editor.rs` finds VS Code (`git`, `/usr/bin/git`, `/opt/homebrew/bin/git`, `/usr/local/bin/git`).
  - Always: `--no-pager --no-optional-locks --literal-pathspecs -c core.fsmonitor=false -c log.showSignature=false`; diffs add `--no-ext-diff --no-textconv`; blame adds `--no-textconv` and always names `HEAD` (never reads the working tree, so no filters).
  - Environment: removes `GIT_DIR`, `GIT_WORK_TREE`; sets `GIT_TERMINAL_PROMPT=0`, `GIT_NO_LAZY_FETCH=1`, `GIT_ALLOW_PROTOCOL=` (empty).
  - Timeout 30 s and output cap 32 MiB (std only: drain pipes on threads, poll `try_wait`, kill). Arguments are passed as a list, never through a shell. Paths follow `--`, revisions follow `--end-of-options`.
  - Output is decoded lossily as UTF-8. Errors carry the operation, the first line of stderr and a hint.
- `safe_path.rs`: add a lexical `check_relative(relative)` **(new)** for paths that no longer exist on disk (reuses the component rule of `resolve_inside`).
- `lib.rs`: async commands **(new)**, run off the main thread, repo folder taken from `repo_root(project_key)` only:

| Command | Returns |
|---|---|
| `read_git_log(projectKey)` | `{ text, truncated, shallow }`: `log HEAD --no-merges --topo-order -M --numstat -z --relative`, NUL-delimited format with hash, `%aN`, `%aE`, `%aI`, subject |
| `read_git_commit(projectKey, hash)` | full message |
| `read_git_diff(projectKey, hash, path, oldPath?)` | `{ text, truncated }` for one file |
| `read_git_blame(projectKey, path, start, end)` | `blame --porcelain HEAD`, at most 400 lines |

No change to `capabilities/default.json` or `tauri.conf.json` is expected (app commands, no plugin).

### TypeScript

New pure modules in `src/repo/` **(new folder)**, each with a test:

| File | Content |
|---|---|
| `gitLog.ts` | `parseGitLog(text)`: guards, rename following (walk in log order, map old path → current), skipped count |
| `applyHistory.ts` | `applyRepoHistory(map, history)`: new `LoadedMap` with `manifest.history` (and `scannedCommits`) replaced; path → file node id, else `file:<path>`; keeps the map's `bulk` mark by hash, else `bulk` when > 100 files; the "no file matches" check |
| `repoState.ts` | status transitions, the request key that rejects stale results, footer text |
| `ownership.ts` | `peopleOf`, `mainAuthors`, `lastChanges`, `churn`, `oneAuthorFiles`, `activitySentences` |
| `activity.ts` | `activityOf(history, ids)`: periods, caps, per-period lists; `layoutActivity` |
| `diff.ts` | `parseDiff(text)` |
| `blame.ts` | `parseBlame(text)`, `alignBlame(blame, shownLines, startLine)` |

```ts
export interface FileChange { id: NodeId; path: string; oldPath?: string; added?: number; deleted?: number } // absent counts = binary
export interface RepoCommit extends Commit { author: string; authorKey: string; changes: FileChange[] }
export interface RepoHistory { commits: RepoCommit[]; truncated: boolean; shallow: boolean; skipped: number }
export type RepoHistoryState =
  | { status: "none" }
  | { status: "loading" }
  | { status: "ready"; history: RepoHistory }
  | { status: "error"; message: string };
export interface Person { name: string; commits: number; share: number; last: string }
export interface ActivityPeriod { start: string; commits: string[]; added: number; deleted: number }
export interface DiffLine { kind: "add" | "remove" | "context" | "hunk"; text: string }
export interface BlameLine { line: number; hash: string; author: string; date: string; text: string }
```

`Commit.hash` stays 12 characters, so map and repo commits compare.

### Store and data flow

- `viewerStore.ts`: field `repo: RepoHistoryState`; the map's own history is kept so a failed reload or a changed folder can restore it. `showMap` resets it.
- `App.tsx`: reads the history in an effect keyed on the **project key and repo folder** (not on `map`, which is replaced by shard loads and by applying the history).
- A merged shard re-runs `applyRepoHistory` so new file nodes get their commits.
- Existing consumers keep reading `map.manifest.history`; only People, Treemap colours, Issues, Activity, the commit panel and search by author read `RepoHistory`.

### Changed files

- `tauri/commands.ts` (four wrappers returning `Result`)
- `model/history.ts` (`searchCommits` also matches an author, passed as a lookup by hash)
- `panels/Details.tsx`, new `panels/People.tsx`, `panels/CommitPanel.tsx`, new `panels/Diff.tsx`, `panels/SourcePreview.tsx`, `panels/Search.tsx`, `panels/Story.tsx` (note text)
- `treemap/treemap.ts` (`TreemapColour` adds `"author" | "age" | "churn"`), `treemap/Treemap.tsx`, `model/palette.ts` (`authorColour`, stable per name), `panels/ColourCode.tsx`
- `issues/issues.ts` (`IssueSection.key` adds `"oneAuthor"`), `panels/Issues.tsx`
- `insights/insights.ts` (activity sentences, no names)
- New `activity/Activity.tsx` + `activity.css`; `model/views.ts` (`"activity"`), `sidebar/icons.tsx`, `App.tsx`, `setView` (no reveal: it follows the pin)
- `sidebar/Sidebar.tsx`, `sidebar/layout.ts` (`controlStates`), `canvas/canvas.css` (diff variables per theme)

## Tests

`npm test` (Node runner, pure modules) and `cargo test` in `src-tauri` (temporary repos built with the installed git). Components have no DOM tests here: `npx tsc --noEmit`, `npm run build` and your check in the app.

| Req | Level | File | Asserts |
|---|---|---|---|
| R1 | unit | `git.rs`, `repo/repoState.test.ts` | not a repo, no commit, missing git, timeout and cap give meaningful errors; state keeps map history |
| R2 | integration | `git.rs` | a snapshot of the temp repo is unchanged after all four reads; no protocol allowed |
| R3 | integration | `git.rs` | repo with fsmonitor, textconv, external diff and clean filter writing a marker file: no marker after all reads |
| R4 | unit | `git.rs`, `safe_path.rs` | bad hashes (including `--output=x`), paths and lines refused |
| R5 | unit + manual | `sidebar/contrast.test.ts` | diff variables ≥ 4.5 in all themes; text rendering checked by review |
| R6 | integration + manual | `git.rs` | only `HEAD`, no merges, subfolder scoped and relative, cap flagged; UI not blocked (manual) |
| R7, R14 | unit + manual | `repo/repoState.test.ts`, `sidebar/layout.test.ts` | footer text, enabled states; buttons manual |
| R8 | unit | `repo/applyHistory.test.ts` | history replaced, works from empty, input map untouched; `storyOf` and `commitCounts` see it |
| R9 | unit + integration | `repo/gitLog.test.ts`, `git.rs` | rename chains, rename in a subfolder |
| R10 | unit | `repo/applyHistory.test.ts` | unknown path keeps the commit with id `file:<path>` |
| R11, R13 | unit | `repo/repoState.test.ts`, `repo/gitLog.test.ts` | capped and shallow notes; malformed entries counted; binary, odd characters |
| R12 | unit | `repo/applyHistory.test.ts` | no match → rejected; not claimed while shards are unloaded |
| R15, R16 | unit | `repo/repoState.test.ts` | stale key rejected; missing active commit cleared |
| R17 | unit | `model/history.test.ts` | author or subject words; unchanged without authors |
| R18, R19 | unit | `repo/ownership.test.ts` | shares, order, ties, cap, folder roll-up, symbol → file, single-author repo |
| R20, R21 | unit + manual | `repo/ownership.test.ts`, `treemap/treemap.test.ts` | values, bulk excluded from churn, neutral cells; legend and radios manual |
| R22 | unit | `issues/issues.test.ts` | thresholds, order, absent cases |
| R23, R24 | unit | `repo/ownership.test.ts`, `insights/insights.test.ts` | 90-day windows from newest commit; no name or email in insight lines or `claudeBrief` |
| R25 | unit | `repo/applyHistory.test.ts`, `repo/ownership.test.ts` | email never in `Person` or in the applied map |
| R26, R27, R29 | unit | `repo/activity.test.ts` | week/month switch, gaps, totals, caps, folder roll-up |
| R28 | unit + manual | `repo/activity.test.ts` | empty and no-commit results; view messages manual |
| R30–R32 | unit + integration | `repo/diff.test.ts`, `git.rs` | line kinds, cut, binary, deleted and renamed files |
| R33 | integration + manual | `git.rs` | unknown hash is a clear error; panel manual |
| R34, R35 | unit + integration | `repo/blame.test.ts`, `git.rs` | porcelain parse, repeated hashes, alignment of changed and added lines |
| R36 | integration + manual | `git.rs` | untracked and binary errors; late result manual |

## Constraints for implementation

- Write the test first and see it fail for the expected reason.
- No nested ternaries. Use `if` statements or a named function.
- Preserve graceful behavior on errors and breaking inputs.
- If the code contradicts this spec, stop and update the spec before continuing.
- Do not add behavior or dependencies that are not in this spec.

Project rules that also apply: TypeScript strict, no `any`; keep only data a shipped feature uses; update `spec.md`, `progress.md` and `docs/architecture.md` when a milestone closes, after its test and security review.

## Assumptions & Decisions

| Topic | Source | Statement | Evidence | Risk if wrong |
|---|---|---|---|---|
| Codemap | EXPLICIT | A codemap is still required; the repo adds to it | Clarification answer | — |
| Data | EXPLICIT | Only git history in this spec | Clarification answer | — |
| Git access | EXPLICIT | The system `git`, read-only, no new dependency | Clarification answer | — |
| Repo folder | OBSERVED | Saved per project key on this machine and resolved in Rust | `lib.rs` `repo_root`, `repo_paths.rs` | — |
| Commit data today | OBSERVED | A commit is hash, date, subject, file ids, `bulk`; no author or line counts | `model/types.ts`, `model/loader.ts` | — |
| Spec 6 | OBSERVED | Its OQ 5 said authors need generator changes; this spec gets them from git instead. M31–M33 are unaffected | `docs/specs/05-understanding-improvements/spec.md` | — |
| Root of paths | INFERRED | The repo folder is the folder the map's `node.path` values are relative to | `read_source_lines` joins them to it | A parent folder chosen → nothing matches (R12 says so) |
| Unloaded files | INFERRED | A file id is `file:<path>` | `model/fixtures.ts`; the schema only fixes the prefix. Check on a real map (T9) | Commits miss files of unloaded shards until the shard loads |
| Loading | INFERRED | Read automatically when the folder is known, no button | The folder was chosen by you; reads are harmless | A slow read on a huge repo starts unasked |
| Limits | INFERRED | 5,000 commits, 30 s, 32 MiB, 2,000 diff lines, 120 periods | No repo evidence; named constants | Too small or too slow on large repos |
| Merges | INFERRED | Merge commits are left out | They list no files with `numstat` | Work done only in a merge is missed |
| Bulk | INFERRED | `bulk` = marked by the map, else > 100 files | The generator's rule is unknown | Churn and "biggest commits" skewed |
| Ownership | INFERRED | Ownership = share of commits, not of lines | Cheap and stable; blame per file would be far slower | A many-small-commits author outranks the writer |
| One-author files | INFERRED | ≥ 5 commits and ≥ 90% | Rule of thumb | Noisy or empty list |
| Time | INFERRED | "Recent" and "age" are measured from the newest commit, not today | Same data gives the same picture | An abandoned repo looks active |
| Privacy | INFERRED | Names shown on screen only; no names in the brief; emails never shown | The brief is made to be pasted elsewhere | You may want authors in the brief (OQ 1) |
| Blame | INFERRED | Blame of `HEAD`, matched to the shown lines by number and text | Avoids running filters (R3) | An inserted line marks every line after it "not in last commit" (OQ 2) |

## Pitfalls

- A repository is untrusted input and its config can run programs: every git call goes through the one runner; a new git call needs the R3 test.
- Blame without a revision runs clean filters; `diff` and `show` run textconv and external diff unless told not to.
- A partial clone can fetch from the network while diffing: keep the environment settings of R2 and test them.
- Effects keyed on `map` would loop once the history replaces the map; `App.tsx` already has `map`-keyed effects (repo path, Overview close, recent maps) that will also fire: check Overview does not close when history arrives.
- `showMap` bumps `epoch` and sets `repoPath: null` before the path is read again: reset `repo` there too, and reject results from the old map or folder.
- `mergeShard` builds on the current map: the history must be re-applied from `RepoHistory`, not mapped twice.
- Rename following depends on log order (`--topo-order`), not date order; a path deleted and later reused inherits nothing correctly: its older commits count for the new file.
- `-z --numstat` writes renames as an empty path followed by old and new path; binary files show `-`.
- `--relative` limits the log to the repo folder; paths containing tabs, newlines or non-ASCII must survive (`-z`).
- Large repos: parse once, aggregate per history object (memoised), never per render.
- Single-author repos (likely common here): hide ownership warnings (R19, R22) and expect the Main author colour to be uniform.
- `VIEW_ICONS`, legends and `viewElement` are exhaustive: `"activity"` and the three colours must be added everywhere or `tsc` fails.
- `npm test` globs one level (`src/**/*.test.ts` in the shell): keep tests directly in `src/repo/`.
- `/usr/bin/git` on a Mac without the Command Line Tools opens an install prompt and fails: show it as "git not available".

## Open Questions

None block the work: the spec is written on the recommended default of each.

1. Should the Ask Claude brief be able to include author names, behind an unticked box? (Default: no names, R24.)
2. Should blame follow your uncommitted edits line by line? It needs reading the working tree through git with extra care about filters, or our own line diff. (Default: no, R35.)
3. Working state, docs and manifests, and code text scans were left out. Should any get its own spec next? (Default: later, after M5.)

## Change log

- 2026-12-04: first draft.
