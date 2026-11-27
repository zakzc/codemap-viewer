import { Canvas } from "./canvas/Canvas.tsx";
import { KindFilter } from "./canvas/KindFilter.tsx";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Commit, LoadedMap } from "./model/types.ts";
import { clearAll, closeCommit, escape, focusCard, revealAndPin, scrollToNode, setHovered, setMode, setRepoPath, showCommit, showError, showLens, closeLens, showPart, showMap, collapseAll, expandRows, toggleCard, toggleKind, toggleLibraries, togglePin, useViewer } from "./store/viewerStore.ts";
import { findCommit } from "./model/history.ts";
import { CommitPanel } from "./panels/CommitPanel.tsx";
import { Details } from "./panels/Details.tsx";
import { LensPanel } from "./panels/LensPanel.tsx";
import { FeaturesMenu, ToolsMenu } from "./panels/LensMenus.tsx";
import { ColourCode } from "./panels/ColourCode.tsx";
import { Overview } from "./panels/Overview.tsx";
import { Search } from "./panels/Search.tsx";
import { getRepoPath, openCodemapFile, projectKeyOf } from "./tauri/commands.ts";

async function openFile(): Promise<void> {
  const result = await openCodemapFile();
  if (!result.ok) showError(result.error);
  else if (result.value) showMap(result.value);
}

function App() {
  const { map, openCards, kindFilter, focusedCard, includeLibraries, selection, mode, activeCommit, lens, loadingShards, repoPath, reveal, error } = useViewer();
  const hasLibraries = useMemo(
    () => map !== null && [...map.nodes.values()].some((node) => node.kind === "external"),
    [map],
  );
  const project = map?.manifest.project;
  const notes = map?.manifest.notes;
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [colourCodeOpen, setColourCodeOpen] = useState(false);
  useEffect(() => setOverviewOpen(false), [map]);

  useEffect(() => {
    if (!map) return;
    let stale = false;
    getRepoPath(projectKeyOf(map)).then((result) => {
      if (!stale) setRepoPath(result.ok ? result.value : null);
    });
    return () => {
      stale = true;
    };
  }, [map]);

  const commit = map && activeCommit !== null ? findCommit(map.manifest.history, activeCommit) : undefined;
  const pinnedNode = map && selection.pinned !== null ? map.nodes.get(selection.pinned.id) : undefined;

  const sidePanel = (loaded: LoadedMap, shownCommit: Commit | null): ReactNode => {
    if (shownCommit) return <CommitPanel map={loaded} commit={shownCommit} onScrollTo={scrollToNode} onClose={closeCommit} />;
    if (lens) return <LensPanel map={loaded} lens={lens} onScrollTo={scrollToNode} onClose={closeLens} />;
    if (!pinnedNode) return null;
    return (
      <Details
        key={pinnedNode.id}
        map={loaded}
        node={pinnedNode}
        repoPath={repoPath}
        onSelect={revealAndPin}
        onCommit={showCommit}
        onLoadPath={(id) => showLens({ type: "loadPath", id })}
        onRepoPath={setRepoPath}
        onClose={clearAll}
      />
    );
  };

  return (
    <div className="app">
      <header className="toolbar">
        <button type="button" onClick={openFile}>Open codemap…</button>
        {map && <Search map={map} onPickNode={revealAndPin} onPickCommit={showCommit} />}
        {map && (
          <button type="button" disabled={!notes} title={notes ? undefined : "This map has no overview (regenerate it with a newer generator)"} onClick={() => setOverviewOpen(true)}>
            Overview
          </button>
        )}
        {map && <FeaturesMenu map={map} activeId={lens?.type === "feature" ? lens.id : null} onPick={(id) => showLens({ type: "feature", id })} onAll={closeLens} />}
        {map && <ToolsMenu map={map} onPick={(category) => showLens({ type: "tool", category })} />}
        {map && (
          <button type="button" aria-pressed={colourCodeOpen} onClick={() => setColourCodeOpen(!colourCodeOpen)}>
            Color code
          </button>
        )}
        {map && (
          <button type="button" aria-pressed={includeLibraries} disabled={!hasLibraries} onClick={toggleLibraries}>
            Include Libraries
          </button>
        )}
        {map && (
          <span className="info">
            {project?.name} · {map.nodes.size} nodes · {map.edges.length} edges
            {map.skipped > 0 && ` · ${map.skipped} entries skipped`}
            {loadingShards.size > 0 && ` · loading ${[...loadingShards].join(", ")}…`}
          </span>
        )}
      </header>
      {map && notes && overviewOpen && (
        <Overview map={map} notes={notes} onShowPart={showPart} onClose={() => setOverviewOpen(false)} />
      )}
      {error && <div className="error" role="alert">{error}</div>}
      {map ? (
        <div className="workspace">
        <Canvas map={map} openCards={openCards} kinds={kindFilter}
          focusedCard={focusedCard}
          includeLibraries={includeLibraries}
          onToggle={toggleCard}
          selection={selection}
          mode={mode}
          commit={commit ?? null}
          lens={lens}
          reveal={reveal}
          onFocus={focusCard}
          onHover={setHovered}
          onPin={togglePin}
          onClearAll={clearAll}
          onEscape={escape}
          onCollapseAll={collapseAll}
          onExpandRows={expandRows}
          overlay={colourCodeOpen ? <ColourCode map={map} /> : undefined}
          barControls={
            <>
              <span className="bar-sep" aria-hidden="true" />
              <fieldset className="mode-switch" aria-label="Highlight mode">
                {(["path", "direct"] as const).map((value) => (
                  <label key={value}>
                    <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} />
                    {value === "path" ? "Path" : "Direct"}
                  </label>
                ))}
              </fieldset>
              <details className="bar-menu">
                <summary>Kinds</summary>
                <KindFilter selected={kindFilter} onToggle={toggleKind} />
              </details>
            </>
          }
         />
        {sidePanel(map, commit ?? null)}
        </div>
      ) : (
        <p className="empty">Open a codemap file to start.</p>
      )}
    </div>
  );
}

export default App;
