# Spec 3 — Codemap visualiser

Status: **draft v0.2** (2026-11-26) — aligned with Spec 2 v0.2 (notes, manual edges, hidden-symbol counts, codemap folder outside the repo). Reads files in the format of [Spec 2](../../../../codemap-generator/specs/spec-2-codemap-schema.md). First build: **Tauri 2 + React + TypeScript** (same stack as Lettore). The interaction model is written to port to **SwiftUI** later; the highlight logic already exists in Swift in Sereia.

## 1. Goal

Open a codemap and understand a codebase in minutes: see what contains what, follow connections, and find the files behind a feature, without reading code first.

## 2. References

| From | What we take |
|---|---|
| **JSON Crack** | Cards made of rows; a `+`/`−` per row to expand children; left-to-right tree with curved, labelled lines; floating zoom/fit/search bar; side panel synced with the canvas |
| **Sereia** (§3.5 of its spec, and `HighlightSelection.swift`) | Hover previews, click pins; Direct / Chain modes; outgoing blue, incoming orange, everything else dimmed; status pill; keyboard highlighting |
| **Floorplan** | Search with `/` or ⌘K; breadcrumbs; connection-kind toggles |
| **Understand-Anything** | Feature/tour-style guided reading (we use Spec 2 features instead of AI tours) |

Key difference from JSON Crack: JSON Crack draws the **JSON's own structure**. We draw the **code the JSON describes**: cards are code containers, lines are code relationships.

## 3. Canvas

### 3.1 Cards

- One card per **container node** (`package`, `directory`, `file`). The project is the root card.
- A card's **rows** are its children (`parent` = card): sub-folders, files, or, inside a file card, its symbols (`component`, `hook`, `function`, `class`, `type`, `store`, `endpoint`, `command`, `route`).
- Each row shows: kind icon, `name`, small badges (`entry`, `hub`, `lazy`, `exported`), a note marker when it has a `note`, and `metrics.loc` when present.
- A file card with `metrics.hiddenSymbols > 0` ends with a muted row "+N internal", so a file never looks simpler than it is (Spec 2 §5.2.1).
- A row whose node has children has a `+`/`−`. `+` opens that child as its own card to the right, joined by a **nesting line** (thin, grey, solid, unlabelled). `−` closes it and all its open descendants.
- `external` nodes are grouped in one **Tools** card per category (Spec 2 §7.1), at the right edge.
- Initial view: project card + package cards open, everything else closed.

### 3.2 Relationship lines

- Spec 2 edges (`imports`, `renders`, `calls`, `uses`, `reads`, `writes`, `requests`, `routes`, `extends`, `tests`, `spawns`, `configures`) are drawn **row to row**.
- If an end is inside a closed card, the line attaches to the **nearest visible ancestor** row or card. Several such lines between the same two visible ends merge into one, labelled with the total `count` (Spec 2 rollups give this for free when sharded).
- At rest, relationship lines are **neutral** (palette line colour) and distinguished by **line style**: solid = `exact`/`inferred`, dashed = `heuristic`, dotted = `manual` (yours, from config). The kind name is the line label. Colour is kept for highlighting (§4) so the two never clash.
- **Kind filter**: toggles per edge kind. Default on: `imports`, `renders`, `reads`, `writes`, `requests`. Hidden kinds are ignored by highlighting too.

### 3.3 Layout

