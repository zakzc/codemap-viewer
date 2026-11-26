import { useMemo } from "react";
import { nestingLinks } from "../layout/geometry.ts";
import type { LoadedMap, NodeId } from "../model/types.ts";
import { Card } from "./Card.tsx";
import { buildCards } from "./cards.ts";
import { useAnimatedLayout, useLayout } from "./useLayout.ts";
import "./canvas.css";

interface CanvasProps {
  map: LoadedMap;
  openCards: ReadonlySet<NodeId>;
  onToggle: (id: string) => void;
}

export function Canvas({ map, openCards, onToggle }: CanvasProps) {
  const cards = useMemo(() => buildCards(map, openCards), [map, openCards]);
  const { layout: target, error } = useLayout(cards);
  const layout = useAnimatedLayout(target);
  const links = useMemo(
    () => (layout ? nestingLinks(cards, layout.boxes) : []),
    [cards, layout],
  );

  return (
    <div className="canvas-scroll">
      {error && <div className="error" role="alert">{error}</div>}
      <svg width={layout?.width ?? 0} height={layout?.height ?? 0} role="group" aria-label="Codemap">
        <g className="nesting-lines">
          {links.map((link) => {
            const mid = (link.x1 + link.x2) / 2;
            const d = `M${link.x1} ${link.y1} C${mid} ${link.y1} ${mid} ${link.y2} ${link.x2} ${link.y2}`;
            return <path key={link.toCard} d={d} />;
          })}
        </g>
        {cards.map((card) => {
          const box = layout?.boxes.get(card.id);
          return box ? <Card key={card.id} card={card} box={box} onToggle={onToggle} /> : null;
        })}
      </svg>
    </div>
  );
}
