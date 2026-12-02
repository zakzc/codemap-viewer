import { kindIcon } from "../canvas/Row.tsx";
import type { PeekTarget } from "../store/peek.ts";
import { BASE_PAD, INDENT } from "./guides.ts";
import type { TreeItem } from "./items.ts";
import { Guides } from "./TreeRowView.tsx";

type RelationItem = Exclude<TreeItem, { type: "row" }>;

interface RelationRowViewProps {
  item: RelationItem;
  y: number;
  depth: number;
  /** Vertical lines of the pinned row's columns that continue past these lines. */
  verticals: readonly boolean[];
  /** Opens the editor at the edge's location; null when no repo folder is set. */
  onOpenAt: ((path: string, line: number) => void) | null;
  onSelect: (id: string) => void;
  /** The pinned item the connection belongs to. */
  pinnedName: string;
  onPeek: (target: PeekTarget) => void;
}

/** A line under the pinned row: a group title, one connection, or "+N more". */
export function RelationRowView({ item, y, depth, verticals, onOpenAt, onSelect, pinnedName, onPeek }: RelationRowViewProps) {
  const style = { top: y, paddingLeft: BASE_PAD + (depth + 1) * INDENT };
  const guides = <Guides verticals={verticals} branch={null} depth={depth} leaf={false} />;
  if (item.type === "relation-title") return <div className="tree-relation tree-relation-title" style={style}>{guides}{item.text}</div>;
  if (item.type === "relation-more") return <div className="tree-relation muted" style={style}>{guides}{item.text}</div>;
  const { relation, direction } = item;
  const at = relation.at;
  const link = direction === "after" ? `${pinnedName} → ${relation.name}` : `${relation.name} → ${pinnedName}`;
  return (
    <div className={`tree-relation tree-relation-${direction}`} style={style}>
      {guides}
      <button type="button" className="link" title={at === undefined ? relation.name : `${relation.name} (${at.path}:${at.line})`} onClick={() => onSelect(relation.id)}>
        <span aria-hidden="true">{kindIcon(relation.kind)} </span>{relation.name}
      </button>
      <span className="muted"> {relation.edgeKind}{relation.count > 1 ? ` ×${relation.count}` : ""}</span>
      {at !== undefined && onOpenAt !== null && (
        <button type="button" className="link small" title={`Open ${at.path}:${at.line} in the editor`} onClick={() => onOpenAt(at.path, at.line)}>↗ line {at.line}</button>
      )}
      <button type="button" className="link small" onClick={() => onPeek({ title: link, at })}>Peek</button>
    </div>
  );
}