- Layered left-to-right layout (ELK `layered`, as Floorplan and Sereia's Mermaid ELK do), computed on **nesting lines only** so the tree stays stable; relationship lines are routed on top.
- Re-layout only the subtree that changed on expand/collapse, animated (~150 ms; instant with Reduce Motion).
- Positions are not stored in the codemap.

### 3.4 Controls

Floating bar (bottom centre, like JSON Crack): fit, zoom −/+, 100%, search, collapse all, expand one level, kind filter, highlight mode (`Direct | Chain`). Status pill bottom-left (§4.4). Minimap bottom-right for large maps.

## 4. Highlighting (from Sereia)

Hover or select a card or row and its incoming and outgoing connections light up.

### 4.1 Selection state

Two values, both empty on open. Everything else is derived on each redraw and never stored. Same model as Sereia's `HighlightSelection`.

| State | Set by |
|---|---|
| `hovered` | Pointer enters a row or card header (cleared on leave); keyboard focus on it (cleared on blur) |
| `pinned` | Click (click again to unpin); click on empty canvas clears; Enter/Space on the focused item toggles; Esc clears |

`selected = hovered ?? pinned`: hover previews, click pins. A press that moves more than ~4 px is a pan, never a click. Hover is ignored while panning.

### 4.2 What counts as connected

- Selecting a **row** uses that node's edges.
- Selecting a **card header** uses the edges of the card's node **and all its descendants** (e.g. a file card = everything its symbols import, render, read…).
- Only **visible kinds** (§3.2 filter) count.
- Ends inside closed cards resolve to their nearest visible ancestor (§3.2), so the highlight always lands on something on screen.
- **Direct** (default): nodes one edge away. **Chain**: everything reachable forwards (outgoing) and backwards (incoming), with a visited set so cycles stop. Chain is capped at **depth 6** in v1 so a hub like `store.ts` cannot light the whole app (Open Question 4).

### 4.3 Appearance

| Item | Condition | Appearance |
|---|---|---|
| Card / row | nothing selected, or selected, or connected | opacity 1 |
| Card / row | anything else | opacity 0.25 |
| Line | nothing selected | normal |
| Line | goes **out of** the selection (Chain: further along) | **blue**, 1.6× width, opacity 1 |
| Line | comes **into** the selection (Chain: further back) | **orange**, 1.6× width, opacity 1 |
| Line | any other | opacity 0.08 |
| Nesting line | always | normal; dimmed with its child card |

- Draw order: dimmed lines, then highlighted lines, then cards.
- One arrowhead set per line state (normal, blue, orange).
- Blue/orange pairs per theme with ≥ 4.5 : 1 contrast against the background (Sereia's palette table can be reused).
- A connected item inside a closed card makes that card's header show a small count badge ("3 connected inside") so you know to expand it.
- Highlight is view-only: exports never include it.

### 4.4 Status pill

`<name>: N outgoing (blue), M incoming (orange)`, with a pin symbol when pinned. Idle: `Hover or click to explore`. In feature mode (§5.1) it shows the feature name and step.

### 4.5 Keyboard and accessibility

Tab / Shift-Tab moves between visible rows (moving = hovering). Enter/Space pins, Esc clears the pin. → expands, ← collapses. Each row reads out as e.g. "PdfView, component, 4 outgoing, 1 incoming". Reduce Motion and Reduce Transparency respected.

## 5. Extras

1. **Feature mode** — a Features list (from Spec 2 `features`). Picking one opens the cards needed to show its members, dims everything else, and numbers the members in reading order: `entry` → `core` → `support` → `shared`, then by `distance`. Arrow keys step through them.
2. **Kind filter** — §3.2.
3. **Group lines** — closed cards show merged lines with counts (§3.2).
4. **Load path** — on a `component` row, "Show load path" highlights the `renders` chain from the entry component (reverse walk), with `lazy`/`conditional` markers on the way.
5. **Tools panel** — list of tool categories; clicking one highlights every node that `uses`/`imports` it (same visuals as §4, incoming only).
6. **Search** — `/` or ⌘K; fuzzy match on `name`, `path`, route path, endpoint path. Picking a result opens the cards on its path, centres and pins it.
7. **Open in editor** — double-click a row or press ⌘O: opens `path` at `range.start` (or the edge's `at` line) in the configured editor (VS Code `code -g`, Xcode `xed -l`).
8. **Details panel** — right side, for the selected item: kind, path, your `note` (first), doc comment, metrics, badges, and grouped lists of incoming/outgoing connections (clickable). Second tab: a read-only source preview at the right lines (read from disk next to the codemap).

## 6. Large maps

- Opens a codemap folder (Spec 2 §3). The repo's location on this machine is a per-machine viewer setting (asked once, matched by `project.remote`/`name`); without it, everything works except source preview and open in editor.
- Load the manifest first; load a shard when one of its cards is opened or a search/feature needs it (Spec 2 §8).
- Only open cards are laid out and drawn. Target: smooth pan/zoom with **2,000 visible rows**; beyond that, show a notice suggesting collapsing.
- Indexes built once per loaded shard: `children by parent`, `outgoing by node`, `incoming by node`, `ancestors` (for nearest-visible resolution). Highlight is then O(edges touched), not O(all edges).
- Search index built from the manifest + loaded shards; unloaded shards searched by path only.

## 7. Architecture (Tauri + TS)

```
src/
  model/       codemap loader, shard loader, indexes (pure TS, unit-tested)
  highlight/   selection state + direct/chain (pure TS, port of Sereia's HighlightSelection)
  layout/      ELK wrapper (web worker)
  canvas/      SVG rendering: cards, rows, lines, arrowheads
  panels/      search, features, tools, details
src-tauri/     open file dialog, read shards, launch editor
```

- State: one store for `openCards`, `selection` (`hovered`, `pinned`), `mode`, `kindFilter`, `activeFeature`. Everything visual is derived.
- `model/` and `highlight/` have no UI imports, so the Swift version can mirror them file by file.

## 8. Swift port notes

- `highlight/` maps 1:1 to Sereia's `HighlightSelection` / `HighlightResult` (add: card-level selection, kind filter, nearest-visible resolution, chain depth cap).
- Codemap decoding: `Codable` structs; `meta` as a `JSONValue` enum (Spec 2 §11).
- Layout: ELK runs in JavaScriptCore or a WebView, or is replaced by a native layered layout. Decide at port time.

## 9. Tests (v1)

- Highlight: Direct and Chain on a fixture with a cycle, a self-loop, a hidden kind, and an end inside a closed card. Card-level selection includes descendants' edges. Chain depth cap.
- Nearest-visible resolution and line merging with counts.
- Feature ordering (role, then distance).
- Loading `examples/lettore.codemap.json` end to end.

## 10. Open questions

1. **Relationship lines at rest**: always visible (busy), or only shown while something is selected (calm, closer to JSON Crack)? Proposal: visible, at 40% opacity, with the kind filter.
2. **Side panel**: source preview (proposed, §5.8), the raw codemap JSON (like JSON Crack), or both as tabs?
3. **Editing notes and overrides**: Spec 2 now has notes, manual edges and feature overrides in `codemap.config.json` (Spec 2 §7.4). Should the viewer write them (add a note, draw a manual edge, add/remove feature members), or do you edit the config file by hand in v1?
4. **Chain depth cap**: 6, unlimited, or user-set?
5. **Card granularity**: one card per directory (proposed), or flatten directories so files hang straight off packages?
6. **Rendering**: SVG (simpler, crisp, accessible) for v1, with canvas/WebGL only if 2,000 rows proves slow?
7. **Highlight colours vs kind colours**: OK that edge kinds use line style/labels and colour is reserved for the blue/orange highlight?
8. **Regenerate from the viewer**: should the viewer run the Spec 1 generator itself (a "Refresh" button), or only open existing codemaps?
