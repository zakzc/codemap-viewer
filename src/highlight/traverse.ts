import { lineKey } from "../model/resolve.ts";
import type { VisibleLine } from "../model/resolve.ts";
import type { MapIndexes, NodeId } from "../model/types.ts";
import type { Sel } from "./selection.ts";

/** Path = the whole path before and after the selection; Direct = one line away. */
export type HighlightMode = "path" | "direct";

export interface HighlightResult {
  /** Keys (`lineKey`) of lines going out of the selection (Chain: further along). */
  outgoing: Set<string>;
  /** Keys of lines coming into the selection (Chain: further back). */
  incoming: Set<string>;
  /** Visible ends reached by those lines, without the selection itself. */
  connected: Set<NodeId>;
  /** Ends reached going backwards (upstream of the selection). */
  before: Set<NodeId>;
  /** Ends reached going forwards (downstream of the selection). */
  after: Set<NodeId>;
  /** Selection plus connected plus every ancestor of those (the nesting path back to the first card): everything not in here is dimmed. */
  emphasised: Set<NodeId>;
  outCount: number;
  inCount: number;
  /** Collapsed rows that a highlighted line lands on, with how many underlying edges it stands for. */
  connectedInside: Map<NodeId, number>;
}

/** The node itself, plus all its descendants for a card. */
export function selectedIds(sel: Sel, indexes: MapIndexes): Set<NodeId> {
  const ids = new Set<NodeId>([sel.id]);
  if (sel.kind === "row") return ids;
  const stack = [sel.id];
  for (let id = stack.pop(); id !== undefined; id = stack.pop()) {
    for (const child of indexes.childrenByParent.get(id) ?? []) {
      if (ids.has(child)) continue;
      ids.add(child);
      stack.push(child);
    }
  }
  return ids;
}

/** Lines grouped by the end a walk starts from: `from` when going forward, `to` when going back. */
function adjacency(lines: readonly VisibleLine[], forward: boolean): Map<NodeId, VisibleLine[]> {
  const grouped = new Map<NodeId, VisibleLine[]>();
  for (const line of lines) {
    const near = forward ? line.from : line.to;
    const group = grouped.get(near);
    if (group === undefined) grouped.set(near, [line]);
    else group.push(line);
  }
  return grouped;
}

/** One direction of a walk: `depth` 1 looks one line away, Infinity follows lines until nothing new is reached. */
function walk(
  start: ReadonlySet<NodeId>,
  lines: readonly VisibleLine[],
  forward: boolean,
  depth: number,
): { keys: Set<string>; reached: Set<NodeId>; used: VisibleLine[] } {
  const next = adjacency(lines, forward);
  const keys = new Set<string>();
  const used: VisibleLine[] = [];
  const visited = new Set(start);
  let frontier: NodeId[] = [...start];
  for (let step = 0; step < depth && frontier.length > 0; step++) {
    const following: NodeId[] = [];
    for (const near of frontier) {
      for (const line of next.get(near) ?? []) {
        const far = forward ? line.to : line.from;
        if (start.has(near) && start.has(far)) continue;
        const key = lineKey(line);
        if (keys.has(key)) continue;
        keys.add(key);
        used.push(line);
        if (!visited.has(far)) {
          visited.add(far);
          following.push(far);
        }
      }
    }
    frontier = following;
  }
  start.forEach((id) => visited.delete(id));
  return { keys, reached: visited, used };
}

/** The ids plus all their ancestors, so every card on the way back to the first one stays lit. */
function withAncestors(ids: readonly NodeId[], indexes: MapIndexes): Set<NodeId> {
  const lit = new Set<NodeId>(ids);
  for (const id of ids) for (const ancestor of indexes.ancestors.get(id) ?? []) lit.add(ancestor);
  return lit;
}

/**
 * Which of the already resolved visible lines (kind filter and nearest-visible mapping applied)
 * leave and enter the selection. A line can be in both sets in Path mode when a cycle closes.
 */
export function computeHighlight(
  sel: Sel,
  mode: HighlightMode,
  lines: readonly VisibleLine[],
  indexes: MapIndexes,
  collapsed: ReadonlySet<NodeId>,
): HighlightResult {
  const start = selectedIds(sel, indexes);
  const depth = mode === "path" ? Number.POSITIVE_INFINITY : 1;
  const out = walk(start, lines, true, depth);
  const into = walk(start, lines, false, depth);

  const connected = new Set([...out.reached, ...into.reached]);
  const connectedInside = new Map<NodeId, number>();
  for (const line of [...out.used, ...into.used]) {
    for (const end of [line.from, line.to]) {
      if (start.has(end) || !collapsed.has(end)) continue;
      connectedInside.set(end, (connectedInside.get(end) ?? 0) + line.count);
    }
  }
  return {
    outgoing: out.keys,
    incoming: into.keys,
    connected,
    before: into.reached,
    after: out.reached,
    emphasised: withAncestors([...start, ...connected], indexes),
    outCount: out.keys.size,
    inCount: into.keys.size,
    connectedInside,
  };
}
