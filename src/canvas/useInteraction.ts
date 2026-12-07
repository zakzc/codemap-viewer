import { useMemo } from "react";
import { selectedOf } from "../highlight/selection.ts";
import type { Selection } from "../highlight/selection.ts";
import type { Lens } from "../highlight/lens.ts";
import { computeHighlight } from "../highlight/traverse.ts";
import type { HighlightMode, HighlightResult } from "../highlight/traverse.ts";
import { resolveLines } from "../model/resolve.ts";
import type { VisibleLine } from "../model/resolve.ts";
import { linkEdges } from "../model/sharding.ts";
import type { CodeEdge, Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { commitView, degreesOf, lensView } from "./derive.ts";
import type { CommitView, LensView } from "./derive.ts";
import { pathSides } from "./interaction.ts";
import type { Interaction, Side } from "./interaction.ts";

const NO_SIDE: ReadonlyMap<NodeId, Side> = new Map();
const NO_ORDER: ReadonlyMap<NodeId, number> = new Map();
const NO_INSIDE: ReadonlyMap<NodeId, number> = new Map();

export interface InteractionInput {
  map: LoadedMap;
  /** Ids of the items the view shows (rows, tree rows, cells…): relationship ends resolve to these. */
  visible: ReadonlySet<NodeId>;
  /** Shown items that can open but are closed. */
  collapsed: ReadonlySet<NodeId>;
  kinds: ReadonlySet<EdgeKind>;
  /** Edges to draw lines from; default = the map's edges plus rollup stand-ins. A view that places items differently (libraries in the tree) passes its own. */
  edges?: readonly CodeEdge[];
  selection: Selection;
  mode: HighlightMode;
  commit: Commit | null;
  lens: Lens | null;
  handlers: Pick<Interaction, "onPin" | "onToggle" | "onFocus" | "onDive">;
}

export interface InteractionResult {
  lines: VisibleLine[];
  highlight: HighlightResult | null;
  commit: CommitView | null;
  lens: LensView | null;
  ix: Interaction;
}

/** What every view needs to react to the selection, a commit or a lens: lines, highlight, lit sets. Views never compute these themselves. */
export function useInteraction(input: InteractionInput): InteractionResult {
  const { map, visible, collapsed, kinds, selection, mode, handlers } = input;
  const edges = useMemo(() => input.edges ?? linkEdges(map), [input.edges, map]);
  const lines = useMemo(() => resolveLines(edges, map.indexes, visible, kinds), [edges, map, visible, kinds]);
  const degrees = useMemo(() => degreesOf(lines), [lines]);
  const selected = selectedOf(selection);
  const highlight = useMemo(
    () => (selected === null ? null : computeHighlight(selected, mode, lines, map.indexes, collapsed)),
    [selected, mode, lines, collapsed, map.indexes],
  );
  const commit = useMemo(
    () => (input.commit === null ? null : commitView(input.commit, map, visible)),
    [input.commit, map, visible],
  );
  const lens = useMemo(
    () => (input.lens === null ? null : lensView(input.lens, map, visible)),
    [input.lens, map, visible],
  );
  const sides = useMemo(() => (highlight === null ? NO_SIDE : pathSides(highlight.before, highlight.after)), [highlight]);

  const ix: Interaction = {
    selected,
    pinned: selection.pinned,
    emphasised: highlight?.emphasised ?? lens?.lit ?? commit?.lit ?? null,
    order: lens?.order ?? NO_ORDER,
    degrees,
    side: sides,
    connectedInside: highlight?.connectedInside ?? NO_INSIDE,
    ...handlers,
  };
  return { lines, highlight, commit, lens, ix };
}
