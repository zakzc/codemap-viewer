import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { StatusPill } from "../canvas/StatusPill.tsx";
import { isRowDimmed } from "../canvas/interaction.ts";
import type { Interaction } from "../canvas/interaction.ts";
import { useInteraction } from "../canvas/useInteraction.ts";
import { ROW_NOTICE_LIMIT } from "../canvas/view.ts";
import type { Selection, Sel } from "../highlight/selection.ts";
import type { Lens } from "../highlight/lens.ts";
import type { HighlightMode } from "../highlight/traverse.ts";
import { linkEdges } from "../model/sharding.ts";
import type { CodeNode, Commit, EdgeKind, LoadedMap, NodeId } from "../model/types.ts";
import { openInEditor, projectKeyOf } from "../tauri/commands.ts";
import { ROW_HEIGHT, RELATION_LIMIT, treeItems, visibleRange } from "./items.ts";
import { litLibraryGroups, treeEdges } from "./libraryLinks.ts";
import { relationRows } from "./relations.ts";
import { RelationRowView } from "./RelationRows.tsx";
import type { PeekTarget } from "../store/peek.ts";
import { TreeRowView } from "./TreeRowView.tsx";
import { Breadcrumb } from "./Breadcrumb.tsx";
import { treeGuides } from "./guides.ts";
import type { Guide } from "./guides.ts";
import { keyAction } from "./keys.ts";
import { buildTreeRows } from "./treeRows.ts";
import "./tree.css";

const OVERSCAN = 10;
const NO_HANDLER = () => {};
const NO_GUIDE: Guide = { verticals: [], branch: null };

interface TreeViewProps {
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
  repoPath: string | null;
  onToggle: (id: NodeId) => void;
  onIsolate: (id: NodeId | null) => void;
  onPin: (sel: Sel) => void;
  /** Pin another node and show it (a relation row was clicked). */
  onSelectNode: (id: NodeId) => void;
  onPeek: (target: PeekTarget) => void;
  onClearAll: () => void;
  onEscape: () => void;
  onCollapseAll: () => void;
  onExpandLevel: (ids: NodeId[]) => void;
  barControls?: ReactNode;
  overlay?: ReactNode;
  onError: (message: string) => void;
}

