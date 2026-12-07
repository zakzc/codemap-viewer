# Dive in: see inside a component

Status: Approved · Last updated: 2026-12-07 · Milestones: M39–M41 ([progress.md](progress.md))

## Summary

- **Goal:** an eye button on a component row opens a view of that component's inside: its functions and values, the links between them, and the local items and libraries it connects to. It reads like the map, one level deeper.
- **Builds on:** [07-codemap-v5-data](../07-codemap-v5-data/spec.md) (the full map is kept in `manifest.detail`) and [04-viewer-v2](../04-viewer-v2/spec.md) (Component view). The architecture doc agrees with the code read for this spec.

### Scope

- The eye on component rows of the Component view, for schema 5 maps.
- A "dive" layer over the canvas: cards with rows, links, highlight, pan and zoom, Back.
- Diving from there into a local component.

### Non-goals

- Dive in for `codemap/1` maps (they record nothing inside a component).
- Dive in on hooks, functions, classes or files; the eye in other views.
- A Details panel, source preview, Peek, search, minimap or Kinds filter inside the dive.
- Showing values at run time, or a value's type, initial text or dependencies.
- Changing what the main views show (including 07 Open Question 1).

## Requirements

### Opening and leaving

- `R1`: WHILE a schema 5 map is open, the Component view SHALL show an eye button on every component row, left of where `+` sits, whether or not the row has a `+`; other rows and `codemap/1` maps SHALL show none.
- `R2`: WHEN the eye is clicked, or `D` is pressed on a focused component row (I6), the app SHALL show the dive of that component in place of the canvas, without pinning the row or opening its card.
- `R3`: WHILE diving, a bar at the top SHALL show a back arrow button (named "Back" for screen readers and on hover) and the trail of component names dived through; the arrow SHALL return to the previous visualization: the dive before this one, or the map from the first level.
- `R4`: WHEN Back is clicked on the first level, the app SHALL show the map as it was: same open cards, focus, selection, zoom and position.
- `R5`: WHEN Esc is pressed while diving (after Peek and the tour are closed), the app SHALL first clear the dive's pinned item, and on the next press go back one level.
- `R6`: WHEN the user switches view, opens a map, picks a search result, commit, feature, tool or tour step, or opens Issues, the app SHALL leave the dive (I4).
- `R7`: IF the dived component is not in the open map, THEN the app SHALL show the canvas instead.

### What is inside

- `R8`: The dive SHALL show one card for the component, whose first row is the component itself (the end of the links its body makes), followed by its parameters, state, effects, variables and inner functions, hooks or components, in map order and indented by nesting, up to the three levels the map's rows use (I1).
- `R9`: Anything else inside, such as blocks (e.g. `if@24`), classes and unknown kinds, SHALL not be rows; their links and contents SHALL move to the nearest row above (I1).
- `R10`: Each row SHALL have an icon for its kind, distinct for parameter, state, effect, variable and function, and its accessible name SHALL include the kind.
- `R11`: The dive SHALL draw links between rows of the component card, naming their kind on hover and styled by confidence, as on the map (I7). These links (what it contains and runs, and the data its rows use) SHALL loop along the card's left edge; links to outside items it uses leave from the right.

### What it connects to

- `R12`: Items the component or anything inside it uses SHALL appear on the right, in one card per file (I2).
- `R13`: Library symbols it uses SHALL appear on the right, in one library card per package, whether or not Include Libraries is on (I5).
- `R14`: Items that use the component or anything inside it, and that it does not use, SHALL appear on the left, in one card per file (I2).
- `R15`: Links SHALL point from the user to the used, also for libraries. Links between two outside items, and import bindings, SHALL not appear.
- `R16`: All link kinds SHALL be drawn, whatever the Kinds filter of the map says (I5).
- `R24`: WHEN an effect or state row names the hook that creates it, and the map records a call to that library hook from the row holding it, the dive SHALL draw the link from the effect or state row, one per such row, and not from the holding row (I9). Without such a call no link SHALL be added.
- `R25`: WHEN the map records that something inside reads a property of a component parameter's type, or an effect's dependency list names a parameter (e.g. `props.userId`), the dive SHALL draw a read from that row to the parameter's row, in place of the link to the type (I10). Other uses of parameters are not recorded in the map and SHALL have no link.
- `R17`: IF the component has nothing inside and no links, THEN the dive SHALL show its card with the message "Nothing recorded inside <name>".

