import { useCallback, useEffect, useMemo, useRef } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { childNodes } from "../canvas/cards.ts";
import { FloatingBar } from "../canvas/FloatingBar.tsx";
import { StatusPill } from "../canvas/StatusPill.tsx";
import { isRowDimmed, rowClasses } from "../canvas/interaction.ts";
import { sideLabel } from "../canvas/Row.tsx";
import { useInteraction } from "../canvas/useInteraction.ts";
import { useViewport } from "../canvas/useViewport.ts";
import { ROW_NOTICE_LIMIT } from "../canvas/view.ts";
import type { Lens } from "../highlight/lens.ts";
import type { Selection, Sel } from "../highlight/selection.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { nearestVisible } from "../model/resolve.ts";
import { linkEdges } from "../model/sharding.ts";
import type { CodeNode, Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { buildNestedBoxes } from "../nested/nestedBoxes.ts";
import { Breadcrumb } from "../tree/Breadcrumb.tsx";
import { litLibraryGroups, treeEdges } from "../tree/libraryLinks.ts";
import { buildTreeRows, selectionKindOf } from "../tree/treeRows.ts";
import type { TreeRow, TreeRowKind } from "../tree/treeRows.ts";
import { NODE_H, NODE_W, layoutChart } from "./chartLayout.ts";
import type { ChartNode } from "./chartLayout.ts";
import "./chart.css";

const NO_HANDLER = () => {};
const MAX_NAME = 19;
const LEGEND_H = 64;

interface TreeChartProps {
  map: LoadedMap;
  kinds: ReadonlySet<EdgeKind>;
  selection: Selection;
  mode: HighlightMode;
  commit: Commit | null;
  lens: Lens | null;
  includeLibraries: boolean;
  /** Nodes to leave out (Public only). */
  hide?: (node: CodeNode) => boolean;
  showDescriptions: boolean;
  expanded: ReadonlySet<NodeId>;
  isolated: NodeId | null;
  reveal: { id: NodeId; token: number } | null;
  onToggle: (id: NodeId) => void;
  onIsolate: (id: NodeId | null) => void;
  onPin: (sel: Sel) => void;
  onClearAll: () => void;
  onEscape: () => void;
  onCollapseAll: () => void;
  onExpandLevel: (ids: NodeId[]) => void;
  barControls?: ReactNode;
  overlay?: ReactNode;
}

const TAGS: Partial<Record<TreeRowKind, string>> = {
  project: "ROOT", package: "PKG", directory: "DIR", file: "FILE", libraries: "LIBS", "library-group": "LIB", component: "CMP", function: "FN", external: "LIB",
};

function tagOf(kind: TreeRowKind): string {
  return TAGS[kind] ?? kind.toUpperCase().slice(0, 6);
}

/** Root (the first tier), folders (they hold things) or leaves (files, symbols, libraries): the three looks of the diagram. */
function looksLike(node: ChartNode): "root" | "folder" | "leaf" {
  if (node.depth === 0 && node.row.canExpand && node.row.kind !== "libraries") return "root";
  if (node.row.kind === "project" || node.row.kind === "package" || node.row.kind === "directory" || node.row.kind === "libraries" || node.row.kind === "library-group") return "folder";
  return "leaf";
}

const LEGEND_TEXT = { root: "Root · first tier", folder: "Folder · package", leaf: "File · symbol · library" } as const;

/** Text of the round button: − when open, +N (the hidden children) when closed. */
function toggleText(expanded: boolean, hidden: number): string {
  if (expanded) return "−";
  if (hidden === 0) return "+";
  return `+${Math.min(hidden, 99)}`;
}

function subLabel(row: TreeRow): string {
  return [row.loc === undefined ? "" : `${row.loc.toLocaleString()} loc`, row.detail ?? "", ...row.badges].filter(Boolean).join(" · ");
}

function shortName(name: string): string {
  return name.length <= MAX_NAME ? name : `${name.slice(0, MAX_NAME - 1)}…`;
}

/** The containment tree as a top-down diagram (as diagram-design's `tree`): a box per folder, file and symbol, orthogonal connectors, tiers on the left. */
export function TreeChart({
  map, kinds, selection, mode, commit, lens, includeLibraries, hide, showDescriptions, expanded, isolated, reveal,
  onToggle, onIsolate, onPin, onClearAll, onEscape, onCollapseAll, onExpandLevel, barControls, overlay,
}: TreeChartProps) {
  const rows = useMemo(() => buildTreeRows(map, expanded, { isolated, includeLibraries, hide }), [map, expanded, isolated, includeLibraries, hide]);
  const layout = useMemo(() => layoutChart(buildNestedBoxes(rows)), [rows]);
  const visible = useMemo(() => new Set<NodeId>(rows.map((row) => row.id)), [rows]);
  const collapsed = useMemo(() => new Set<NodeId>(rows.filter((row) => row.canExpand && !row.expanded).map((row) => row.id)), [rows]);
  const edges = useMemo(() => treeEdges(map, linkEdges(map), visible), [map, visible]);
  const { highlight, commit: commitView, lens: lensView, ix: base } = useInteraction({
    map, visible, collapsed, kinds, edges, selection, mode, commit, lens,
    handlers: { onPin, onToggle, onFocus: NO_HANDLER },
  });
  const emphasised = useMemo(() => litLibraryGroups(map, base.emphasised), [map, base.emphasised]);
  const ix = { ...base, emphasised };
  const pinnedId = selection.pinned?.id ?? null;
  const size = useMemo(() => ({ width: layout.width, height: layout.height + LEGEND_H }), [layout]);

  const viewport = useViewport();
  const { fit, centerElement } = viewport;
  const wantsFit = useRef(true);
  useEffect(() => {
    wantsFit.current = true;
  }, [map, isolated, includeLibraries]);
  useEffect(() => {
    if (!wantsFit.current || layout.width === 0) return;
    wantsFit.current = false;
    fit(size);
  }, [layout, size, fit]);

  const handled = useRef(reveal?.token ?? 0);
  const centerTarget = useRef<string | null>(pinnedId);
  const tryCenter = useCallback(() => {
    const target = centerTarget.current;
    if (target === null) return;
    const element = document.querySelector(`[data-node-id="${CSS.escape(target)}"]`);
    if (element === null) return;
    centerTarget.current = null;
    centerElement(element);
  }, [centerElement]);
  useEffect(() => {
    if (reveal === null || reveal.token === handled.current) return;
    handled.current = reveal.token;
    centerTarget.current = nearestVisible(reveal.id, map.indexes, visible);
    tryCenter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal]);
  useEffect(tryCenter, [layout, tryCenter]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest(".ch-node")) onClearAll();
  };

  const nodeView = (node: ChartNode) => {
    const { row } = node;
    const side = ix.side.get(row.id);
    const degree = ix.degrees.get(row.id);
    const look = looksLike(node);
    const classes = ["ch-node", `ch-${look}`, ...rowClasses(side, isRowDimmed(row.id, ix.emphasised), pinnedId === row.id)];
    const pin = () => onPin({ id: row.id, kind: selectionKindOf(row.kind) });
    const hidden = row.canExpand && !row.expanded ? childNodes(map, row.id, hide).length : 0;
    const sub = showDescriptions && row.description !== undefined ? row.description : subLabel(row);
    return (
      <g
        key={row.id}
        className={classes.join(" ")}
        transform={`translate(${node.x} ${node.y})`}
        data-node-id={row.id}
        role="button"
        tabIndex={0}
        aria-pressed={pinnedId === row.id}
        aria-expanded={row.canExpand ? row.expanded : undefined}
        aria-label={`${row.name}, ${row.kind}, ${degree?.out ?? 0} outgoing, ${degree?.in ?? 0} incoming${sideLabel(side)}`}
        onClick={(event) => {
          event.stopPropagation();
          pin();
        }}
        onDoubleClick={row.canExpand ? () => onIsolate(row.id) : undefined}
        onKeyDown={(event: KeyboardEvent<SVGGElement>) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            pin();
          } else if (event.key === "ArrowRight" && row.canExpand && !row.expanded) {
            event.preventDefault();
            onToggle(row.id);
          } else if (event.key === "ArrowLeft" && row.expanded) {
            event.preventDefault();
            onToggle(row.id);
          }
        }}
      >
        <title>{`${row.name} (${row.kind})${row.description === undefined ? "" : ` — ${row.description}`}${row.canExpand ? " — double-click to show only this" : ""}`}</title>
        <rect className="ch-box" width={NODE_W} height={NODE_H} rx={10} />
        <rect className="ch-tag" x={10} y={9} width={tagOf(row.kind).length * 7 + 12} height={16} rx={4} />
        <text className="ch-tag-text" x={16} y={17}>{tagOf(row.kind)}</text>
        <text className="ch-name" x={NODE_W / 2} y={sub === "" ? 43 : 38} textAnchor="middle">{shortName(row.name)}</text>
        {sub !== "" && <text className="ch-sub" x={NODE_W / 2} y={54} textAnchor="middle">{sub.length > 30 ? `${sub.slice(0, 29)}…` : sub}</text>}
        {(degree?.in ?? 0) + (degree?.out ?? 0) > 0 && (
          <text className="ch-counts" x={NODE_W - 10} y={17} textAnchor="end">
            <tspan className="in">↓{degree?.in ?? 0}</tspan> <tspan className="out">↑{degree?.out ?? 0}</tspan>
          </text>
        )}
        {row.canExpand && (
          <g
            className="ch-toggle"
            transform={`translate(${NODE_W / 2} ${NODE_H})`}
            aria-hidden="true"
            onClick={(event) => {
              event.stopPropagation();
              onToggle(row.id);
            }}
          >
            <title>{`${row.expanded ? "Collapse" : "Expand"} ${row.name}`}</title>
            <circle r={10} />
            <text textAnchor="middle" y={0.5}>{toggleText(row.expanded, hidden)}</text>
          </g>
        )}
      </g>
    );
  };

  const selected = ix.selected;
  const selectedName = selected === null ? null : (map.nodes.get(selected.id)?.name ?? selected.id);
  const legendY = layout.height + 14;

  return (
    <div className="canvas-wrap tree-wrap">
      <div className="tree-view">
        <Breadcrumb map={map} isolated={isolated} onIsolate={onIsolate} />
        {rows.length > ROW_NOTICE_LIMIT && (
          <div className="row-notice" role="status">
            {rows.length.toLocaleString()} boxes are open; collapsing some keeps the diagram readable.
            <button type="button" onClick={onCollapseAll}>Collapse all</button>
          </div>
        )}
        <div ref={viewport.ref} className={viewport.panning ? "canvas-view ch-view panning" : "canvas-view ch-view"} onClick={clearOnEmptyArea} {...viewport.handlers}>
          {rows.length === 0 && <p className="empty">Nothing to show.</p>}
          <svg width="100%" height="100%" role="group" aria-label="Tree diagram">
            <g transform={`translate(${viewport.transform.x} ${viewport.transform.y}) scale(${viewport.transform.k})`}>
              {layout.tiers.map((tier) => (
                <text key={tier.depth} className="ch-tier" x={0} y={tier.y + NODE_H / 2}>{tier.label}</text>
              ))}
              <g className="ch-links">
                {layout.links.map((link) => <path key={`${link.from}>${link.to}`} d={link.d} />)}
              </g>
              {layout.nodes.map(nodeView)}
              {layout.nodes.length > 0 && (
                <g className="ch-legend" transform={`translate(0 ${legendY})`}>
                  <line x1={0} x2={layout.width - 40} y1={0} y2={0} />
                  <text className="ch-tier" x={0} y={26}>LEGEND</text>
                  {(["root", "folder", "leaf"] as const).map((look, index) => (
                    <g key={look} transform={`translate(${130 + index * 190} 18)`}>
                      <rect className={`ch-swatch ch-${look}`} width={26} height={16} rx={4} />
                      <text x={36} y={8}>{LEGEND_TEXT[look]}</text>
                    </g>
                  ))}
                </g>
              )}
            </g>
          </svg>
        </div>
      </div>
      {overlay}
      <FloatingBar
        zoom={viewport.transform.k}
        onFit={() => fit(size)}
        onZoomOut={() => viewport.zoomBy(-1)}
        onZoomIn={() => viewport.zoomBy(1)}
        onActualSize={viewport.actualSize}
        onCollapseAll={onCollapseAll}
        onExpandLevel={() => onExpandLevel(rows.filter((row) => row.canExpand && !row.expanded).map((row) => row.id))}
      >
        {barControls}
      </FloatingBar>
      <StatusPill name={selectedName} pinned={selection.pinned !== null} result={highlight} commitText={lensView?.text ?? commitView?.text ?? null} />
    </div>
  );
}
