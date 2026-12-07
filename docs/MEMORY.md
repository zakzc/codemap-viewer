# Project memory

## Specifics

- Two map formats: `codemap/1` and `schemaVersion: 5` (sample in `docs/NewCodemapJson/`, no schema file). Spec: `docs/specs/07-codemap-v5-data/`.
- The GitHub repository is public (checked 2026-12-07): anything pushed is world-readable.
- A schema 5 map is projected into the `codemap/1` model, so views read `LoadedMap` only; the full data is in `manifest.detail`.
- Schema 5 records data flow only partly: hook calls sit on the component, not the effect or state; a prop read is a property of the props' type or an effect's `deps`. Complete flow needs generator changes.

## Decisions

- 2026-12-07: both formats stay supported; views show schema 5 at the same level of detail as before.
- 2026-12-07: all schema 5 data is loaded and typed for later visualizations (exception to "keep only data a shipped feature uses").
- 2026-12-07: a map carries all the information the app needs; `profile-react.json` is not read at run time.
- 2026-12-07: the app version moves to 2.0.0 at the end of the 2.0 work.
- 2026-12-07: the dive shows cards with rows, like the map; a diagram of icon nodes was offered and not chosen.
- 2026-12-07: in the dive, links among the component's own rows go on the left edge, what it uses outside on the right (how you read the drawing).

## Gotchas

- `npm test` globs `src/**/*.test.ts` through the shell: a test two folders deep does not run.
- `mergeDocument` drops a second edge with the same ends and kind: merge edges before it.
- `tsconfig.json` targets ES2020: no `Object.hasOwn`.
- `String()` on a parsed JSON object can throw (`{"toString":1}`): use `JSON.stringify` in error messages.
- Nesting in a map can be arbitrarily deep: walk it with a stack, not recursion (the dive's rows overflowed).
- `ViewControls` radios are all named `mode`: a second copy in the page would join the same group.
- No browser to drive here (the Playwright tool wants Chrome, not installed). To smoke-test a component, render it with Vite's `ssrLoadModule` and take `react` from Node's `require`, not through Vite.
- The Render tree's function and library colours are below 3:1 on Solarized cards (2.97, 2.93); the dive uses lighter ones.
