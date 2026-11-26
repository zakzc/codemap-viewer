import { useEffect, useMemo } from "react";
import type { MouseEvent } from "react";
import { sameSel, selectedOf } from "../highlight/selection.ts";
import type { Selection } from "../highlight/selection.ts";
import { computeHighlight } from "../highlight/traverse.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { nestingLinks } from "../layout/geometry.ts";
import { resolveLines } from "../model/resolve.ts";
import type { EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { Card } from "./Card.tsx";
import { buildCards } from "./cards.ts";
import { isCardDimmed } from "./interaction.ts";
import type { Degree, Interaction } from "./interaction.ts";
import { dashFor, lineShapes, visibleRowIds } from "./lines.ts";
import { StatusPill } from "./StatusPill.tsx";
import { useAnimatedLayout, useLayout } from "./useLayout.ts";
import { selectCards } from "./view.ts";
import "./canvas.css";

interface CanvasProps {
  map: LoadedMap;
  openCards: ReadonlySet<NodeId>;
  kinds: ReadonlySet<EdgeKind>;
  focusedCard: NodeId | null;
  includeLibraries: boolean;
  selection: Selection;
  mode: HighlightMode;
  onToggle: (id: string) => void;
  onFocus: (id: string) => void;
  onHover: Interaction["onHover"];
  onPin: Interaction["onPin"];
  onClearAll: () => void;
  onEscape: () => void;
}

type LineState = "normal" | "out" | "in" | "dim";

const LINE_ORDER: Record<LineState, number> = { dim: 0, normal: 1, out: 2, in: 2 };

export function Canvas({
  map, openCards, kinds, focusedCard, includeLibraries, selection, mode,
  onToggle, onFocus, onHover, onPin, onClearAll, onEscape,
}: CanvasProps) {
  const allCards = useMemo(() => buildCards(map, openCards), [map, openCards]);
  const cards = useMemo(
    () => selectCards(allCards, map, { focusedCard, includeLibraries }),
    [allCards, map, focusedCard, includeLibraries],
  );
  const { layout: target, error } = useLayout(cards);
  const layout = useAnimatedLayout(target);
  const links = useMemo(
    () => (layout ? nestingLinks(cards, layout.boxes) : []),
    [cards, layout],
  );
  const lines = useMemo(
    () => resolveLines(map.edges, map.indexes, visibleRowIds(cards), kinds),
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

  const ix: Interaction = {
    selected,
    pinned: selection.pinned,
    emphasised: highlight?.emphasised ?? null,
    degrees,
    connectedInside: highlight?.connectedInside ?? new Map(),
    onHover,
    onPin,
    onToggle,
    onFocus,
  };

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
      <div className="canvas-scroll" onClick={clearOnEmptyArea}>
        {error && <div className="error" role="alert">{error}</div>}
        <svg width={layout?.width ?? 0} height={layout?.height ?? 0} role="group" aria-label="Codemap">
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
        </svg>
      </div>
      <StatusPill name={selectedName} pinned={sameSel(selected, selection.pinned)} result={highlight} />
    </div>
  );
}
