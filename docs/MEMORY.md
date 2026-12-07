# Project memory

## Specifics

- Two map formats: `codemap/1` and `schemaVersion: 5` (sample in `docs/NewCodemapJson/`, no schema file). Spec: `docs/specs/07-codemap-v5-data/`.
- The GitHub repository is public (checked 2026-12-07): anything pushed is world-readable.
- A schema 5 map is projected into the `codemap/1` model, so views read `LoadedMap` only; the full data is in `manifest.detail`.

## Decisions

- 2026-12-07: both formats stay supported; views show schema 5 at the same level of detail as before.
- 2026-12-07: all schema 5 data is loaded and typed for later visualizations (exception to "keep only data a shipped feature uses").
- 2026-12-07: a map carries all the information the app needs; `profile-react.json` is not read at run time.
- 2026-12-07: the app version moves to 2.0.0 at the end of the 2.0 work.

## Gotchas

- `npm test` globs `src/**/*.test.ts` through the shell: a test two folders deep does not run.
- `mergeDocument` drops a second edge with the same ends and kind: merge edges before it.
- `tsconfig.json` targets ES2020: no `Object.hasOwn`.
- `String()` on a parsed JSON object can throw (`{"toString":1}`): use `JSON.stringify` in error messages.
