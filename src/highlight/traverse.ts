import { lineKey } from "../model/resolve.ts";
import type { VisibleLine } from "../model/resolve.ts";
import type { MapIndexes, NodeId } from "../model/types.ts";
import type { Sel } from "./selection.ts";

export const CHAIN_MAX_DEPTH = 6;

export type HighlightMode = "direct" | "chain";

export interface HighlightResult {
  /** Keys (`lineKey`) of lines going out of the selection (Chain: further along). */
  outgoing: Set<string>;
  /** Keys of lines coming into the selection (Chain: further back). */
  incoming: Set<string>;
  /** Visible ends reached by those lines, without the selection itself. */
  connected: Set<NodeId>;
  /** Selection plus connected: everything not in here is dimmed. */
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

/** One direction of a walk: Direct looks one line away, Chain follows lines up to `CHAIN_MAX_DEPTH`. */
function walk(
  start: ReadonlySet<NodeId>,
  lines: readonly VisibleLine[],
  forward: boolean,
  depth: number,
): { keys: Set<string>; reached: Set<NodeId>; used: VisibleLine[] } {
  const keys = new Set<string>();
  const used: VisibleLine[] = [];
  const visited = new Set(start);
  let frontier = new Set(start);
  for (let step = 0; step < depth && frontier.size > 0; step++) {
    const next = new Set<NodeId>();
    for (const line of lines) {
      const near = forward ? line.from : line.to;
      const far = forward ? line.to : line.from;
      if (!frontier.has(near)) continue;
      if (start.has(near) && start.has(far)) continue;
      const key = lineKey(line);
      if (keys.has(key)) continue;
      keys.add(key);
      used.push(line);
      if (!visited.has(far)) {
        visited.add(far);
        next.add(far);
      }
    }
    frontier = next;
  }
  visited.forEach((id) => {
    if (start.has(id)) visited.delete(id);
  });
  return { keys, reached: visited, used };
}

/**
 * Which of the already resolved visible lines (kind filter and nearest-visible mapping applied)
 * leave and enter the selection. A line can be in both sets in Chain mode when a cycle closes.
 */
export function computeHighlight(
  sel: Sel,
  mode: HighlightMode,
  lines: readonly VisibleLine[],
  indexes: MapIndexes,
  collapsed: ReadonlySet<NodeId>,
): HighlightResult {
  const start = selectedIds(sel, indexes);
  const depth = mode === "chain" ? CHAIN_MAX_DEPTH : 1;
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
    emphasised: new Set([...start, ...connected]),
    outCount: out.keys.size,
    inCount: into.keys.size,
    connectedInside,
  };
}
