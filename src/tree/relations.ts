import { selectedIds } from "../highlight/traverse.ts";
import { mergeConfidence } from "../model/resolve.ts";
import type { Confidence, EdgeKind, LoadedMap, NodeId, NodeKind } from "../model/types.ts";

export interface RelationRow {
  /** The other end. */
  id: NodeId;
  name: string;
  kind: NodeKind;
  edgeKind: EdgeKind;
  /** Underlying edges merged into this row. */
  count: number;
  at?: { path: string; line: number };
  confidence: Confidence;
}

export interface Relations {
  /** Who uses the node (and its descendants). */
  before: RelationRow[];
  /** What the node (and its descendants) uses. */
  after: RelationRow[];
  moreBefore: number;
  moreAfter: number;
}

type Group = Map<string, RelationRow>;

function add(group: Group, row: RelationRow): void {
  const key = `${row.id}\u0000${row.edgeKind}`;
  const found = group.get(key);
  if (found === undefined) {
    group.set(key, row);
    return;
  }
  found.count += row.count;
  found.confidence = mergeConfidence(found.confidence, row.confidence);
  found.at ??= row.at;
}

function top(group: Group, limit: number): { rows: RelationRow[]; more: number } {
  const all = [...group.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { rows: all.slice(0, limit), more: Math.max(0, all.length - limit) };
}

/** What uses `id` and what it uses, from the real edges of the node and everything below it. Ends outside the map and edges inside the subtree are skipped. */
export function relationRows(id: NodeId, map: LoadedMap, kinds: ReadonlySet<EdgeKind>, limit: number): Relations {
  const none: Relations = { before: [], after: [], moreBefore: 0, moreAfter: 0 };
  if (!map.nodes.has(id)) return none;
  const inside = selectedIds({ id, kind: "card" }, map.indexes);
  const before: Group = new Map();
  const after: Group = new Map();
  for (const edge of map.edges) {
    if (!kinds.has(edge.kind)) continue;
    const fromInside = inside.has(edge.from);
    const toInside = inside.has(edge.to);
    if (fromInside === toInside) continue;
    const otherId = fromInside ? edge.to : edge.from;
    const other = map.nodes.get(otherId);
    if (other === undefined) continue;
    add(fromInside ? after : before, {
      id: otherId,
      name: other.name,
      kind: other.kind,
      edgeKind: edge.kind,
      count: edge.count ?? 1,
      at: edge.at,
      confidence: edge.confidence ?? "exact",
    });
  }
  const b = top(before, limit);
  const a = top(after, limit);
  return { before: b.rows, after: a.rows, moreBefore: b.more, moreAfter: a.more };
}
