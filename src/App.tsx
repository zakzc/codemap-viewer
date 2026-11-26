import { Canvas } from "./canvas/Canvas.tsx";
import { KindFilter } from "./canvas/KindFilter.tsx";
import { useMemo } from "react";
import { clearAll, escape, focusCard, setHovered, setMode, showError, showMap, toggleCard, toggleKind, toggleLibraries, togglePin, useViewer } from "./store/viewerStore.ts";
import { openCodemapFile } from "./tauri/commands.ts";

async function openFile(): Promise<void> {
  const result = await openCodemapFile();
  if (!result.ok) showError(result.error);
  else if (result.value) showMap(result.value);
}

function App() {
  const { map, openCards, kindFilter, focusedCard, includeLibraries, selection, mode, error } = useViewer();
  const hasLibraries = useMemo(
    () => map !== null && [...map.nodes.values()].some((node) => node.kind === "external"),
    [map],
  );
  const project = map?.manifest.project;

  return (
    <div className="app">
      <header className="toolbar">
        <button type="button" onClick={openFile}>Open codemap…</button>
        {map && (
          <button type="button" aria-pressed={includeLibraries} disabled={!hasLibraries} onClick={toggleLibraries}>
            Include Libraries
          </button>
        )}
        {map && (
          <fieldset className="mode-switch" aria-label="Highlight mode">
            {(["direct", "chain"] as const).map((value) => (
              <label key={value}>
                <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} />
                {value === "direct" ? "Direct" : "Chain"}
              </label>
            ))}
          </fieldset>
        )}
        {map && <KindFilter selected={kindFilter} onToggle={toggleKind} />}
        {map && (
          <span className="info">
            {project?.name} · {map.nodes.size} nodes · {map.edges.length} edges
            {map.skipped > 0 && ` · ${map.skipped} entries skipped`}
          </span>
        )}
      </header>
      {error && <div className="error" role="alert">{error}</div>}
      {map ? (
        <Canvas map={map} openCards={openCards} kinds={kindFilter}
          focusedCard={focusedCard}
          includeLibraries={includeLibraries}
          onToggle={toggleCard}
          selection={selection}
          mode={mode}
          onFocus={focusCard}
          onHover={setHovered}
          onPin={togglePin}
          onClearAll={clearAll}
          onEscape={escape}
         />
      ) : (
        <p className="empty">Open a codemap file to start.</p>
      )}
    </div>
  );
}

export default App;
