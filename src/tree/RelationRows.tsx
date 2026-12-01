import { kindIcon } from "../canvas/Row.tsx";
import type { TreeItem } from "./items.ts";

type RelationItem = Exclude<TreeItem, { type: "row" }>;

interface RelationRowViewProps {
  item: RelationItem;
  y: number;
  depth: number;
  /** Opens the editor at the edge's location; null when no repo folder is set. */
  onOpenAt: ((path: string, line: number) => void) | null;
  onSelect: (id: string) => void;
}

/** A line under the pinned row: a group title, one connection, or "+N more". */
export function RelationRowView({ item, y, depth, onOpenAt, onSelect }: RelationRowViewProps) {
  const style = { top: y, paddingLeft: 8 + (depth + 1) * 16 };
  if (item.type === "relation-title") return <div className="tree-relation tree-relation-title" style={style}>{item.text}</div>;
  if (item.type === "relation-more") return <div className="tree-relation muted" style={style}>{item.text}</div>;
  const { relation, direction } = item;
  const at = relation.at;
  return (
    <div className={`tree-relation tree-relation-${direction}`} style={style}>
      <button type="button" className="link" title={at === undefined ? relation.name : `${relation.name} (${at.path}:${at.line})`} onClick={() => onSelect(relation.id)}>
        <span aria-hidden="true">{kindIcon(relation.kind)} </span>{relation.name}
      </button>
      <span className="muted"> {relation.edgeKind}{relation.count > 1 ? ` ×${relation.count}` : ""}</span>
      {at !== undefined && onOpenAt !== null && (
        <button type="button" className="link small" title={`Open ${at.path}:${at.line} in the editor`} onClick={() => onOpenAt(at.path, at.line)}>↗ line {at.line}</button>
      )}
    </div>
  );
}
