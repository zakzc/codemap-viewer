import { Canvas } from "./canvas/Canvas.tsx";
import { KindFilter } from "./canvas/KindFilter.tsx";
import { showError, showMap, toggleCard, toggleKind, useViewer } from "./store/viewerStore.ts";
import { openCodemapFile } from "./tauri/commands.ts";

async function openFile(): Promise<void> {
  const result = await openCodemapFile();
  if (!result.ok) showError(result.error);
  else if (result.value) showMap(result.value);
}

function App() {
  const { map, openCards, kindFilter, error } = useViewer();
  const project = map?.manifest.project;

  return (
    <div className="app">
      <header className="toolbar">
        <button type="button" onClick={openFile}>Open codemap…</button>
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
        <Canvas map={map} openCards={openCards} kinds={kindFilter} onToggle={toggleCard} />
      ) : (
        <p className="empty">Open a codemap file to start.</p>
      )}
    </div>
  );
}

export default App;
