import { useMemo } from "react";
import { testedBy, testsOf } from "../insights/coverage.ts";
import type { Coverage } from "../insights/coverage.ts";
import { hasUnloadedShards } from "../model/sharding.ts";
import type { LoadedMap, NodeId } from "../model/types.ts";

interface ListProps {
  title: string;
  coverage: Coverage | undefined;
  map: LoadedMap;
  onSelect: (id: NodeId) => void;
}

function List({ title, coverage, map, onSelect }: ListProps) {
  if (coverage === undefined) return null;
  return (
    <section>
      <h3>{title}</h3>
      {hasUnloadedShards(map) && <p className="muted">Some shards are not loaded: this covers loaded shards only.</p>}
      <ul>
        {coverage.ids.map((id) => (
          <li key={id}>
            <button type="button" className="link" onClick={() => onSelect(id)}>{map.nodes.get(id)?.name ?? id}</button>
          </li>
        ))}
        {coverage.more > 0 && <li className="muted">+{coverage.more} more</li>}
      </ul>
    </section>
  );
}

/** Which tests reach the pinned item and, for a test file, what it covers. Nothing on a map without `tests` edges. */
export function TestLinks({ map, id, onSelect }: { map: LoadedMap; id: NodeId; onSelect: (id: NodeId) => void }) {
  const tested = useMemo(() => testedBy(map, id), [map, id]);
  const covers = useMemo(() => testsOf(map, id), [map, id]);
  return (
    <>
      <List title="Tested by" coverage={tested} map={map} onSelect={onSelect} />
      <List title="Tests" coverage={covers} map={map} onSelect={onSelect} />
    </>
  );
}
