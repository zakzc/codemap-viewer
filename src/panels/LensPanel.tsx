import type { KeyboardEvent } from "react";
import { lensResult } from "../highlight/lens.ts";
import type { Lens } from "../highlight/lens.ts";
import type { LoadedMap, NodeId } from "../model/types.ts";

interface LensPanelProps {
  map: LoadedMap;
  lens: Lens;
  onScrollTo: (id: NodeId) => void;
  onClose: () => void;
}

/** Arrow keys step through the items: focus moves, and the row scrolls into view. */
function stepWithArrows(event: KeyboardEvent<HTMLOListElement>): void {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
  const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
  const next = buttons[at + (event.key === "ArrowDown" ? 1 : -1)];
  if (next === undefined) return;
  event.preventDefault();
  next.focus();
  next.click();
}

/** Right-hand list for a feature (numbered in reading order), a tool category or a load path. */
export function LensPanel({ map, lens, onScrollTo, onClose }: LensPanelProps) {
  const result = lensResult(map, lens);
  if (result === null) return null;
  return (
    <aside className="side-panel" aria-label={result.title}>
      <header className="panel-header">
        <strong>{result.title}</strong>
        <button type="button" className="link" aria-label="Close" onClick={onClose}>✕</button>
      </header>
      <div className="panel-body">
        <p className="muted">{result.text}</p>
        <ol className="lens-items" onKeyDown={stepWithArrows}>
          {result.items.map((item) => (
            <li key={item.id} value={item.order}>
              <button type="button" className="link" onClick={() => onScrollTo(item.id)}>{item.label}</button>
              {item.detail !== undefined && <span className="muted"> · {item.detail}</span>}
            </li>
          ))}
        </ol>
        {result.missing > 0 && <p className="muted">{result.missing} not in the map.</p>}
      </div>
    </aside>
  );
}
