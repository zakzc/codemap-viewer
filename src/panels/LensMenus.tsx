import { useMemo } from "react";
import { libraryCategories } from "../model/libraries.ts";
import type { LoadedMap } from "../model/types.ts";

interface FeatureItemsProps {
  map: LoadedMap;
  /** The feature being shown; null when none is. */
  activeId: string | null;
  onPick: (id: string) => void;
  /** Back to the full view. */
  onAll: () => void;
}

/** The codemap's features as list items; picking one lights its members in reading order. */
export function FeatureItems({ map, activeId, onPick, onAll }: FeatureItemsProps) {
  return (
    <>
      <li>
        <button type="button" className="link" aria-current={activeId === null} onClick={onAll}>All features</button>
      </li>
      <li role="separator" />
      {map.manifest.features.map((feature) => (
        <li key={feature.id}>
          <button type="button" className="link" aria-current={activeId === feature.id} title={feature.description} onClick={() => onPick(feature.id)}>
            {feature.name} <span className="muted">{feature.members.length}</span>
          </button>
        </li>
      ))}
    </>
  );
}

interface ToolItemsProps {
  map: LoadedMap;
  onPick: (category: string) => void;
}

/** The tool categories of the libraries as list items; picking one lights the libraries and what uses them. */
export function ToolItems({ map, onPick }: ToolItemsProps) {
  const categories = useMemo(() => [...libraryCategories(map).entries()].sort(([a], [b]) => a.localeCompare(b)), [map]);
  return (
    <>
      {categories.map(([category, nodes]) => (
        <li key={category}>
          <button type="button" className="link" onClick={() => onPick(category)}>
            {category} <span className="muted">{nodes.length}</span>
          </button>
        </li>
      ))}
    </>
  );
}
