import { useSyncExternalStore } from "react";
import { DEFAULT_KIND_FILTER } from "../model/types.ts";
import type { EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { closeCard, initialOpenCards, openCard } from "./openCards.ts";

export interface ViewerState {
  map: LoadedMap | null;
  openCards: ReadonlySet<NodeId>;
  /** Card shown with only what comes after it (to its right); null = whole map. */
  focusedCard: NodeId | null;
  /** Library cards (external dependencies) on the left of the code. */
  includeLibraries: boolean;
  /** Edge kinds drawn as relationship lines. */
  kindFilter: ReadonlySet<EdgeKind>;
  error: string | null;
}

let state: ViewerState = { map: null, openCards: new Set(), focusedCard: null, includeLibraries: false, kindFilter: DEFAULT_KIND_FILTER, error: null };
const listeners = new Set<() => void>();

function setState(next: ViewerState): void {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getState(): ViewerState {
  return state;
}

export function useViewer(): ViewerState {
  return useSyncExternalStore(subscribe, getState);
}

export function showMap(map: LoadedMap): void {
  setState({ ...state, map, openCards: initialOpenCards(map), focusedCard: null, error: null });
}

export function showError(error: string): void {
  setState({ ...state, error });
}

/** `+` / `−` on a row: opens or closes that node's card. */
export function toggleCard(id: NodeId): void {
  const { map, openCards } = state;
  if (!map) return;
  const next = openCards.has(id) ? closeCard(openCards, id, map.indexes) : openCard(openCards, id, map);
  const focusedCard = state.focusedCard !== null && next.has(state.focusedCard) ? state.focusedCard : null;
  setState({ ...state, openCards: next, focusedCard });
}

export function toggleKind(kind: EdgeKind): void {
  const next = new Set(state.kindFilter);
  if (!next.delete(kind)) next.add(kind);
  setState({ ...state, kindFilter: next });
}

/** Click on a card: show only that card and what comes after it. */
export function focusCard(id: NodeId): void {
  if (state.focusedCard !== id) setState({ ...state, focusedCard: id });
}

/** Click outside any card: back to the whole map. */
export function clearFocus(): void {
  if (state.focusedCard !== null) setState({ ...state, focusedCard: null });
}

export function toggleLibraries(): void {
  setState({ ...state, includeLibraries: !state.includeLibraries });
}
