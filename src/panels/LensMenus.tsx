import { useMemo } from "react";
import type { MouseEvent, ReactNode } from "react";
import { libraryCategories } from "../model/libraries.ts";
import type { LoadedMap } from "../model/types.ts";

interface MenuProps {
  label: string;
  disabledHint: string | null;
  children: ReactNode;
}

export function Menu({ label, disabledHint, children }: MenuProps) {
  if (disabledHint !== null) {
    return <button type="button" disabled title={disabledHint}>{label}</button>;
  }
  const closeAfterPick = (event: MouseEvent<HTMLDetailsElement>) => {
    if (event.target instanceof HTMLButtonElement) event.currentTarget.removeAttribute("open");
  };
  return (
    <details className="toolbar-menu" onClick={closeAfterPick}>
      <summary>{label}</summary>
      <ul>{children}</ul>
    </details>
  );
}

interface FeaturesMenuProps {
  map: LoadedMap;
  /** The feature being shown; null when none is. */
  activeId: string | null;
  onPick: (id: string) => void;
  /** Back to the full view. */
  onAll: () => void;
}

/** Lists the codemap's features; picking one lights its members in reading order. */
export function FeaturesMenu({ map, activeId, onPick, onAll }: FeaturesMenuProps) {
  const features = map.manifest.features;
  return (
    <Menu label="Features" disabledHint={features.length === 0 ? "This map has no features" : null}>
      <li>
        <button type="button" className="link" aria-current={activeId === null} onClick={onAll}>All features</button>
      </li>
      <li role="separator" />
      {features.map((feature) => (
        <li key={feature.id}>
          <button type="button" className="link" aria-current={activeId === feature.id} title={feature.description} onClick={() => onPick(feature.id)}>
            {feature.name} <span className="muted">{feature.members.length}</span>
          </button>
        </li>
      ))}
    </Menu>
  );
}

interface ToolsMenuProps {
  map: LoadedMap;
  onPick: (category: string) => void;
}

/** Lists the tool categories of the libraries; picking one lights the libraries and what uses them. */
export function ToolsMenu({ map, onPick }: ToolsMenuProps) {
  const categories = useMemo(() => [...libraryCategories(map).entries()].sort(([a], [b]) => a.localeCompare(b)), [map]);
  return (
    <Menu label="Tools" disabledHint={categories.length === 0 ? "This map has no libraries" : null}>
      {categories.map(([category, nodes]) => (
        <li key={category}>
          <button type="button" className="link" onClick={() => onPick(category)}>
            {category} <span className="muted">{nodes.length}</span>
          </button>
        </li>
      ))}
    </Menu>
  );
}
