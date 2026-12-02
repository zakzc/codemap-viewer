import { useMemo } from "react";
import { outlineOf } from "../insights/outline.ts";
import type { OutlineItem } from "../insights/outline.ts";
import { hasUnloadedShards } from "../model/sharding.ts";
import type { LoadedMap, NodeId } from "../model/types.ts";

function lineText(item: OutlineItem): string {
  if (item.start === undefined) return "";
  if (item.end === undefined || item.end === item.start) return `line ${item.start}`;
  return `lines ${item.start}–${item.end}`;
}

/** The symbols of a pinned file, in the order they appear in it. */
export function Outline({ map, id, onSelect }: { map: LoadedMap; id: NodeId; onSelect: (id: NodeId) => void }) {
  const outline = useMemo(() => outlineOf(id, map), [map, id]);
  if (outline === undefined) return null;
  return (
    <section>
      <h3>Outline</h3>
      {outline.items.length > 0 && hasUnloadedShards(map) && <p className="muted">Some shards are not loaded: “used by” covers loaded shards only.</p>}
      {outline.items.length === 0 && <p className="muted">No symbols in the map.</p>}
      <ul className="outline">
        {outline.items.map((item) => (
          <li key={item.id}>
            <button type="button" className="link" onClick={() => onSelect(item.id)}>{item.name}</button>
            <span className="muted"> {[item.kind, item.exported === true ? "exported" : "", lineText(item), `used by ${item.usedBy}`].filter(Boolean).join(" · ")}</span>
            {item.text !== undefined && <div className="muted outline-text">{item.text}</div>}
          </li>
        ))}
        {outline.more > 0 && <li className="muted">+{outline.more} more</li>}
      </ul>
    </section>
  );
}
