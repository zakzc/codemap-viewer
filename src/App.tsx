import { Canvas } from "./canvas/Canvas.tsx";
import { TreeView } from "./tree/TreeView.tsx";
import { ViewControls } from "./canvas/ViewControls.tsx";
import { VIEWS } from "./model/views.ts";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Commit, LoadedMap } from "./model/types.ts";
import { clearAll, closeCommit, escape, focusCard, revealAndPin, scrollToNode, setMode, setRepoPath, setView, showCommit, showError, showLens, closeLens, showPart, showMap, collapseAll, collapseTree, expandRows, expandTreeLevel, isolateTree, toggleCard, toggleTreeNode, toggleKind, toggleLibraries, togglePin, useViewer } from "./store/viewerStore.ts";
import { findCommit } from "./model/history.ts";
import { CommitPanel } from "./panels/CommitPanel.tsx";
import { Details } from "./panels/Details.tsx";
import { LensPanel } from "./panels/LensPanel.tsx";
import { FeaturesMenu, ToolsMenu } from "./panels/LensMenus.tsx";
import { ColourCode } from "./panels/ColourCode.tsx";
import { Overview } from "./panels/Overview.tsx";
import { Search } from "./panels/Search.tsx";
import { RecentList, RecentMenu } from "./panels/RecentMaps.tsx";
import { clearRecentMaps, getRecentMaps, getRepoPath, openCodemapFile, openRecentMap, projectKeyOf } from "./tauri/commands.ts";

async function openFile(): Promise<void> {
  const result = await openCodemapFile();
  if (!result.ok) showError(result.error);
  else if (result.value) showMap(result.value);
}

async function openRecent(path: string): Promise<void> {
  const result = await openRecentMap(path);
  if (!result.ok) showError(result.error);
  else showMap(result.value);
}

function App() {
  const { map, view, openCards, treeExpanded, treeIsolated, kindFilter, focusedCard, includeLibraries, selection, mode, activeCommit, lens, loadingShards, repoPath, reveal, error } = useViewer();
  const hasLibraries = useMemo(
    () => map !== null && [...map.nodes.values()].some((node) => node.kind === "external"),
    [map],
  );
  const project = map?.manifest.project;
  const notes = map?.manifest.notes;
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [colourCodeOpen, setColourCodeOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    let stale = false;
    getRecentMaps().then((result) => {
      if (!stale) setRecent(result.ok ? result.value : []);
    });
    return () => {
      stale = true;
    };
  }, [map]);
  const clearRecent = () => {
    void clearRecentMaps().then((result) => {
      if (result.ok) setRecent([]);
      else showError(result.error);
    });
  };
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
        <RecentMenu entries={recent} onOpen={openRecent} onClear={clearRecent} />
        {map && (
          <div className="view-buttons" role="group" aria-label="View">
            {VIEWS.map((info) => (
              <button key={info.id} type="button" aria-pressed={view === info.id} onClick={() => setView(info.id)}>
                {info.label}
              </button>
            ))}
          </div>
        )}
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
        {view === "tree" ? (
        <TreeView map={map} kinds={kindFilter} selection={selection} mode={mode} commit={commit ?? null} lens={lens}
          includeLibraries={includeLibraries} expanded={treeExpanded} isolated={treeIsolated} reveal={reveal} repoPath={repoPath}
          onToggle={toggleTreeNode} onIsolate={isolateTree} onPin={togglePin} onSelectNode={revealAndPin}
          onClearAll={clearAll} onEscape={escape} onCollapseAll={collapseTree} onExpandLevel={expandTreeLevel} onError={showError}
          overlay={colourCodeOpen ? <ColourCode map={map} view={view} /> : undefined}
          barControls={<ViewControls mode={mode} onMode={setMode} kindFilter={kindFilter} onToggleKind={toggleKind} />}
        />
        ) : (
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
          onPin={togglePin}
          onClearAll={clearAll}
          onEscape={escape}
          onCollapseAll={collapseAll}
          onExpandRows={expandRows}
          overlay={colourCodeOpen ? <ColourCode map={map} view={view} /> : undefined}
          barControls={<ViewControls mode={mode} onMode={setMode} kindFilter={kindFilter} onToggleKind={toggleKind} />}
         />
        )}
        {sidePanel(map, commit ?? null)}
        </div>
      ) : (
        <div className="empty">
          <p>Open a codemap file to start.</p>
          <RecentList entries={recent} onOpen={openRecent} />
        </div>
      )}
    </div>
  );
}

export default App;
