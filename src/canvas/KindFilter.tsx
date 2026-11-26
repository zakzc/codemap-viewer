import { EDGE_KINDS } from "../model/types.ts";
import type { EdgeKind } from "../model/types.ts";

/** `changes-with` is undirected and heuristic: not drawn in v1. */
const FILTERABLE = EDGE_KINDS.filter((kind) => kind !== "changes-with");

interface KindFilterProps {
  selected: ReadonlySet<EdgeKind>;
  onToggle: (kind: EdgeKind) => void;
}

export function KindFilter({ selected, onToggle }: KindFilterProps) {
  return (
    <fieldset className="kind-filter" aria-label="Relationship kinds">
      {FILTERABLE.map((kind) => (
        <label key={kind}>
          <input type="checkbox" checked={selected.has(kind)} onChange={() => onToggle(kind)} />
          {kind}
        </label>
      ))}
    </fieldset>
  );
}
