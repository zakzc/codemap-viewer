import { resolveLines } from "../model/resolve.ts";
import { linkEdges } from "../model/sharding.ts";
import { EDGE_KINDS } from "../model/types.ts";
import type { EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import type { CardModel } from "./cards.ts";
import { visibleRowIds } from "./lines.ts";

export interface ViewOptions {
  /** Show only this card and the cards opened from it (to its right). Null = everything. */
  focusedCard: NodeId | null;
  includeLibraries: boolean;
}

const ALL_KINDS: ReadonlySet<EdgeKind> = new Set(EDGE_KINDS);

/** The focused card and every card reachable from it through nesting. Unknown focus changes nothing. */
export function focusSubtree(cards: readonly CardModel[], focusedCard: NodeId): CardModel[] {
  if (!cards.some((card) => card.id === focusedCard)) return [...cards];
  const included = new Set<string>();
  const result: CardModel[] = [];
  for (const card of cards) {
    const inside = card.id === focusedCard || (card.parentCardId !== null && included.has(card.parentCardId));
    if (!inside) continue;
    included.add(card.id);
    result.push(card);
  }
  return result;
}

/** Library rows that the visible code uses, whatever the kind filter says; empty cards are dropped. */
function usedLibraries(libraries: readonly CardModel[], code: readonly CardModel[], map: LoadedMap): CardModel[] {
  const visible = visibleRowIds([...code, ...libraries]);
  const ends = new Set<NodeId>();
  for (const line of resolveLines(linkEdges(map), map.indexes, visible, ALL_KINDS)) {
    ends.add(line.from);
    ends.add(line.to);
  }
  return libraries
    .map((card) => ({ ...card, rows: card.rows.filter((row) => ends.has(row.id)) }))
    .filter((card) => card.rows.length > 0);
}

/** Cards to lay out: code cards (all, or the focused subtree) plus library cards when included. */
export function selectCards(allCards: readonly CardModel[], map: LoadedMap, options: ViewOptions): CardModel[] {
  const libraries = allCards.filter((card) => card.kind === "tools");
  let code = allCards.filter((card) => card.kind !== "tools");
  if (options.focusedCard !== null) code = focusSubtree(code, options.focusedCard);
  if (!options.includeLibraries) return code;
  if (options.focusedCard === null) return [...code, ...libraries];
  return [...code, ...usedLibraries(libraries, code, map)];
}

export type ZoomLevel = "full" | "names" | "headers";

/** How much of a card is worth drawing at a zoom factor: everything, row names only, or headers only. Sizes never change. */
export function zoomLevel(k: number): ZoomLevel {
  if (k < 0.3) return "headers";
  return k < 0.5 ? "names" : "full";
}

/** Above this many rows on screen, panning and zooming may stutter: the canvas shows a notice. */
export const ROW_NOTICE_LIMIT = 2000;

export function hasTooManyRows(cards: readonly CardModel[]): number | null {
  const count = cards.reduce((total, card) => total + card.rows.length, 0);
  return count > ROW_NOTICE_LIMIT ? count : null;
}
