# Version 2.0, step 1: the schema 5 codemap

Status: Approved · Last updated: 2026-12-07 · Milestones: M36–M38 ([progress.md](progress.md))

## Summary

- **Goal:** the app opens the new codemap JSON (`schemaVersion: 5`) in today's views, and keeps all of its richer data, typed, for the visualizations that come later. `codemap/1` maps keep working.
- **Input samples:** [sample-react-app.json](../../NewCodemapJson/sample-react-app.json) (a map) and [profile-react.json](../../NewCodemapJson/profile-react.json) (describes the kinds, edge types and fields a React map may hold).
- **Builds on:** [04-viewer-v2](../04-viewer-v2/spec.md) (the product today). The architecture doc agrees with the code read for this spec.

### Scope

- Detect, read and validate a single-file schema 5 map.
- Convert it into the app's current model, at the level of detail shown today.
- Keep the full schema 5 data (all nodes, all edges, taxonomy) in memory.
- Small UI changes so nothing is mislabelled or silently missing.

### Non-goals

- Any new view or visualization (roles, effects, importance, state or route flows, the profile's `views`).
- Reading `profile-react.json` at run time, or running its detection and extraction rules: a map carries all the information the app needs.
- Changing the codemap generator; git history, shards or an overview for schema 5 maps.
- Removing `codemap/1`; changing the app's version number (it moves to 2.0.0 at the end of the 2.0 work).
- Other schema versions, and links between several maps (`matchesEndpoint`).

## Requirements

### Reading

- `R1`: WHEN the opened file has `schemaVersion: 5`, the app SHALL load it as a schema 5 map; WHEN it has `format: "codemap/1"`, the app SHALL load it as today.
- `R2`: IF the file has neither, or another `schemaVersion`, THEN the app SHALL show an error naming what it found and the two supported formats.
- `R3`: IF `nodes` or `edges` is not an object, `meta.name` is missing, or `root` is not a node in the file, THEN the app SHALL not open the map and SHALL say which of these failed.
- `R4`: IF a node or edge is malformed (missing `id`, `kind`/`type` or `name`/`from`/`to`; key differs from `id`) or an edge end is not in `nodes`, THEN the app SHALL drop that entry, count it, and load the rest.
- `R5`: WHEN a schema 5 map loads, the app SHALL keep every valid node, edge and the taxonomy with their schema 5 data: kind, parent, file, order, range with columns, `meta`, `effects`, `effectsTransitive`, `metrics`, `role` with signals, `features`, `featuresTransitive`, `importance`, edge confidence, location and `meta`, and `profiles`.
- `R6`: IF an optional field, or a typed `meta` field of a component, hook, effect, state, context, route or endpointRef, has a wrong type, THEN the app SHALL drop only that field and count it. A `colorHint` that is not `#rrggbb` counts as wrong. A string value the app does not know (e.g. a new `routeKind`) SHALL be kept.
- `R7`: IF a node kind or edge type is not in the tables below, THEN the app SHALL keep it in the data, treat the node as folded and not draw the edge, and count it.

### Showing it in today's views

- `R8`: WHEN a schema 5 map loads, the views SHALL show exactly the node kinds marked "shown" in the node table; every other node SHALL be folded into its nearest shown ancestor. IF a node's parents do not lead to `root` (missing parent or cycle), THEN it SHALL hang under `root` and count as a dropped field. (inferred: which kinds are declarations)
- `R9`: WHEN an end of a link is folded, the link SHALL move to the nearest shown ancestor; links that then join a node to itself SHALL be dropped; links with the same ends and kind SHALL merge (counts add, weakest confidence, first location). (inferred)
- `R10`: Edge types SHALL appear under the app's link kinds as in the edge table. (inferred)
- `R11`: WHEN a schema 5 map loads, file and folder rows SHALL carry repo-relative paths (the id without the `<root>/` prefix), lines of code and line ranges, so search, language colours, Treemap, Source, Peek and Open in editor work. (inferred)
- `R12`: WHEN a schema 5 map loads, the Features menu SHALL list the taxonomy features that have at least one member: a shown node is `core` if it or something folded into it has the feature in `features`, else `support` if only in `featuresTransitive`. (inferred)
- `R13`: WHEN a schema 5 map loads, Tools and Include Libraries SHALL list one library per external package, grouped by its `meta.category`, with its version.
- `R14`: WHEN a schema 5 map loads, components that a route points to (`routesTo`) SHALL be the entry points, and a node with `importance.reasons` containing `high-fan-in` SHALL show the `hub` badge. (inferred)
- `R15`: WHEN the clicked node's schema 5 kind differs from the app's kind, the Details header SHALL show the schema 5 kind (e.g. `context`, not `store`).
- `R16`: IF entries, fields or unknown kinds were dropped or not shown (R4, R6, R7), THEN the sidebar footer SHALL give each count; with none, it SHALL show no such note.
- `R17`: WHILE a schema 5 map is open, Overview and the history features SHALL be disabled or hidden as for any map without that data, and the Overview hint SHALL not tell the user to regenerate the map.
- `R18`: WHEN a `codemap/1` map is opened, the app SHALL behave as before this spec.

### Node table

| Schema 5 kind | App kind |
|---|---|
| `repo` | `project` (shown) |
| `directory`, `file`, `component`, `hook`, `function`, `class`, `route` | same name (shown) |
| `interface` | `type` (shown) |
| `slice`, `context` | `store` (shown) |
| `action`, `reducer`, `selector` | `function` (shown) |
| `endpointRef` | `endpoint` (shown) |
| `external` whose parent is `root` (a package) | `external` (shown) |
| `external` under a package (a symbol) | folded |
| `import`, `parameter`, `variable`, `property`, `field`, `method`, `scope`, `effect`, `state`, `styleRule`, `styleToken` | folded |

On the sample this gives 38 shown nodes out of 89.

### Edge table

| Schema 5 type | App link kind |
|---|---|
| `imports`, `calls`, `reads`, `writes`, `renders`, `requests`, `extends`, `tests`, `spawns`, `configures` | same name |
| `lazyLoads` | `renders`, marked lazy |
| `routesTo` | `routes` |
| `triggers`, `listens`, `dispatches` | `calls` |
| `usesHook`, `usesStyle`, `usesToken`, `consumes`, `provides`, `selects`, `handles`, `instantiates`, `typeOf`, `returns`, `loads` | `uses` |
| `resolvesTo`, `nestedIn`, `matchesEndpoint` | not drawn (kept in data) |

A `renders` edge with `meta.condition` is marked conditional. `meta.count` is the count; `loc.file` and `loc.range.startLine` are the location.

## Implementation

### Files

| File | Change |
|---|---|
| `src/model/v5Types.ts` (new) | Schema 5 types |
| `src/model/guards.ts` (new) | Type guards moved out of `loader.ts`, shared by both parsers |
| `src/model/v5Fields.ts`, `src/model/v5Taxonomy.ts` (new) | Counting field reader; taxonomy parsing |
| `src/model/v5Parse.ts` (new) | `parseV5(raw: unknown): Result<{ detail: V5Detail; skipped: number }>` (R2–R7) |
| `src/model/v5Project.ts` (new) | `projectV5(parsed: ParsedV5): ParsedDocument` (R8–R14) and `warningNotes(detail)` (R16), pure |
| `src/model/loader.ts` | `parseDocument` picks the path by `format` / `schemaVersion` (R1, R2) |
| `src/model/indexes.ts` | `ancestorsOf` exported, for the projection |
| `src/model/fixtures.ts` | `v5Doc`, `v5Sample` test maps |
| `src/model/types.ts` | `CodemapDocument.detail?: V5Detail`; `CodeNode.sourceKind?: string` |
| `src/model/shards.ts` | A shard file that is schema 5 is an error (R18) |
| `src/model/plural.ts` (new) | One `plural` for `insights.ts`, `issues.ts` and the footer notes |
| `src/sidebar/Sidebar.tsx`, `src/sidebar/layout.ts` | Footer counts (R16), Overview hint (R17) |
| `src/panels/Details.tsx` | Header kind (R15) |
| `README.md`, `docs/architecture.md`, `docs/specs/README.md` | Describe the second format |

Views, highlight, layout, store and Rust do not change: they keep reading `LoadedMap`.

### Types

```ts
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface V5Range { startLine: number; startCol: number; endLine: number; endCol: number }

export interface V5Node {
  id: NodeId;
  kind: string;            // known kinds are listed in a const array; others are kept (R7)
  name: string;
  parent: NodeId | null;
  file?: NodeId;
  order?: number;
  range?: V5Range;
  meta: Record<string, JsonValue>;
  effects: string[];
  effectsTransitive: string[];
  metrics?: { callers?: number; callees?: number };
  role?: { primary: string; secondary: string[]; confidence: number; source: string; signals: { type: string; detail: string; ref?: string }[] };
  features: { id: string; confidence: number; source: string; evidence?: string }[];
  featuresTransitive: string[];
  importance?: { key: boolean; reasons: string[] };
}

export interface V5Edge {
  id: string;
  type: string;
  from: NodeId;
  to: NodeId;
  confidence?: string;     // kept as written (R6); the projection maps it
  loc?: { file: NodeId; range: V5Range };
  meta: Record<string, JsonValue>;
}
```

`V5Detail` holds `root`, `profiles`, `meta`, `taxonomy`, `nodes: Map<NodeId, V5Node>`, `edges: V5Edge[]` and `warnings: { unknownKinds: number; unknownEdges: number; invalidFields: number }`. `taxonomy` types `roles`, `rolePrecedence`, `roleInheritance`, `effects`, `importanceReasons`, `triggers`, `features`, `flow` and `featureSearch` as in the sample; the `detect` rules stay `Record<string, JsonValue>`.

The kinds component, hook, effect, state, context, route and endpointRef also get a typed `meta`: `V5Meta<K>` is derived from the `V5_META_FIELDS` table and `isV5Kind` narrows a node to it. The fields are written from `profile-react.json` as a reference; enum fields are typed as `string`, so the map decides the values (R6).

### Data flow

```
text → parseDocument ─┬─ codemap/1 → (unchanged) ─────────────────┐
                      └─ schema 5 → parseV5 → projectV5 ──────────┴→ ParsedDocument → mergeDocument → LoadedMap
                                       └─ V5Detail → manifest.detail
```

The projection fills `project` (`name` from `meta.name`, `entrypoints` per R14), `nodes`, `edges` and `features`, and leaves `tools`, `rollups`, `shards`, `history` empty and `notes` undefined. Nodes are added in `order` within their parent.

## Tests

Existing setup: `npm test` (Node's runner, pure modules). Tests that use the real sample read it from `docs/NewCodemapJson/`.

| Req | Level | File | Asserts |
|---|---|---|---|
| R1, R2 | unit | `src/model/loader.test.ts` | each format takes its path; error text for neither and for `schemaVersion: 4` |
| R3, R4 | unit | `src/model/v5Parse.test.ts` (new) | each fatal case; each bad entry dropped and counted |
| R5 | unit | `v5Parse.test.ts` | sample: 89 nodes, 91 edges, 0 skipped; every node and edge keeps every field; meta, profiles and taxonomy kept |
| R6, R7 | unit | `v5Parse.test.ts` | bad field removed alone; unknown string value, kind and type kept; kind and type counted |
| R8 | unit | `src/model/v5Project.test.ts` (new) | table row by row; sample gives 38 nodes; every parent exists; parent cycle ends |
| R9, R10 | unit | `v5Project.test.ts` | lifting, self-loop drop, merge; each edge table row |
| R11 | unit | `v5Project.test.ts` | paths, `loc`, ranges, edge location |
| R12–R14 | unit | `v5Project.test.ts` | feature members and roles; five libraries with category and version; entry points and `hub` |
| R15, R16, R17 | unit | `src/model/v5Project.test.ts`, `src/sidebar/layout.test.ts` | `sourceKind` set; footer note text; Overview hint. Header and footer drawing: you check |
| R18 | unit | existing suite, `src/model/shards.test.ts` | existing tests unchanged and passing; schema 5 shard rejected |
| R1, R8 | manual | (app) | you open the sample and go through every view |

## Constraints for implementation

- Write the test first and see it fail for the expected reason.
- No nested ternaries. Use `if` statements or a named function.
- Preserve graceful behavior on errors and breaking inputs.
- If the code contradicts this spec, stop and update the spec before continuing.
- Do not add behavior or dependencies that are not in this spec.

## Assumptions & Decisions

| Topic | Source | Statement | Evidence | Risk if wrong |
|---|---|---|---|---|
| Old format | EXPLICIT | Both formats open | your answer | — |
| Level of detail | EXPLICIT | Views stay at today's level; finer nodes are kept and their links lifted | your answer | — |
| Unused data | EXPLICIT | All schema 5 data is loaded and typed now, an exception to "keep only data a shipped feature uses" for this format only | your answer; `docs/architecture.md` §Conventions | memory use on big maps |
| Node table | INFERRED | `method`, `state`, `effect`, `styleRule`, `styleToken` and `variable` fold; `context`, `slice` show as stores | the app has no such kinds (`src/model/types.ts`) | class methods and style rules are not visible until a later spec |
| Edge table | INFERRED | `triggers`, `listens`, `dispatches` count as calls | `taxonomy.flow.followEdges` follows them like calls | Flow view shows links you do not see as calls |
| Paths | INFERRED | A node's path is its file id minus `<root>/`, and the repo folder is that root | sample ids; no `path` field | Source, Peek and editor find no file |
| Features | INFERRED | Direct feature = `core`, transitive only = `support` | schema 5 has no member roles; `src/model/types.ts` `FEATURE_ROLES` | tour and feature panel order differ from expectation |
| Entry points | INFERRED | Route targets are the entry points | `taxonomy.flow.entryKinds: ["route"]` | wrong Render tree roots, wrong orphans |
| Profile file | EXPLICIT | The map has all the necessary information; the app never needs the profile file. Where the map has no field (paths, entry points, feature roles), the app derives it | your answer; the sample's taxonomy holds every `taxonomyAdditions` entry of the profile | — |
| Version number | EXPLICIT | Moves to 2.0.0 at the end of the 2.0 work, not in this spec | your answer | — |
| One sample | INFERRED | The core schema 5 has no schema file; kinds and fields come from the sample and the React profile | `docs/NewCodemapJson/` | real maps trigger R7 counts or lose fields |

## Pitfalls

- `mergeDocument` (`shards.ts`) silently ignores a second edge with the same ends and kind: merge in `projectV5`, or counts are lost.
- `resolveLines` treats a missing confidence as `exact`: map an unrecognised value to `heuristic`.
- `npm test` is `node --test src/**/*.test.ts`, expanded by the shell: a test two folders deep would not run. Keep new files directly in `src/model/`.
- Schema 5 ids hold `#`, `/`, `@`, `>`, `:` and spaces: do not split them except to strip the root prefix, and never build CSS selectors from them.
- Parent chains and `via`/`ref` fields come from outside: walk them with a visited set.
- Id-keyed objects: iterate with `Object.entries` into a `Map`, so keys such as `__proto__` cannot touch prototypes.
- There is no `package` kind, so the Dependencies **Package** level and the unstable-packages issue have nothing to show.
- Files with no `tests` edges must not be reported as untested (`hasTests` already guards this).
- No sharding in schema 5: the sample is about 800 bytes a node, so a large repo means a large file read at once.
- `meta` strings are untrusted text: render as text only.

## Open Questions

1. R9 keeps a link from an item to its own parent when it comes from folded state: in the sample `onToggle` writes `UserCard`, so `UserCard` is not a Render tree root. Drop links whose target was folded into a container of the source (recommended; the reducer and selector links to their slice stay), or keep them?
2. A `parent` of the wrong type is counted twice in the footer (as a wrong field, R6, and as parents not leading to `root`, R8). Recommended: fix the code to count it once.

## Change log

- 2026-12-07: Open Questions answered and removed: maps are self-contained (R6 no longer checks the profile's enums); version 2.0.0 comes at the end of the 2.0 work.
- 2026-12-07: Approved. Edge `confidence` typed as `string`, to agree with R6.
- 2026-12-07 (M37): R8 says what happens to a node whose parents do not lead to `root`.
- 2026-12-07 (consolidation of M38): Implementation and Tests brought in line with the code; Open Questions 1–2 added.