### Working inside the dive

- `R18`: WHEN a row is clicked, the dive SHALL light what is before and after it, following the Path/Direct choice, and dim the rest; clicking it again or empty space SHALL clear this. The map's selection SHALL not change.
- `R19`: The dive SHALL pan, zoom and Fit as the canvas does, and SHALL fit the content when it opens.
- `R20`: WHEN the eye of an outside component row is used, the app SHALL dive into that component and add it to the trail; Back SHALL return one level. IF that component is already in the trail, THEN the app SHALL go back to it instead of adding it again.
- `R21`: The dive SHALL look different from the map: its own background, an accented border on the component card, and the trail bar, readable in all four themes.

### Colour by type

- `R22`: Every row in the dive SHALL be coloured by its type, as in the table below (I8), keeping its icon so colour is not the only sign. The map's colours SHALL not change.
- `R23`: WHILE diving, the sidebar's Colour code button SHALL show, over the dive, a legend of the types present in it.

| Type | Rows |
|---|---|
| Component | components |
| React hook | hooks, state and effects, and library symbols named `use…` |
| Function | functions, selectors, actions, reducers |
| Style | style rules and style tokens |
| Value | parameters and variables |
| Store | slices and contexts |
| Library | other library symbols and packages |
| Other | everything else (types, routes, endpoints, files, classes) |

## Implementation

### Files

