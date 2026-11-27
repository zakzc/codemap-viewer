import { useEffect, useMemo, useRef } from "react";
import type { MouseEvent, ReactNode } from "react";
import { sameSel, selectedOf } from "../highlight/selection.ts";
import type { Selection } from "../highlight/selection.ts";
import { lensResult } from "../highlight/lens.ts";
import type { Lens } from "../highlight/lens.ts";
import { computeHighlight } from "../highlight/traverse.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { nestingLinks } from "../layout/geometry.ts";
import { commitFiles } from "../model/history.ts";
import { nearestVisible, resolveLines } from "../model/resolve.ts";
import { linkEdges } from "../model/sharding.ts";
import type { Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { Card } from "./Card.tsx";
import { FloatingBar } from "./FloatingBar.tsx";
import { Minimap, needsMinimap } from "./Minimap.tsx";
import { buildCards } from "./cards.ts";
import type { CardModel } from "./cards.ts";
import { isCardDimmed, pathSides } from "./interaction.ts";
import type { Degree, Interaction, Side } from "./interaction.ts";
import { dashFor, lineShapes, visibleRowIds } from "./lines.ts";
import { StatusPill } from "./StatusPill.tsx";
import { ANIMATION_MS, useAnimatedLayout, useLayout } from "./useLayout.ts";
import { useViewport } from "./useViewport.ts";
import { hasTooManyRows, selectCards } from "./view.ts";
import "./canvas.css";

interface CanvasProps {
  map: LoadedMap;
  openCards: ReadonlySet<NodeId>;
  kinds: ReadonlySet<EdgeKind>;
  focusedCard: NodeId | null;
  includeLibraries: boolean;
  selection: Selection;
  mode: HighlightMode;
  /** Commit whose changed files stay lit while the rest dims. */
  commit: Commit | null;
  /** Feature, tool or load path whose items stay lit while the rest dims. */
  lens: Lens | null;
  reveal: { id: NodeId; token: number } | null;
  onToggle: (id: string) => void;
  onFocus: (id: string) => void;
  onHover: Interaction["onHover"];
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

type LineState = "normal" | "out" | "in" | "dim";

/** Rows on screen that can still be opened (library rows cannot). */
function expandableRows(cards: readonly CardModel[]): NodeId[] {
  const ids: NodeId[] = [];
  for (const card of cards) for (const row of card.rows) if (row.canExpand && !row.expanded) ids.push(row.id);
  return ids;
}

const NO_SIDE: ReadonlyMap<NodeId, Side> = new Map();
const NO_ORDER: ReadonlyMap<NodeId, number> = new Map();

const LINE_ORDER: Record<LineState, number> = { dim: 0, normal: 1, out: 2, in: 2 };

export function Canvas({
  map, openCards, kinds, focusedCard, includeLibraries, selection, mode, commit, lens, reveal,
  onToggle, onFocus, onHover, onPin, onClearAll, onEscape, onCollapseAll, onExpandRows, barControls, overlay,
}: CanvasProps) {
  const viewport = useViewport();
  const allCards = useMemo(() => buildCards(map, openCards), [map, openCards]);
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
  const lines = useMemo(
    () => resolveLines(linkEdges(map), map.indexes, visibleRowIds(cards), kinds),
    [map, cards, kinds],
  );
  const shapes = layout ? lineShapes(lines, cards, layout.boxes) : [];

  const degrees = useMemo(() => {
    const found = new Map<NodeId, Degree>();
    const bump = (id: NodeId, key: keyof Degree) => {
      const degree = found.get(id) ?? { out: 0, in: 0 };
      degree[key] += 1;
      found.set(id, degree);
    };
    for (const line of lines) {
      bump(line.from, "out");
      bump(line.to, "in");
    }
    return found;
  }, [lines]);

  const selected = selectedOf(selection);
  const highlight = useMemo(() => {
    if (selected === null) return null;
    const collapsed = new Set<NodeId>();
    for (const card of cards) for (const row of card.rows) if (row.canExpand && !row.expanded) collapsed.add(row.id);
    return computeHighlight(selected, mode, lines, map.indexes, collapsed);
  }, [selected, mode, lines, cards, map.indexes]);

  const commitView = useMemo(() => {
    if (commit === null) return null;
    const { present, missing } = commitFiles(commit, map.nodes);
    const visible = visibleRowIds(cards);
    const lit = new Set<NodeId>();
    for (const file of present) {
      const row = nearestVisible(file, map.indexes, visible);
      if (row === null) continue;
      lit.add(row);
      for (const ancestor of map.indexes.ancestors.get(row) ?? []) lit.add(ancestor);
    }
    return { lit, text: `${commit.hash.slice(0, 7)} ${commit.subject}: ${present.length} files${missing.length > 0 ? `, ${missing.length} not in map` : ""}` };
  }, [commit, map, cards]);

  const sides = useMemo(() => (highlight === null ? NO_SIDE : pathSides(highlight.before, highlight.after)), [highlight]);

  const lensView = useMemo(() => {
    if (lens === null) return null;
    const result = lensResult(map, lens);
    if (result === null) return null;
    const visible = visibleRowIds(cards);
    const lit = new Set<NodeId>();
    const order = new Map<NodeId, number>();
    for (const item of result.items) {
      const row = nearestVisible(item.id, map.indexes, visible);
      if (row === null) continue;
      lit.add(row);
      for (const ancestor of map.indexes.ancestors.get(row) ?? []) lit.add(ancestor);
      if (item.order !== undefined && row === item.id) order.set(row, item.order);
    }
    return { lit, order, text: result.text };
  }, [lens, map, cards]);

  const ix: Interaction = {
    selected,
    pinned: selection.pinned,
    emphasised: highlight?.emphasised ?? lensView?.lit ?? commitView?.lit ?? null,
    order: lensView?.order ?? NO_ORDER,
    degrees,
    side: sides,
    connectedInside: highlight?.connectedInside ?? new Map(),
    onHover,
    onPin,
    onToggle,
    onFocus,
  };

  const { fit, centerElement } = viewport;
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
      const row = document.querySelector(`[data-node-id="${CSS.escape(reveal.id)}"]`);
      if (row === null) return;
      scrolledTo.current = reveal.token;
      centerElement(row);
    }, ANIMATION_MS + 30);
    return () => clearTimeout(timer);
  }, [reveal, target, centerElement]);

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

  const lineState = (key: string): LineState => {
    if (highlight === null) return "normal";
    if (highlight.outgoing.has(key)) return "out";
    if (highlight.incoming.has(key)) return "in";
    return "dim";
  };
  const orderedShapes = [...shapes].sort((a, b) => LINE_ORDER[lineState(a.key)] - LINE_ORDER[lineState(b.key)]);
  const cardsById = new Map(cards.map((card) => [card.id, card]));
  const selectedName = selected === null ? null : (map.nodes.get(selected.id)?.name ?? selected.id);

  return (
    <div className="canvas-wrap">
      <div
        ref={viewport.ref}
        className={viewport.panning ? "canvas-view panning" : "canvas-view"}
        onClick={clearOnEmptyArea}
        {...viewport.handlers}
      >
        {error && <div className="error" role="alert">{error}</div>}
        <svg width="100%" height="100%" role="group" aria-label="Codemap">
          <defs>
            {(["normal", "out", "in"] as const).map((state) => (
              <marker
                key={state}
                id={`arrow-${state}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto"
              >
                <path d="M0 1 L10 5 L0 9 z" className={`arrowhead arrowhead-${state}`} />
              </marker>
            ))}
          </defs>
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
          <g className="relationship-lines">
            {orderedShapes.map((shape) => {
              const state = lineState(shape.key);
              return (
                <g key={shape.key} className={`line-${state}`}>
                  <title>{`${shape.kind}${shape.count > 1 ? ` ×${shape.count}` : ""} (${shape.confidence})`}</title>
                  <path
                    d={shape.d}
                    strokeDasharray={dashFor(shape.confidence)}
                    markerEnd={`url(#arrow-${state === "dim" ? "normal" : state})`}
                  />
                  {shape.count > 1 && state !== "dim" && (
                    <text className="line-count" x={shape.labelX} y={shape.labelY} textAnchor="middle">×{shape.count}</text>
                  )}
                </g>
              );
            })}
          </g>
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
