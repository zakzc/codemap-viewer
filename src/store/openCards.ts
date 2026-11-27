import type { LoadedMap, MapIndexes, NodeId } from "../model/types.ts";

/** Initial view: the project card and its package cards. */
export function initialOpenCards(map: LoadedMap): Set<NodeId> {
  const open = new Set<NodeId>();
  for (const node of map.nodes.values()) {
    if (node.kind !== "project" || node.parent !== null) continue;
    open.add(node.id);
    for (const childId of map.indexes.childrenByParent.get(node.id) ?? []) {
      if (map.nodes.get(childId)?.kind === "package") open.add(childId);
    }
    break;
  }
  return open;
}

/** Opens `id` as a card, plus every ancestor so the card is reachable. Unknown ids change nothing. */
export function openCard(
  open: ReadonlySet<NodeId>,
  id: NodeId,
  map: LoadedMap,
): Set<NodeId> {
  const next = new Set(open);
  if (!map.nodes.has(id)) return next;
  for (const ancestor of map.indexes.ancestors.get(id) ?? []) next.add(ancestor);
  next.add(id);
  return next;
}

/** Closes `id` and every open card below it. */
export function closeCard(
  open: ReadonlySet<NodeId>,
  id: NodeId,
  indexes: MapIndexes,
): Set<NodeId> {
  const next = new Set<NodeId>();
  for (const cardId of open) {
    const inside = cardId === id || (indexes.ancestors.get(cardId) ?? []).includes(id);
    if (!inside) next.add(cardId);
  }
  return next;
}

/** Opens every ancestor of `id` so its row is on screen (not `id` itself). Unknown ids change nothing. */
export function revealNode(open: ReadonlySet<NodeId>, id: NodeId, map: LoadedMap): Set<NodeId> {
  const next = new Set(open);
  if (!map.nodes.has(id)) return next;
  for (const ancestor of map.indexes.ancestors.get(id) ?? []) next.add(ancestor);
  return next;
}
