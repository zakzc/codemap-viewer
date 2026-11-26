import { useEffect, useMemo } from "react";
import type { MouseEvent } from "react";
import { nestingLinks } from "../layout/geometry.ts";
import { resolveLines } from "../model/resolve.ts";
import type { EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { Card } from "./Card.tsx";
import { buildCards } from "./cards.ts";
import { selectCards } from "./view.ts";
import { dashFor, lineShapes, visibleRowIds } from "./lines.ts";
import { useAnimatedLayout, useLayout } from "./useLayout.ts";
import "./canvas.css";

interface CanvasProps {
  map: LoadedMap;
  openCards: ReadonlySet<NodeId>;
  kinds: ReadonlySet<EdgeKind>;
  focusedCard: NodeId | null;
  includeLibraries: boolean;
  onToggle: (id: string) => void;
  onFocus: (id: string) => void;
  onClearFocus: () => void;
}

export function Canvas({ map, openCards, kinds, focusedCard, includeLibraries, onToggle, onFocus, onClearFocus }: CanvasProps) {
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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClearFocus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClearFocus]);

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest(".card")) onClearFocus();
  };

  return (
    <div className="canvas-scroll" onClick={clearOnEmptyArea}>
      {error && <div className="error" role="alert">{error}</div>}
      <svg width={layout?.width ?? 0} height={layout?.height ?? 0} role="group" aria-label="Codemap">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 1 L10 5 L0 9 z" className="arrowhead" />
          </marker>
        </defs>
        <g className="nesting-lines">
          {links.map((link) => {
            const mid = (link.x1 + link.x2) / 2;
            const d = `M${link.x1} ${link.y1} C${mid} ${link.y1} ${mid} ${link.y2} ${link.x2} ${link.y2}`;
            return <path key={link.toCard} d={d} />;
          })}
        </g>
        <g className="relationship-lines">
          {shapes.map((shape) => (
            <g key={shape.key}>
              <title>{`${shape.kind}${shape.count > 1 ? ` ×${shape.count}` : ""} (${shape.confidence})`}</title>
              <path d={shape.d} strokeDasharray={dashFor(shape.confidence)} markerEnd="url(#arrow)" />
              {shape.count > 1 && (
                <text className="line-count" x={shape.labelX} y={shape.labelY} textAnchor="middle">×{shape.count}</text>
              )}
            </g>
          ))}
        </g>
        {cards.map((card) => {
          const box = layout?.boxes.get(card.id);
          return box ? <Card key={card.id} card={card} box={box} focused={card.id === focusedCard} onToggle={onToggle} onFocus={onFocus} /> : null;
        })}
      </svg>
    </div>
  );
}