/** The repo as an indented tree: folders, files and symbols, with what uses what shown by counts and the path tints. */
export function TreeView({
  map, kinds, selection, mode, commit, lens, includeLibraries, hide, showDescriptions, expanded, isolated, reveal, repoPath,
  onToggle, onIsolate, onPin, onSelectNode, onPeek, onClearAll, onEscape, onCollapseAll, onExpandLevel, barControls, overlay, onError,
}: TreeViewProps) {
  const rows = useMemo(() => buildTreeRows(map, expanded, { isolated, includeLibraries, hide }), [map, expanded, isolated, includeLibraries, hide]);
  const visible = useMemo(() => new Set<NodeId>(rows.map((row) => row.id)), [rows]);
  const collapsed = useMemo(() => new Set<NodeId>(rows.filter((row) => row.canExpand && !row.expanded).map((row) => row.id)), [rows]);
  const edges = useMemo(() => treeEdges(map, linkEdges(map), visible), [map, visible]);
  const { highlight, commit: commitView, lens: lensView, ix: base } = useInteraction({
    map, visible, collapsed, kinds, edges, selection, mode, commit, lens,
    handlers: { onPin, onToggle, onFocus: NO_HANDLER },
  });
  const emphasised = useMemo(() => litLibraryGroups(map, base.emphasised), [map, base.emphasised]);
  const ix: Interaction = { ...base, emphasised };

  const pinnedId = selection.pinned?.id ?? null;
  const relations = useMemo(() => {
    if (pinnedId === null || !visible.has(pinnedId) || !map.nodes.has(pinnedId)) return null;
    return { id: pinnedId, value: relationRows(pinnedId, map, kinds, RELATION_LIMIT) };
  }, [pinnedId, visible, map, kinds]);
  const items = useMemo(() => treeItems(rows, relations), [rows, relations]);
  const guides = useMemo(() => new Map<string, Guide>(treeGuides(rows).map((guide, index) => [rows[index]?.id ?? "", guide])), [rows]);

  const scroller = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(600);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const focusAfterRender = useRef(false);

  useEffect(() => {
    const element = scroller.current;
    if (element === null) return;
    setHeight(element.clientHeight);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setHeight(element.clientHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const indexOfRow = useCallback((id: string) => items.findIndex((item) => item.type === "row" && item.row.id === id), [items]);
  const scrollTo = useCallback((top: number) => {
    const element = scroller.current;
    if (element === null) return;
    const max = Math.max(0, element.scrollHeight - element.clientHeight);
    const next = Math.max(0, Math.min(top, max));
    element.scrollTop = next;
    setScrollTop(next);
  }, []);
  const centerOn = useCallback((id: string) => {
    const index = indexOfRow(id);
    if (index < 0) return;
    scrollTo(index * ROW_HEIGHT - height / 2 + ROW_HEIGHT / 2);
    setFocusKey(id);
  }, [indexOfRow, scrollTo, height]);

  // The pinned row (a pin kept from the other view) is centred when the tree opens; later reveals (search, relation clicks) are centred once each.
  const handled = useRef(reveal?.token ?? 0);
  useEffect(() => {
    if (pinnedId !== null) centerOn(pinnedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (reveal === null || reveal.token === handled.current) return;
    handled.current = reveal.token;
    centerOn(reveal.id);
  }, [reveal, centerOn]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);

  const tabKey = focusKey !== null && indexOfRow(focusKey) >= 0 ? focusKey : (rows[0]?.id ?? null);
  useEffect(() => {
    if (!focusAfterRender.current || focusKey === null) return;
    focusAfterRender.current = false;
    scroller.current?.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(focusKey)}"]`)?.focus();
  }, [focusKey, scrollTop]);

  const moveTo = (id: string) => {
    const index = indexOfRow(id);
    if (index < 0) return;
    const top = index * ROW_HEIGHT;
    if (top < scrollTop) scrollTo(top);
    else if (top + ROW_HEIGHT > scrollTop + height) scrollTo(top + ROW_HEIGHT - height);
    focusAfterRender.current = true;
    setFocusKey(id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || target.dataset.rowId === undefined) return;
    const action = keyAction(event.key, rows, rows.findIndex((row) => row.id === target.dataset.rowId));
    if (action === null) return;
    event.preventDefault();
    if (action.type === "toggle") onToggle(action.id);
    else moveTo(action.id);
  };

  const clearOnEmptyArea = (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest("[data-row-id], .tree-relation")) onClearAll();
  };

  const pin = useCallback((id: string, kind: Sel["kind"]) => onPin({ id, kind }), [onPin]);
  const openAt = repoPath === null ? null : (path: string, line: number) => {
    void openInEditor(projectKeyOf(map), path, line).then((result) => {
      if (!result.ok) onError(result.error);
    });
  };

  const depthOf = new Map<string, number>(rows.map((row) => [row.id, row.depth]));
  const range = visibleRange(items.length, scrollTop, height, ROW_HEIGHT, OVERSCAN);
  const selected = ix.selected;
  const selectedName = selected === null ? null : (map.nodes.get(selected.id)?.name ?? selected.id);
  const relationDepth = pinnedId === null ? 0 : (depthOf.get(pinnedId) ?? 0);
  const pinnedGuide = pinnedId === null ? NO_GUIDE : (guides.get(pinnedId) ?? NO_GUIDE);
  const relationVerticals = relationDepth === 0 ? [] : [...pinnedGuide.verticals, pinnedGuide.branch === "tee"];

  return (
    <div className="canvas-wrap tree-wrap">
      <div className="tree-view">
        <Breadcrumb map={map} isolated={isolated} onIsolate={onIsolate} />
        {rows.length > ROW_NOTICE_LIMIT && (
          <div className="row-notice" role="status">
            {rows.length.toLocaleString()} rows are open; collapsing some folders keeps scrolling smooth.
            <button type="button" onClick={onCollapseAll}>Collapse all</button>
          </div>
        )}
        <div ref={scroller} className="tree-scroll" role="tree" aria-label="File tree" onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)} onKeyDown={onKeyDown} onClick={clearOnEmptyArea}>
          {rows.length === 0 && <p className="empty">Nothing to show.</p>}
          <div style={{ height: items.length * ROW_HEIGHT, position: "relative" }}>
            {items.slice(range.start, range.end).map((item, offset) => {
              const y = (range.start + offset) * ROW_HEIGHT;
              if (item.type !== "row") {
                return <RelationRowView key={item.key} item={item} y={y} depth={relationDepth} verticals={relationVerticals} onOpenAt={openAt} onSelect={onSelectNode} onPeek={onPeek}
                  pinnedName={(pinnedId === null || pinnedId === undefined ? undefined : map.nodes.get(pinnedId)?.name) ?? ""} />;
              }
              const { row } = item;
              const guide = guides.get(row.id) ?? NO_GUIDE;
              const degree = ix.degrees.get(row.id);
              return (
                <TreeRowView
                  key={item.key}
                  row={row}
                  showDescription={showDescriptions}
                  y={y}
                  tabbable={row.id === tabKey}
                  guide={guide}
                  side={ix.side.get(row.id)}
                  dimmed={isRowDimmed(row.id, ix.emphasised)}
                  pinned={pinnedId === row.id}
                  incoming={degree?.in ?? 0}
                  outgoing={degree?.out ?? 0}
                  linked={ix.connectedInside.get(row.id)}
                  order={ix.order.get(row.id)}
                  onPin={pin}
                  onToggle={onToggle}
                  onIsolate={onIsolate}
                />
              );
            })}
          </div>
        </div>
      </div>
      {overlay}
      <div className="floating-bar" role="toolbar" aria-label="Tree controls" onClick={(event) => event.stopPropagation()}>
        <button type="button" onClick={onCollapseAll} title="Back to the first view">Collapse all</button>
        <button type="button" onClick={() => onExpandLevel(rows.filter((row) => row.canExpand && !row.expanded).map((row) => row.id))} title="Open every folder one level deeper">Expand one level</button>
        {barControls}
      </div>
      <StatusPill name={selectedName} pinned={selection.pinned !== null} result={highlight} commitText={lensView?.text ?? commitView?.text ?? null} />
    </div>
  );
}