| File | Change |
|---|---|
| `src/dive/diveModel.ts` (new) | `buildDive(detail, id)`: pure; cards and links, or null if not a component; hook and parameter links moved to the rows that use them (R7–R9, R12–R17, R20, R24, R25) |
| `src/dive/diveLayout.ts` (new) | `layoutDive(cards)`: pure; three columns, no ELK; `LOOP_ROOM` kept free left of the component card (R11–R14) |
| `src/dive/DiveView.tsx`, `dive.css` (new) | The layer: bar, cards, lines, viewport, highlight, legend (R3, R10, R11, R18–R23) |
| `src/store/dive.ts` (new) | Pure state transitions (R2, R4–R7, R20) |
| `src/store/viewerStore.ts` | `dive` field; `diveInto`, `diveBack`, `pinDiveRow`; `escape` and the leaving actions (R5, R6) |
| `src/model/v5Project.ts` | Export `projectEdges` (reused with the dive's own end resolver), `shownKind`, `fileOf`, `byMapOrder` |
| `src/layout/layout.ts` | Export `stackCards`, `boundsOf`, `PADDING` for `diveLayout.ts` |
| `src/canvas/cards.ts` | `RowModel.canDive`; `RowModel.kind` also takes schema 5 kinds |
| `src/canvas/Row.tsx`, `src/sidebar/icons.tsx` | Eye button (the `public` icon, now with a `size`), `D` key, icons for the new kinds; marks move left of the eye |
| `src/canvas/RelationshipLines.tsx` (new) | Lines and arrowheads moved out of `Canvas.tsx`, shared with the dive (R11) |
| `src/canvas/Canvas.tsx`, `useInteraction.ts` | `onDive` passed on; the reveal scroll looks only inside the canvas |
| `src/canvas/Card.tsx`, `interaction.ts` | `passive` card whose header does nothing; optional `onDive` handler |
| `src/canvas/lines.ts` | `LineOptions`: `withinCard` (loops on the left, longer ones wider), `keepDirection` (to libraries). Defaults unchanged |
| `src/App.tsx` | Draws `DiveView` over `Canvas`; no side panel while diving |
| `src/dive/diveTypes.ts` (new) | The type of a row, its label and colour; `render/roles.ts` colours where they reach 3:1 on cards in every theme (R22) |
| `src/canvas/Row.tsx`, `cards.ts` | `RowModel.diveType`; a type stripe, coloured icon and the type in the tooltip (R22) |
| `src/panels/ColourCode.tsx` | A legend for the dive (R23) |
| `src/sidebar/icons.tsx` | A left arrow icon (R3) |
| `src/canvas/canvas.css` | `--dive-bg`, `--dive-accent` in each theme block, where `contrast.test.ts` reads them (R21) |
| `README.md`, `docs/architecture.md`, `docs/specs/README.md`, `docs/specs/04-viewer-v2/` | Describe Dive in |

Tests sit one folder deep (`src/dive/*.test.ts`), so `npm test` finds them.

### Types

```ts
export interface DiveState { trail: NodeId[]; pinned: NodeId | null } // trail is never empty; last = shown
// `keepDive(dive, before, after)` closes the dive when the store points at the map (R6).
// `enterDive(detail, id, from)` appends to the trail, or goes back to a component already in it (R20).

export interface DiveModel {
  componentId: NodeId;
  /** `column` places the card; card ids are unique and never equal a node id of a row. */
  cards: (CardModel & { column: "usedBy" | "component" | "uses" })[];
  edges: CodeEdge[]; // ends are row ids
  message?: string; // R17
}
```

`ViewerState.dive: DiveState | null`. Row kind: `NodeKind | V5NodeKind`, with one icon record over the union.

### Data flow

```
manifest.detail + id → buildDive (rows, links, then hook and parameter links) → cards ─→ layoutDive ─┐
                               └→ edges → useInteraction(edges, all kinds, dive.pinned) → lineShapes → Card / Row
```

- **Ends:** inside the component's subtree, an end resolves to itself or its nearest ancestor that is a row. Outside, to itself or its nearest ancestor that the node table of spec 07 shows, or a style rule or token; a library symbol stays itself.
- **Links:** only edges with an end inside; mapped and merged by `projectEdges` (spec 07 edge table).
- `useInteraction` gets the dive's `edges`; ids that are not in `map.nodes` have no ancestors, which is what rows need.
- `Canvas` stays mounted under the dive (R4) and is `inert`; its Esc listener remains the only one and calls `escape`.

## Tests

Existing setup: `npm test` (Node's runner, pure modules), `src/model/fixtures.ts` (`v5Doc`, `v5Sample`). There is no DOM test setup: drawing is checked by `tsc`, `vite build` and by you.

| Req | Level | File | Asserts |
|---|---|---|---|
| R1 | unit | `src/canvas/cards.test.ts` | `canDive` on schema 5 component rows only; never on `codemap/1` |
| R2, R4–R7, R20 | unit | `src/store/dive.test.ts` (new) | enter, pin, Esc steps, back, trail loop, leave, unknown id |
| R8, R9 | unit | `src/dive/diveModel.test.ts` (new) | `UserCard` rows in order; scope folded; nesting depth and its cap; parent cycle and very deep nesting end |
| R12–R17 | unit | `diveModel.test.ts` | right, left and library cards of the sample; no outside-outside or import links; empty component |
| R11, R15 | unit | `src/canvas/lines.test.ts` | with options, a within-card line and a user→library line; defaults unchanged |
| R12–R14 | unit | `src/dive/diveLayout.test.ts` (new) | columns left to right; no overlapping cards |
| R24 | unit | `src/dive/diveModel.test.ts` | the sample's two hook links; two effects; inside a block; no matching call |
| R11, R25 | unit | `lines.test.ts`, `diveLayout.test.ts`, `diveModel.test.ts` | left loops, longer ones wider, room for them; props reads from the type and from dependencies |
| R18 | unit | `src/dive/diveModel.test.ts` | `computeHighlight` over the dive's edges lights the expected rows |
| R21 | unit | `src/sidebar/contrast.test.ts` | dive colours readable in the four themes |
| R22, R23 | unit | `src/dive/diveTypes.test.ts` (new) | each table row; the types present in the sample's dive, in legend order |
| R22 | unit | `src/sidebar/contrast.test.ts` | each type colour reaches 3:1 on cards in the four themes |
| R3, R22, R23 | manual | (app) | you: back arrow, row colours, legend |
| R2–R6, R10, R16, R19, R21 | manual | (app) | you: eye, `D`, Back keeps the map, Esc, leaving, icons, pan and zoom, themes |

## Constraints for implementation

- Write the test first and see it fail for the expected reason.
- No nested ternaries. Use `if` statements or a named function.
- Preserve graceful behavior on errors and breaking inputs.
- If the code contradicts this spec, stop and update the spec before continuing.
- Do not add behavior or dependencies that are not in this spec.

## Inferences

| ID | Category | Inference (based on) | If wrong, affects | Blast radius |
|---|---|---|---|---|
| I1 | UX | "Functions and values" = parameters, state, effects, variables, inner functions; blocks fold (sample's `UserCard`) | `diveModel.ts`, R8–R10 | Medium |
| I2 | UX | Outside items group by file; one used both ways shows only on the right (main map groups by file) | `diveModel.ts`, `diveLayout.ts`, R12, R14 | Medium |
| I3 | UX | No Details panel or source inside the dive in this step (not asked for) | `App.tsx`, `Details.tsx`, M40 | Medium; Confirmed |
| I7 | UX | Links keep the map's kind names: `triggers`, `listens`, `dispatches` read as "calls" (`EDGE_KIND`) | `diveModel.ts`, `lines.ts`, R11 | Medium |
| I9 | UX | The holding row's call to a hook stands for its effects and state of that hook; a use of the same hook with no such row would lose its link | `diveModel.ts`, R24 | Medium |
| I10 | UX | A read of a property of the parameter's type is a read of that parameter, not of another value of the same type | `diveModel.ts`, R25 | Medium |
| I8 | UX | The type groups above: state and effects count as React hooks, and so does any library symbol named `use…` (the map does not mark hooks on library symbols) | `diveTypes.ts`, R22, R23 | Medium; Confirmed |
| I4 | State | Anything that points at the map leaves the dive (the dive cannot show it) | `viewerStore.ts`, R6 | Low |
| I5 | UX | Libraries and all link kinds always show: the map's default hides `calls`, the core of a component's logic | `DiveView.tsx`, R13, R16 | Low |
| I6 | UX | `D` is the keyboard way to dive (rows use arrows for `+`) | `Row.tsx`, R2 | Low |

## Pitfalls

- `lineShapes` skips links within one card and reverses links to libraries: both are right for the map and wrong here. Add options; do not change the defaults.
- `resolveLines` drops a link from a row to itself; a recursive function shows no loop.
- The component itself is a row: it is the only place its body's links can start, since lines attach to rows, not headers.
- With the canvas still mounted, `[data-node-id]` and the SVG marker ids (`arrow-*`) would exist twice: `Canvas` scrolls by the first match, so the dive has its own marker ids and the canvas searches only inside itself.
- `Row` places badges and `loc` next to `+`; the eye needs that space (`CARD_WIDTH - 51`).
- A component can have links but nothing inside (`AppLayout` in the sample): the eye shows without a `+`.
- Schema 5 data is untrusted: walk parent chains with a visited set (`ancestorsOf`), and render names as text.
- Reducers, slices and contexts keep the map's kinds outside the dive: show them with the same names as the map.

## Open Questions

1. The dive follows the map's Path/Direct choice (R18) but has no switch of its own. Should the dive's bottom bar get one (recommended)? Does not block M41.
3. R25: a component with two parameters of the same type gets a read arrow to both for one recorded read of a property, because the map does not say which was read. Draw neither in that case (recommended), or both?

## Change log

- 2026-12-07: Approved (M39 started).
- 2026-12-07 (M39): R8 and R9 say what happens to inner hooks (rows) and classes (not rows); types and files matched to the code.
- 2026-12-07: Open Question 1 answered and removed: no Details panel or source inside the dive in this step (see Non-goals, I3).
- 2026-12-07 (M40): R6 includes opening Issues (its panel is hidden in the dive); R8 caps the indent; the R17 message is drawn under the card.
- 2026-12-07 (consolidation of M40): files matched to the code; Open Questions 1–2 added.
- 2026-12-07: your answers: a back arrow at the top (R3 changed); rows colour coded by type, with a legend (R22, R23 new, I8). Status back to Draft.
- 2026-12-07: spec changes approved. (M41) the dive's function and library colours differ slightly from the Render tree's, which are below 3:1 on Solarized cards.
- 2026-12-07 (M41): R24 and I9 added after your check: arrows to hooks start at the effect or state row.
- 2026-12-07 (M41): after your check: links within the component move to the left edge (R11); reads of props are drawn (R25, I10).
- 2026-12-07 (consolidation of M41): files and data flow matched to the code; I8 confirmed by your approval; Open Question 3 added.
