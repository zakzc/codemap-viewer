import { useSyncExternalStore } from "react";
import { DEFAULT_KIND_FILTER } from "../model/types.ts";
import type { EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { sameSel, togglePinned } from "../highlight/selection.ts";
import type { Sel, Selection } from "../highlight/selection.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { closeCard, initialOpenCards, openCard } from "./openCards.ts";

export interface ViewerState {
  map: LoadedMap | null;
  openCards: ReadonlySet<NodeId>;
  /** Card shown with only what comes after it (to its right); null = whole map. */
  focusedCard: NodeId | null;
  /** Library cards (external dependencies) on the left of the code. */
  includeLibraries: boolean;
  /** Hover previews, click pins. */
  selection: Selection;
  mode: HighlightMode;
  /** Edge kinds drawn as relationship lines. */
  kindFilter: ReadonlySet<EdgeKind>;
  error: string | null;
}

let state: ViewerState = { map: null, openCards: new Set(), focusedCard: null, includeLibraries: false, selection: { hovered: null, pinned: null }, mode: "direct", kindFilter: DEFAULT_KIND_FILTER, error: null };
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
  setState({ ...state, map, openCards: initialOpenCards(map), focusedCard: null, selection: { hovered: null, pinned: null }, error: null });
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

/** Click on a card header: show only that card and what comes after it, with the card pinned. */
export function focusCard(id: NodeId): void {
  const pinned: Sel = { id, kind: "card" };
  if (state.focusedCard === id && sameSel(state.selection.pinned, pinned)) return;
  setState({ ...state, focusedCard: id, selection: { ...state.selection, pinned } });
}

/** Click outside any card: back to the whole map. */
export function clearFocus(): void {
  if (state.focusedCard !== null) setState({ ...state, focusedCard: null });
}

export function toggleLibraries(): void {
  setState({ ...state, includeLibraries: !state.includeLibraries });
}

/** Pointer or keyboard focus entering/leaving a row or card header. */
export function setHovered(hovered: Sel | null): void {
  if (sameSel(state.selection.hovered, hovered)) return;
  setState({ ...state, selection: { ...state.selection, hovered } });
}

/** Click or Enter/Space: pins the item, or unpins it if already pinned. */
export function togglePin(sel: Sel): void {
  setState({ ...state, selection: { ...state.selection, pinned: togglePinned(state.selection.pinned, sel) } });
}

/** Click on empty canvas: back to the whole map with nothing pinned. */
export function clearAll(): void {
  setState({ ...state, selection: { ...state.selection, pinned: null }, focusedCard: null });
}

/** Esc: leaves the focus view (and its pin), else clears the pin. */
export function escape(): void {
  if (state.focusedCard !== null) clearAll();
  else if (state.selection.pinned !== null) setState({ ...state, selection: { ...state.selection, pinned: null } });
}

export function setMode(mode: HighlightMode): void {
  if (state.mode !== mode) setState({ ...state, mode });
}
