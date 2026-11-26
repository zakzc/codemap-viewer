import { useSyncExternalStore } from "react";
import type { LoadedMap, NodeId } from "../model/types.ts";
import { closeCard, initialOpenCards, openCard } from "./openCards.ts";

export interface ViewerState {
  map: LoadedMap | null;
  openCards: ReadonlySet<NodeId>;
  error: string | null;
}

let state: ViewerState = { map: null, openCards: new Set(), error: null };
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
  setState({ map, openCards: initialOpenCards(map), error: null });
}

export function showError(error: string): void {
  setState({ ...state, error });
}

/** `+` / `−` on a row: opens or closes that node's card. */
export function toggleCard(id: NodeId): void {
  const { map, openCards } = state;
  if (!map) return;
  const next = openCards.has(id) ? closeCard(openCards, id, map.indexes) : openCard(openCards, id, map);
  setState({ ...state, openCards: next });
}
