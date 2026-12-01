import { KindFilter } from "./KindFilter.tsx";
import type { HighlightMode } from "../highlight/traverse.ts";
import type { EdgeKind } from "../model/types.ts";

interface ViewControlsProps {
  mode: HighlightMode;
  onMode: (mode: HighlightMode) => void;
  kindFilter: ReadonlySet<EdgeKind>;
  onToggleKind: (kind: EdgeKind) => void;
}

/** Path/Direct and the Kinds filter: shared by every view's bar. */
export function ViewControls({ mode, onMode, kindFilter, onToggleKind }: ViewControlsProps) {
  return (
    <>
      <span className="bar-sep" aria-hidden="true" />
      <fieldset className="mode-switch" aria-label="Highlight mode">
        {(["path", "direct"] as const).map((value) => (
          <label key={value}>
            <input type="radio" name="mode" checked={mode === value} onChange={() => onMode(value)} />
            {value === "path" ? "Path" : "Direct"}
          </label>
        ))}
      </fieldset>
      <details className="bar-menu">
        <summary>Kinds</summary>
        <KindFilter selected={kindFilter} onToggle={onToggleKind} />
      </details>
    </>
  );
}
