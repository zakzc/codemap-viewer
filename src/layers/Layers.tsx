import { useEffect, useMemo } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { StatusPill } from "../canvas/StatusPill.tsx";
import { isRowDimmed, rowClasses } from "../canvas/interaction.ts";
import { sideLabel } from "../canvas/Row.tsx";
import { useInteraction } from "../canvas/useInteraction.ts";
import { ROW_NOTICE_LIMIT } from "../canvas/view.ts";
import { arcEdges, arcNodeIds } from "../graph/arcs.ts";
import type { Lens } from "../highlight/lens.ts";
import type { Selection, Sel } from "../highlight/selection.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { lineKey } from "../model/resolve.ts";
import type { Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { selectionKindOf } from "../tree/treeRows.ts";
import { CHIP_H, CHIP_W, fileLayers, layerEdges, layerGroups, layoutLayers } from "./layers.ts";
import "./layers.css";

const NO_HANDLER = () => {};
const NO_IDS: ReadonlySet<NodeId> = new Set();
const BAND_W = 1000;
const GUTTER = 170;
const MAX_NAME = 20;

interface LayersProps {
  map: LoadedMap;
  kinds: ReadonlySet<EdgeKind>;
  selection: Selection;
  mode: HighlightMode;
  commit: Commit | null;
  lens: Lens | null;
  includeLibraries: boolean;
  onPin: (sel: Sel) => void;
  onClearAll: () => void;
  onEscape: () => void;
  barControls?: ReactNode;
  overlay?: ReactNode;
}

function shortName(name: string): string {
  return name.length <= MAX_NAME ? name : `${name.slice(0, MAX_NAME - 1)}…`;
}

/** Layers by node kind (UI, Logic, Server, Libraries): files in the band of their symbols, grouped by package; arrows between bands with counts, against the flow in the accent colour. */
export function Layers({ map, kinds, selection, mode, commit, lens, includeLibraries, onPin, onClearAll, onEscape, barControls, overlay }: LayersProps) {
  const ids = useMemo(() => arcNodeIds(map, "file", includeLibraries), [map, includeLibraries]);
  const idSet = useMemo(() => new Set<NodeId>(ids), [ids]);
  const edges = useMemo(() => arcEdges(map, idSet), [map, idSet]);
  const { lines, highlight, commit: commitView, lens: lensView, ix } = useInteraction({
    map, visible: idSet, collapsed: NO_IDS, kinds, edges, selection, mode, commit, lens,
    handlers: { onPin, onToggle: NO_HANDLER, onFocus: NO_HANDLER },
  });
  const layers = useMemo(() => fileLayers(map, ids), [map, ids]);
  const layout = useMemo(() => layoutLayers(layerGroups(map, ids, layers), BAND_W), [map, ids, layers]);
  const arrows = useMemo(() => layerEdges(lines, layers), [lines, layers]);
  const litArrows = useMemo(() => {
    if (highlight === null) return null;
    const lit = lines.filter((line) => {
      const key = lineKey(line);
      return highlight.outgoing.has(key) || highlight.incoming.has(key);
    });
    return new Set(layerEdges(lit, layers).map((edge) => `${edge.from}>${edge.to}`));
  }, [highlight, lines, layers]);
  const pinnedId = selection.pinned?.id ?? null;

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest(".ly-chip")) onClearAll();
  };

  const bandY = new Map(layout.bands.map((band) => [band.id, band.y + band.h / 2]));
  const selected = ix.selected;
  const selectedName = selected === null ? null : (map.nodes.get(selected.id)?.name ?? selected.id);

  const chipView = (chip: (typeof layout.chips)[number]) => {
    const node = map.nodes.get(chip.id);
    if (node === undefined) return null;
    const side = ix.side.get(chip.id);
    const degree = ix.degrees.get(chip.id);
    const classes = ["ly-chip", ...rowClasses(side, isRowDimmed(chip.id, ix.emphasised), pinnedId === chip.id)];
    const pin = () => onPin({ id: chip.id, kind: selectionKindOf(node.kind) });
    return (
      <g
        key={chip.id}
        className={classes.join(" ")}
        transform={`translate(${chip.x} ${chip.y})`}
        data-node-id={chip.id}
        role="button"
        tabIndex={0}
        aria-pressed={pinnedId === chip.id}
        aria-label={`${node.name}, ${chip.layer} layer, ${degree?.out ?? 0} outgoing, ${degree?.in ?? 0} incoming${sideLabel(side)}`}
        onClick={(event) => {
          event.stopPropagation();
          pin();
        }}
        onKeyDown={(event: KeyboardEvent<SVGGElement>) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            pin();
          }
        }}
      >
        <title>{`${node.name} (${chip.layer})`}</title>
        <rect width={CHIP_W} height={CHIP_H} rx={5} />
        <text x={8} y={CHIP_H / 2}>{shortName(node.name)}</text>
      </g>
    );
  };

  return (
    <div className="canvas-wrap tree-wrap">
      <div className="tree-view">
        {ids.length > ROW_NOTICE_LIMIT && (
          <div className="row-notice" role="status">{ids.length.toLocaleString()} items; the bands are long. Use Search or a lens to find a part.</div>
        )}
        <div className="ly-scroll" onClick={clearOnEmptyArea}>
          {layout.bands.length === 0 && <p className="empty">Nothing to layer: no files in this map.</p>}
          <svg className="ly-svg" viewBox={`0 0 ${BAND_W + GUTTER} ${Math.max(1, layout.height)}`} width="100%" role="group" aria-label="Layers">
            <defs>
              {(["flow", "against"] as const).map((name) => (
                <marker key={name} id={`ly-arrow-${name}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                  <path d="M0 1 L10 5 L0 9 z" className={`ly-head-${name}`} />
                </marker>
              ))}
            </defs>
            {layout.bands.map((band) => (
              <g key={band.id} className="ly-band">
                <rect x={0} y={band.y} width={BAND_W} height={band.h} rx={8} />
                <text className="ly-band-label" x={12} y={band.y + 14}>{band.label}</text>
              </g>
            ))}
            {layout.titles.map((title) => (
              <text key={`${title.layer}:${title.key}`} className="ly-group" x={title.x} y={title.y}>{title.name}</text>
            ))}
            <g className="ly-arrows">
              {arrows.map((edge, index) => {
                const y1 = (bandY.get(edge.from) ?? 0) + ((index % 3) - 1) * 8;
                const y2 = (bandY.get(edge.to) ?? 0) + ((index % 3) - 1) * 8;
                const x = BAND_W + 24 + (index % 5) * 24;
                const key = `${edge.from}>${edge.to}`;
                const state = litArrows === null ? "" : (litArrows.has(key) ? " ly-lit" : " ly-dim");
                const kind = edge.against ? "against" : "flow";
                return (
                  <g key={key} className={`ly-arrow ly-${kind}${state}`}>
                    <title>{`${edge.from} → ${edge.to}: ${edge.count} link${edge.count === 1 ? "" : "s"}${edge.against ? " (against the flow)" : ""}`}</title>
                    <path d={`M${BAND_W} ${y1} C${x} ${y1} ${x} ${y2} ${BAND_W} ${y2}`} markerEnd={`url(#ly-arrow-${kind})`} />
                    <text x={x - 2} y={(y1 + y2) / 2} textAnchor="end">×{edge.count}</text>
                  </g>
                );
              })}
            </g>
            {layout.chips.map(chipView)}
          </svg>
        </div>
      </div>
      {overlay}
      <div className="floating-bar" role="toolbar" aria-label="Layers controls" onClick={(event) => event.stopPropagation()}>
        {barControls}
      </div>
      <StatusPill name={selectedName} pinned={selection.pinned !== null} result={highlight} commitText={lensView?.text ?? commitView?.text ?? null} />
    </div>
  );
}
