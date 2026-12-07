import { useEffect, useMemo, useRef } from "react";
import type { MouseEvent, ReactNode } from "react";
import { sameSel } from "../highlight/selection.ts";
import type { Selection } from "../highlight/selection.ts";
import type { Lens } from "../highlight/lens.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { nestingLinks } from "../layout/geometry.ts";
import type { CodeNode, Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { Card } from "./Card.tsx";
import { FloatingBar } from "./FloatingBar.tsx";
import { Minimap, needsMinimap } from "./Minimap.tsx";
import { buildCards } from "./cards.ts";
import type { CardModel } from "./cards.ts";
import { collapsedRows } from "./derive.ts";
import { isCardDimmed } from "./interaction.ts";
import type { Interaction } from "./interaction.ts";
import { lineShapes, visibleRowIds } from "./lines.ts";
import { RelationshipLines } from "./RelationshipLines.tsx";
import { StatusPill } from "./StatusPill.tsx";
import { useInteraction } from "./useInteraction.ts";
import { ANIMATION_MS, useAnimatedLayout, useLayout } from "./useLayout.ts";
import { useViewport } from "./useViewport.ts";
import { hasTooManyRows, selectCards, zoomLevel } from "./view.ts";
import "./canvas.css";

interface CanvasProps {
  map: LoadedMap;
  openCards: ReadonlySet<NodeId>;
  kinds: ReadonlySet<EdgeKind>;
  focusedCard: NodeId | null;
  includeLibraries: boolean;
  /** Nodes to leave out (Public only). */
  hide?: (node: CodeNode) => boolean;
  selection: Selection;
  mode: HighlightMode;
  /** Commit whose changed files stay lit while the rest dims. */
  commit: Commit | null;
  /** Feature, tool or load path whose items stay lit while the rest dims. */
  lens: Lens | null;
  reveal: { id: NodeId; token: number } | null;
  onToggle: (id: string) => void;
  onFocus: (id: string) => void;
  onDive: (id: NodeId) => void;
  onPin: Interaction["onPin"];
  onClearAll: () => void;
  onEscape: () => void;
  onCollapseAll: () => void;
  onExpandRows: (ids: NodeId[]) => void;
  /** Extra controls shown in the floating bar. */
  barControls?: ReactNode;
  /** Panel drawn over the top-right corner of the canvas. */
  overlay?: ReactNode;
}

/** Rows on screen that can still be opened (library rows cannot). */
function expandableRows(cards: readonly CardModel[]): NodeId[] {
  const ids: NodeId[] = [];
  for (const card of cards) for (const row of card.rows) if (row.canExpand && !row.expanded) ids.push(row.id);
  return ids;
}

export function Canvas({
  map, openCards, kinds, focusedCard, includeLibraries, hide, selection, mode, commit, lens, reveal,
  onToggle, onFocus, onDive, onPin, onClearAll, onEscape, onCollapseAll, onExpandRows, barControls, overlay,
}: CanvasProps) {
  const viewport = useViewport();
  const allCards = useMemo(() => buildCards(map, openCards, hide), [map, openCards, hide]);
  const cards = useMemo(
    () => selectCards(allCards, map, { focusedCard, includeLibraries }),
    [allCards, map, focusedCard, includeLibraries],
  );
  const rowCount = hasTooManyRows(cards);
  const { layout: target, error } = useLayout(cards);
  const layout = useAnimatedLayout(target);
  const links = useMemo(
    () => (layout ? nestingLinks(cards, layout.boxes) : []),
    [cards, layout],
  );
  const visible = useMemo(() => visibleRowIds(cards), [cards]);
  const collapsed = useMemo(() => collapsedRows(cards), [cards]);
  const { lines, highlight, commit: commitView, lens: lensView, ix } = useInteraction({
    map, visible, collapsed, kinds, selection, mode, commit, lens,
    handlers: { onPin, onToggle, onFocus, onDive },
  });
  const shapes = layout ? lineShapes(lines, cards, layout.boxes) : [];
  const selected = ix.selected;

  const { fit, centerElement, ref: hostRef } = viewport;
  const wantsFit = useRef(true);
  useEffect(() => {
    wantsFit.current = true;
  }, [map, focusedCard, includeLibraries]);
  useEffect(() => {
    if (target === null || !wantsFit.current) return;
    wantsFit.current = false;
    fit(target);
  }, [target, fit]);

  const scrolledTo = useRef(0);
  useEffect(() => {
    if (reveal === null || target === null || reveal.token === scrolledTo.current) return;
    const timer = setTimeout(() => {
      // Looked up inside this view only: a dive over it draws rows with the same ids.
      const row = hostRef.current?.querySelector(`[data-node-id="${CSS.escape(reveal.id)}"]`);
      if (!row) return;
      scrolledTo.current = reveal.token;
      centerElement(row);
    }, ANIMATION_MS + 30);
    return () => clearTimeout(timer);
  }, [reveal, target, centerElement, hostRef]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest(".card")) onClearAll();
  };

  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const selectedName = selected === null ? null : (map.nodes.get(selected.id)?.name ?? selected.id);

  return (
    <div className="canvas-wrap">
      <div
        ref={viewport.ref}
        className={`canvas-view zoom-${zoomLevel(viewport.transform.k)}${viewport.panning ? " panning" : ""}`}
        onClick={clearOnEmptyArea}
        {...viewport.handlers}
      >
        {error && <div className="error" role="alert">{error}</div>}
        <svg width="100%" height="100%" role="group" aria-label="Codemap">
          <g transform={`translate(${viewport.transform.x} ${viewport.transform.y}) scale(${viewport.transform.k})`}>
          <g className="nesting-lines">
            {links.map((link) => {
              const child = cardsById.get(link.toCard);
              const dimmed = child !== undefined && isCardDimmed(child, ix.emphasised);
              const mid = (link.x1 + link.x2) / 2;
              const d = `M${link.x1} ${link.y1} C${mid} ${link.y1} ${mid} ${link.y2} ${link.x2} ${link.y2}`;
              return <path key={link.toCard} d={d} className={dimmed ? "dimmed" : undefined} />;
            })}
          </g>
          <RelationshipLines shapes={shapes} highlight={highlight} markerPrefix="arrow" />
          {cards.map((card) => {
            const box = layout?.boxes.get(card.id);
            return box ? <Card key={card.id} card={card} box={box} focused={card.id === focusedCard} ix={ix} /> : null;
          })}
          </g>
        </svg>
      </div>
      {target !== null && needsMinimap(target, viewport.transform, viewport.size) && (
        <Minimap layout={target} transform={viewport.transform} view={viewport.size} onCenter={viewport.centerContent} />
      )}
      {rowCount !== null && (
        <div className="row-notice" role="status">
          {rowCount.toLocaleString()} rows are open; collapsing some cards keeps panning smooth.
          <button type="button" onClick={onCollapseAll}>Collapse all</button>
        </div>
      )}
      {overlay}
      <FloatingBar
        zoom={viewport.transform.k}
        onFit={() => target && fit(target)}
        onZoomOut={() => viewport.zoomBy(-1)}
        onZoomIn={() => viewport.zoomBy(1)}
        onActualSize={viewport.actualSize}
        onCollapseAll={onCollapseAll}
        onExpandLevel={() => onExpandRows(expandableRows(cards))}
      >
        {barControls}
      </FloatingBar>
      <StatusPill name={selectedName} pinned={sameSel(selected, selection.pinned)} result={highlight} commitText={lensView?.text ?? commitView?.text ?? null} />
    </div>
  );
}
