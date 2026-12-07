import { Canvas } from "./canvas/Canvas.tsx";
import { buildDive } from "./dive/diveModel.ts";
import { DiveView } from "./dive/DiveView.tsx";
import { TreeChart } from "./chart/TreeChart.tsx";
import { Layers } from "./layers/Layers.tsx";
import { Flow } from "./flow/Flow.tsx";
import { Neighbourhood } from "./neighbourhood/Neighbourhood.tsx";
import { Treemap } from "./treemap/Treemap.tsx";
import { Dependencies } from "./graph/Dependencies.tsx";
import { RenderTree } from "./render/RenderTree.tsx";
import { NestedView } from "./nested/NestedView.tsx";
import { TreeView } from "./tree/TreeView.tsx";
import { ViewControls } from "./canvas/ViewControls.tsx";
import { ThemeSwitch } from "./sidebar/ThemeSwitch.tsx";
import { Sidebar } from "./sidebar/Sidebar.tsx";
import { useEffect, useMemo, useState } from "react";
import { hideInternal } from "./model/describe.ts";
import { Peek } from "./panels/Peek.tsx";
import type { ReactNode } from "react";
import type { Commit, LoadedMap } from "./model/types.ts";
import { diveBack, diveInto, pinDiveRow, clearAll, closeCommit, closeIssues, closeTour, makeFlowRoot, pinItem, showInDependencies, showTourStep, toggleIssues, toggleTour, closePeek, escape, focusCard, revealAndPin, scrollToNode, setMode, setRepoPath, setView, showCommit, showError, showLens, closeLens, showPart, showMap, collapseAll, collapseNested, collapseRender, collapseTree, expandNestedLevel, expandRenderAll, expandRenderLevel, expandRows, expandTreeLevel, setDepLevel, drillTreemap, setTreemapColour, isolateNested, isolateTree, toggleCard, toggleNestedNode, toggleRenderNode, toggleTreeNode, toggleDescriptions, toggleKind, toggleLibraries, togglePeek, togglePin, togglePublicOnly, useViewer } from "./store/viewerStore.ts";
import { findCommit } from "./model/history.ts";
import { CommitPanel } from "./panels/CommitPanel.tsx";
import { Details } from "./panels/Details.tsx";
import { LensPanel } from "./panels/LensPanel.tsx";
import { Issues } from "./panels/Issues.tsx";
import { Tour } from "./panels/Tour.tsx";
import { ColourCode } from "./panels/ColourCode.tsx";
import { Overview } from "./panels/Overview.tsx";
import { RecentList } from "./panels/RecentMaps.tsx";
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
  const { map, view, openCards, treeExpanded, treeIsolated, nestedExpanded, nestedIsolated, renderExpanded, depLevel, treemapRoot, treemapColour, kindFilter, focusedCard, includeLibraries, showDescriptions, publicOnly, peek, issuesOpen, tour, flowRoot, selection, mode, activeCommit, lens, loadingShards, repoPath, reveal, dive, error } = useViewer();
  const notes = map?.manifest.notes;
  const pinnedId = selection.pinned?.id ?? null;
  const hide = useMemo(() => hideInternal(publicOnly, pinnedId), [publicOnly, pinnedId]);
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
    if (issuesOpen) return <Issues map={loaded} pinnedId={pinnedId} onSelect={revealAndPin} onShowInDependencies={showInDependencies} onClose={closeIssues} />;
    if (!pinnedNode) return null;
    return (
      <Details
        key={pinnedNode.id}
        map={loaded}
        node={pinnedNode}
        repoPath={repoPath}
        onSelect={revealAndPin}
        onPeek={togglePeek}
        onCommit={showCommit}
        onLoadPath={(id) => showLens({ type: "loadPath", id })}
        onRepoPath={setRepoPath}
        onClose={clearAll}
      />
    );
  };

  const viewElement = (loaded: LoadedMap): ReactNode => {
    if (view === "chart") {
      return (
        <TreeChart map={loaded} kinds={kindFilter} selection={selection} mode={mode} commit={commit ?? null} lens={lens}
          includeLibraries={includeLibraries} hide={hide} showDescriptions={showDescriptions} expanded={treeExpanded} isolated={treeIsolated} reveal={reveal}
          onToggle={toggleTreeNode} onIsolate={isolateTree} onPin={togglePin}
          onClearAll={clearAll} onEscape={escape} onCollapseAll={collapseTree} onExpandLevel={expandTreeLevel}
          overlay={colourCodeOpen ? <ColourCode map={loaded} view={view} /> : undefined}
          barControls={<ViewControls mode={mode} onMode={setMode} kindFilter={kindFilter} onToggleKind={toggleKind} />}
        />
      );
    }
    if (view === "flow") {
      return (
        <Flow map={loaded} root={flowRoot} pinnedId={pinnedId} includeLibraries={includeLibraries} commit={commit ?? null} lens={lens}
          onPin={pinItem} onMakeRoot={makeFlowRoot} onClearAll={clearAll} onEscape={escape}
          overlay={colourCodeOpen ? <ColourCode map={loaded} view={view} /> : undefined}
        />
      );
    }
    if (view === "neighbourhood") {
      return (
        <Neighbourhood map={loaded} pinnedId={pinnedId} kinds={kindFilter} includeLibraries={includeLibraries} commit={commit ?? null} lens={lens}
          onPin={pinItem} onToggleKind={toggleKind} onClearAll={clearAll} onEscape={escape}
          overlay={colourCodeOpen ? <ColourCode map={loaded} view={view} /> : undefined}
        />
      );
    }
    if (view === "layers") {
      return (
        <Layers map={loaded} kinds={kindFilter} selection={selection} mode={mode} commit={commit ?? null} lens={lens}
          includeLibraries={includeLibraries} onPin={togglePin} onClearAll={clearAll} onEscape={escape}
          overlay={colourCodeOpen ? <ColourCode map={loaded} view={view} /> : undefined}
          barControls={<ViewControls mode={mode} onMode={setMode} kindFilter={kindFilter} onToggleKind={toggleKind} />}
        />
      );
    }
    if (view === "treemap") {
      return (
        <Treemap map={loaded} kinds={kindFilter} selection={selection} mode={mode} commit={commit ?? null} lens={lens}
          root={treemapRoot} colour={treemapColour}
          onDrill={drillTreemap} onColour={setTreemapColour} onPin={togglePin}
          onClearAll={clearAll} onEscape={escape}
          overlay={colourCodeOpen ? <ColourCode map={loaded} view={view} /> : undefined}
          barControls={<ViewControls mode={mode} onMode={setMode} kindFilter={kindFilter} onToggleKind={toggleKind} />}
        />
      );
    }
    if (view === "deps") {
      return (
        <Dependencies map={loaded} kinds={kindFilter} selection={selection} mode={mode} commit={commit ?? null} lens={lens}
          includeLibraries={includeLibraries} level={depLevel} reveal={reveal}
          onLevel={setDepLevel} onToggleImports={() => toggleKind("imports")} onPin={togglePin}
          onClearAll={clearAll} onEscape={escape}
          overlay={colourCodeOpen ? <ColourCode map={loaded} view={view} /> : undefined}
          barControls={<ViewControls mode={mode} onMode={setMode} kindFilter={kindFilter} onToggleKind={toggleKind} />}
        />
      );
    }
    if (view === "render") {
      return (
        <RenderTree map={loaded} kinds={kindFilter} selection={selection} mode={mode} commit={commit ?? null} lens={lens}
          includeLibraries={includeLibraries} expanded={renderExpanded} reveal={reveal}
          onToggle={toggleRenderNode} onPin={togglePin}
          onClearAll={clearAll} onEscape={escape} onCollapseAll={collapseRender} onExpandLevel={expandRenderLevel} onExpandAll={expandRenderAll}
          overlay={colourCodeOpen ? <ColourCode map={loaded} view={view} /> : undefined}
          barControls={<ViewControls mode={mode} onMode={setMode} kindFilter={kindFilter} onToggleKind={toggleKind} />}
        />
      );
    }
    if (view === "nested") {
      return (
        <NestedView map={loaded} kinds={kindFilter} selection={selection} mode={mode} commit={commit ?? null} lens={lens}
          includeLibraries={includeLibraries} hide={hide} expanded={nestedExpanded} isolated={nestedIsolated} reveal={reveal}
          onToggle={toggleNestedNode} onIsolate={isolateNested} onPin={togglePin}
          onClearAll={clearAll} onEscape={escape} onCollapseAll={collapseNested} onExpandLevel={expandNestedLevel}
          overlay={colourCodeOpen ? <ColourCode map={loaded} view={view} /> : undefined}
          barControls={<ViewControls mode={mode} onMode={setMode} kindFilter={kindFilter} onToggleKind={toggleKind} />}
        />
      );
    }
    if (view === "tree") {
      return (
        <TreeView map={loaded} kinds={kindFilter} selection={selection} mode={mode} commit={commit ?? null} lens={lens}
          includeLibraries={includeLibraries} hide={hide} showDescriptions={showDescriptions} expanded={treeExpanded} isolated={treeIsolated} reveal={reveal} repoPath={repoPath}
          onToggle={toggleTreeNode} onIsolate={isolateTree} onPin={togglePin} onSelectNode={revealAndPin} onPeek={togglePeek}
          onClearAll={clearAll} onEscape={escape} onCollapseAll={collapseTree} onExpandLevel={expandTreeLevel} onError={showError}
          overlay={colourCodeOpen ? <ColourCode map={loaded} view={view} /> : undefined}
          barControls={<ViewControls mode={mode} onMode={setMode} kindFilter={kindFilter} onToggleKind={toggleKind} />}
        />
      );
    }
    return (
      <Canvas map={loaded} openCards={openCards} kinds={kindFilter}
          focusedCard={focusedCard}
          includeLibraries={includeLibraries}
          hide={hide}
          onToggle={toggleCard}
          selection={selection}
          mode={mode}
          commit={commit ?? null}
          lens={lens}
          reveal={reveal}
          onFocus={focusCard}
          onDive={diveInto}
          onPin={togglePin}
          onClearAll={clearAll}
          onEscape={escape}
          onCollapseAll={collapseAll}
          onExpandRows={expandRows}
          overlay={colourCodeOpen ? <ColourCode map={loaded} view={view} /> : undefined}
          barControls={<ViewControls mode={mode} onMode={setMode} kindFilter={kindFilter} onToggleKind={toggleKind} />}
         />
    );
  };

  const detail = map?.manifest.detail;
  const diveId = dive?.trail[dive.trail.length - 1];
  const diveModel = useMemo(
    () => (detail === undefined || diveId === undefined ? null : buildDive(detail, diveId)),
    [detail, diveId],
  );
  // The side panel describes the map, so it is hidden while diving.
  const panel = map && diveModel === null ? sidePanel(map, commit ?? null) : null;

  return (
    <div className="app">
      <Sidebar
        map={map}
        view={view}
        onView={setView}
        recent={recent}
        onOpenFile={openFile}
        onOpenRecent={openRecent}
        onClearRecent={clearRecent}
        onPickNode={revealAndPin}
        onPickCommit={showCommit}
        onOverview={() => setOverviewOpen(true)}
        activeFeatureId={lens?.type === "feature" ? lens.id : null}
        onPickFeature={(id) => showLens({ type: "feature", id })}
        onAllFeatures={closeLens}
        onPickTool={(category) => showLens({ type: "tool", category })}
        includeLibraries={includeLibraries}
        onToggleLibraries={toggleLibraries}
        showDescriptions={showDescriptions}
        onToggleDescriptions={toggleDescriptions}
        publicOnly={publicOnly}
        onTogglePublicOnly={togglePublicOnly}
        colourCodeOpen={colourCodeOpen}
        onToggleColourCode={() => setColourCodeOpen(!colourCodeOpen)}
        loadingShards={loadingShards}
        issuesOpen={issuesOpen}
        onToggleIssues={toggleIssues}
        tourOpen={tour !== null}
        onToggleTour={toggleTour}
      />
      <div className={panel === null ? "main" : "main has-panel"}>
        <ThemeSwitch />
        {map && tour !== null && <Tour map={map} index={tour} onStep={showTourStep} onClose={closeTour} />}
        {map && peek && <Peek projectKey={projectKeyOf(map)} target={peek} repoPath={repoPath} onClose={closePeek} onError={showError} />}
        {map && notes && overviewOpen && (
          <Overview map={map} notes={notes} onShowPart={showPart} onClose={() => setOverviewOpen(false)} />
        )}
        {error && <div className="error" role="alert">{error}</div>}
        {map ? (
          <div className="workspace">
            <div className="view-stack">
              <div className="view-base" inert={diveModel !== null}>{viewElement(map)}</div>
              {dive !== null && diveModel !== null && (
                <DiveView
                  key={diveModel.componentId}
                  map={map}
                  model={diveModel}
                  trail={dive.trail.map((id) => detail?.nodes.get(id)?.name ?? id)}
                  pinned={dive.pinned}
                  mode={mode}
                  legendOpen={colourCodeOpen}
                  onPin={pinDiveRow}
                  onBack={diveBack}
                  onDive={diveInto}
                />
              )}
            </div>
            {panel}
          </div>
        ) : (
          <div className="empty">
            <p>Open a codemap file to start.</p>
            <RecentList entries={recent} onOpen={openRecent} />
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
