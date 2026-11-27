import type { PointerEvent } from "react";
import type { Layout } from "../layout/geometry.ts";
import { visibleRect } from "./viewport.ts";
import type { Size, Transform } from "./viewport.ts";

const WIDTH = 180;
const HEIGHT = 120;

interface MinimapProps {
  layout: Layout;
  transform: Transform;
  view: Size;
  onCenter: (x: number, y: number) => void;
}

/** True when part of the content is off screen, which is when the overview helps. */
export function needsMinimap(layout: Layout, transform: Transform, view: Size): boolean {
  const seen = visibleRect(transform, view);
  return seen.x > 0 || seen.y > 0 || seen.x + seen.width < layout.width || seen.y + seen.height < layout.height;
}

/** Overview of all cards with the visible area outlined; press or drag to move the view. */
export function Minimap({ layout, transform, view, onCenter }: MinimapProps) {
  const seen = visibleRect(transform, view);
  const x0 = Math.min(0, seen.x);
  const y0 = Math.min(0, seen.y);
  const width = Math.max(layout.width, seen.x + seen.width) - x0;
  const height = Math.max(layout.height, seen.y + seen.height) - y0;
  if (width <= 0 || height <= 0) return null;

  const move = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scale = Math.max(width / rect.width, height / rect.height);
    const offsetX = (rect.width - width / scale) / 2;
    const offsetY = (rect.height - height / scale) / 2;
    onCenter(x0 + (event.clientX - rect.left - offsetX) * scale, y0 + (event.clientY - rect.top - offsetY) * scale);
  };

  return (
    <svg
      className="minimap"
      width={WIDTH}
      height={HEIGHT}
      viewBox={`${x0} ${y0} ${width} ${height}`}
      role="img"
      aria-label="Minimap"
      onPointerDown={(event) => {
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={(event) => {
        if (event.buttons === 1) move(event);
      }}
    >
      {[...layout.boxes.entries()].map(([id, box]) => (
        <rect key={id} className="minimap-card" x={box.x} y={box.y} width={box.width} height={box.height} />
      ))}
      <rect className="minimap-view" x={seen.x} y={seen.y} width={seen.width} height={seen.height} />
    </svg>
  );
}
