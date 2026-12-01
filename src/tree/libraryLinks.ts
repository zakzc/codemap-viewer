import { TOOLS_CARD_PREFIX } from "../canvas/cards.ts";
import { libraryCategories } from "../model/libraries.ts";
import type { CodeEdge, LoadedMap, NodeId } from "../model/types.ts";
import { LIBRARIES_ID } from "./treeRows.ts";

function categoryOfNode(map: LoadedMap): Map<NodeId, string> {
  const found = new Map<NodeId, string>();
  for (const [category, nodes] of libraryCategories(map)) for (const node of nodes) found.set(node.id, category);
  return found;
}

/**
 * Edges for the tree. A library has no place in the code tree, so an end on a library moves to its own row,
 * else its category group, else the Libraries row; with none of those shown the edge is dropped.
 */
export function treeEdges(map: LoadedMap, edges: readonly CodeEdge[], visible: ReadonlySet<NodeId>): CodeEdge[] {
  const categories = categoryOfNode(map);
  const place = (id: NodeId): NodeId | null => {
    if (!categories.has(id)) return id;
    if (visible.has(id)) return id;
    const group = `${TOOLS_CARD_PREFIX}${categories.get(id)}`;
    if (visible.has(group)) return group;
    return visible.has(LIBRARIES_ID) ? LIBRARIES_ID : null;
  };
  const found: CodeEdge[] = [];
  for (const edge of edges) {
    const from = place(edge.from);
    const to = place(edge.to);
    if (from === null || to === null) continue;
    found.push(from === edge.from && to === edge.to ? edge : { ...edge, from, to });
  }
  return found;
}

/** The lit set plus, for every lit library, its category group and the Libraries row (they are not in the node tree, so ancestors do not reach them). */
export function litLibraryGroups(map: LoadedMap, lit: ReadonlySet<NodeId> | null): ReadonlySet<NodeId> | null {
  if (lit === null) return null;
  const categories = categoryOfNode(map);
  let next: Set<NodeId> | null = null;
  for (const id of lit) {
    const category = categories.get(id);
    if (category === undefined) continue;
    next ??= new Set(lit);
    next.add(`${TOOLS_CARD_PREFIX}${category}`);
    next.add(LIBRARIES_ID);
  }
  return next ?? lit;
}
