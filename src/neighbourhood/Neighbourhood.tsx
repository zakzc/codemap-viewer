import { useEffect, useMemo } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { FloatingBar } from "../canvas/FloatingBar.tsx";
import { KindFilter } from "../canvas/KindFilter.tsx";
import { kindIcon } from "../canvas/Row.tsx";
import { commitView, lensView } from "../canvas/derive.ts";
import { useViewport } from "../canvas/useViewport.ts";
import type { Lens } from "../highlight/lens.ts";
import type { Sel } from "../highlight/selection.ts";
import { shardNote } from "../issues/issues.ts";
import type { Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { selectionKindOf } from "../tree/treeRows.ts";
import { BOX_H, buildNeighbourhood, layoutNeighbourhood } from "./neighbourhood.ts";
import type { NeighbourBox } from "./neighbourhood.ts";
import "./neighbourhood.css";

const MAX_NAME = 24;

interface NeighbourhoodProps {
  map: LoadedMap;
  /** The item in the middle; null when nothing is pinned. */
  pinnedId: NodeId | null;
  kinds: ReadonlySet<EdgeKind>;
  includeLibraries: boolean;
  commit: Commit | null;
  lens: Lens | null;
  /** Pins without ever unpinning: a click moves the item to the middle. */
  onPin: (sel: Sel) => void;
  onToggleKind: (kind: EdgeKind) => void;
  onClearAll: () => void;
  onEscape: () => void;
  overlay?: ReactNode;
}

function shortName(name: string): string {
  return name.length <= MAX_NAME ? name : `${name.slice(0, MAX_NAME - 1)}…`;
}

const SIDE_TEXT = { source: "uses the centre", center: "in the middle", target: "used by the centre" } as const;

/** The clicked item in the middle, what uses it on the left and what it uses on the right. */
export function Neighbourhood({ map, pinnedId, kinds, includeLibraries, commit, lens, onPin, onToggleKind, onClearAll, onEscape, overlay }: NeighbourhoodProps) {
  // A pin that is not a node of the map (a tool group) has no neighbourhood.
  const found = useMemo(
    () => (pinnedId === null ? undefined : buildNeighbourhood(map, pinnedId, kinds, includeLibraries)),
    [map, pinnedId, kinds, includeLibraries],
  );
  const connected = found !== undefined && found.sources.length + found.targets.length > 0;
  const drawn = useMemo(() => (found === undefined ? null : layoutNeighbourhood(found)), [found]);
  const lit = useMemo(() => {
    const shown = new Set<NodeId>(drawn?.boxes.map((box) => box.id));
    if (lens !== null) return lensView(lens, map, shown)?.lit ?? null;
    if (commit !== null) return commitView(commit, map, shown).lit;
    return null;
  }, [drawn, lens, commit, map]);

  const viewport = useViewport();
  const { fit } = viewport;
  const measured = viewport.size.width > 0;
  useEffect(() => {
    if (measured && drawn !== null) fit(drawn);
  }, [drawn, measured, fit]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest(".nb-box")) onClearAll();
  };

  const box = (item: NeighbourBox) => {
    const node = map.nodes.get(item.id);
    if (node === undefined) return null;
    const pin = () => onPin({ id: item.id, kind: selectionKindOf(node.kind) });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      pin();
    };
    const links = item.count === undefined ? "" : `${item.kinds.join(", ")} ×${item.count}`;
    const classes = ["nb-box", `nb-${item.side}`];
    if (lit !== null && !lit.has(item.id)) classes.push("dimmed");
    return (
      <g
        key={`${item.side} ${item.id}`}
        className={classes.join(" ")}
        transform={`translate(${item.x} ${item.y})`}
        role="button"
        tabIndex={0}
        aria-pressed={item.side === "center"}
        aria-label={`${node.name}, ${node.kind}, ${SIDE_TEXT[item.side]}${links === "" ? "" : `, ${links}`}`}
        onClick={pin}
        onKeyDown={onKeyDown}
      >
        <title>{`${node.path ?? node.name}${links === "" ? "" : ` — ${links}`}`}</title>
        <rect width={item.width} height={BOX_H} rx={7} />
        <text className="nb-name" x={12} y={15}>{kindIcon(node.kind)} {shortName(node.name)}</text>
        <text className="nb-sub" x={12} y={32}>{node.kind}{item.count !== undefined && item.count > 1 ? ` · ×${item.count}` : ""}</text>
      </g>
    );
  };

  const partial = shardNote(map);
  const empty = found === undefined
    ? "Pin an item to see what is around it."
    : connected ? null : "Nothing connects to this item with the current Kinds and libraries.";

  return (
    <div className="canvas-wrap nb-wrap">
      <div className="nb-notes" role="status">
        {found !== undefined && connected && <p>Direct links of {map.nodes.get(found.center)?.name ?? found.center}: used by on the left, uses on the right.</p>}
        {partial !== undefined && <p>{partial}</p>}
        {empty !== null && <p>{empty}</p>}
      </div>
      <div ref={viewport.ref} className={viewport.panning ? "canvas-view panning" : "canvas-view"} onClick={clearOnEmptyArea} {...viewport.handlers}>
        <svg width="100%" height="100%" role="group" aria-label="Neighbourhood">
          <defs>
            {(["source", "target"] as const).map((side) => (
              <marker key={side} id={`nb-arrow-${side}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0 1 L10 5 L0 9 z" className={`nb-arrow-${side}`} />
              </marker>
            ))}
          </defs>
          {drawn !== null && (
            <g transform={`translate(${viewport.transform.x} ${viewport.transform.y}) scale(${viewport.transform.k})`}>
              {drawn.links.map((link) => (
                <path
                  key={`${link.side} ${link.id}`}
                  className={`nb-link nb-link-${link.side}${lit !== null && !lit.has(link.id) ? " dimmed" : ""}`}
                  d={link.d}
                  markerEnd={`url(#nb-arrow-${link.side})`}
                />
              ))}
              {drawn.boxes.map(box)}
              {drawn.more.map((more) => (
                <text key={more.side} className="nb-more" x={more.x} y={more.y} textAnchor="middle">+{more.count.toLocaleString()} more</text>
              ))}
            </g>
          )}
        </svg>
      </div>
      {overlay}
      <FloatingBar
        zoom={viewport.transform.k}
        onFit={() => drawn !== null && fit(drawn)}
        onZoomOut={() => viewport.zoomBy(-1)}
        onZoomIn={() => viewport.zoomBy(1)}
        onActualSize={viewport.actualSize}
      >
        <span className="bar-sep" aria-hidden="true" />
        <details className="bar-menu">
          <summary>Kinds</summary>
          <KindFilter selected={kinds} onToggle={onToggleKind} />
        </details>
      </FloatingBar>
    </div>
  );
}
