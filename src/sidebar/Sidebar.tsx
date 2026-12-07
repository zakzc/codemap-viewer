import { useCallback, useState } from "react";
import { VIEWS } from "../model/views.ts";
import type { ViewMode } from "../model/views.ts";
import type { LoadedMap, NodeId } from "../model/types.ts";
import { warningNotes } from "../model/v5Project.ts";
import { FeatureItems, ToolItems } from "../panels/LensMenus.tsx";
import { RecentItems } from "../panels/RecentMaps.tsx";
import { Search } from "../panels/Search.tsx";
import { Icon, VIEW_ICONS } from "./icons.tsx";
import { controlStates } from "./layout.ts";
import { SidebarGroup } from "./SidebarGroup.tsx";
import { SidebarItem } from "./SidebarItem.tsx";
import { SidebarMenu } from "./SidebarMenu.tsx";
import { useSidebarCollapsed } from "./useSidebarCollapsed.ts";
import "./sidebar.css";

interface SidebarProps {
  map: LoadedMap | null;
  view: ViewMode;
  onView: (view: ViewMode) => void;
  recent: readonly string[];
  onOpenFile: () => void;
  onOpenRecent: (path: string) => void;
  onClearRecent: () => void;
  onPickNode: (id: NodeId) => void;
  onPickCommit: (hash: string) => void;
  onOverview: () => void;
  activeFeatureId: string | null;
  onPickFeature: (id: string) => void;
  onAllFeatures: () => void;
  onPickTool: (category: string) => void;
  includeLibraries: boolean;
  onToggleLibraries: () => void;
  showDescriptions: boolean;
  onToggleDescriptions: () => void;
  publicOnly: boolean;
  onTogglePublicOnly: () => void;
  colourCodeOpen: boolean;
  onToggleColourCode: () => void;
  loadingShards: ReadonlySet<string>;
  issuesOpen: boolean;
  onToggleIssues: () => void;
  tourOpen: boolean;
  onToggleTour: () => void;
}

function mapInfo(map: LoadedMap, loading: ReadonlySet<string>): string {
  const parts = [`${map.nodes.size} nodes`, `${map.edges.length} edges`];
  if (map.skipped > 0) parts.push(`${map.skipped} entries skipped`);
  parts.push(...warningNotes(map.manifest.detail));
  if (loading.size > 0) parts.push(`loading ${[...loading].join(", ")}…`);
  return parts.join(" · ");
}

/** The left bar: every command of the app in groups. Expanded (icon + name) or collapsed (icons only, names in tooltips). */
export function Sidebar(props: SidebarProps) {
  const { map } = props;
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const [searchToken, setSearchToken] = useState(0);
  const states = controlStates(map);
  const requestSearch = useCallback(() => {
    setCollapsed(false);
    setSearchToken((token) => token + 1);
  }, [setCollapsed]);
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
  const infoText = map === null ? "" : mapInfo(map, props.loadingShards);
  const projectName = map?.manifest.project?.name ?? "";

  return (
    <nav className={collapsed ? "sidebar sidebar-collapsed" : "sidebar"} aria-label="Main">
      <div className="sb-head">
        {!collapsed && <span className="sb-title">Codemap Viewer</span>}
        <button type="button" className="sb-toggle" aria-label={toggleLabel} aria-expanded={!collapsed} data-tip={collapsed ? toggleLabel : undefined} title={collapsed ? undefined : toggleLabel} onClick={() => setCollapsed(!collapsed)}>
          <Icon name="panel" />
        </button>
      </div>

      <div className="sb-scroll">
        <SidebarGroup title="Maps" collapsed={collapsed}>
          <SidebarItem icon="open" label="Open codemap…" collapsed={collapsed} onClick={props.onOpenFile} />
          <SidebarMenu icon="recent" label="Open recent" collapsed={collapsed} startOpen badge={props.recent.length > 0 ? String(props.recent.length) : undefined} disabledHint={props.recent.length === 0 ? "No maps opened before" : null}>
            <RecentItems entries={props.recent} onOpen={props.onOpenRecent} onClear={props.onClearRecent} />
          </SidebarMenu>
        </SidebarGroup>

        {map !== null && (
          <SidebarGroup title="View" collapsed={collapsed}>
            {VIEWS.map((info) => (
              <SidebarItem key={info.id} icon={VIEW_ICONS[info.id]} label={info.label} collapsed={collapsed} current={props.view === info.id} onClick={() => props.onView(info.id)} />
            ))}
          </SidebarGroup>
        )}

        {map !== null && (
          <SidebarGroup title="Explore" collapsed={collapsed}>
            {collapsed && <SidebarItem icon="search" label="Search" collapsed onClick={requestSearch} />}
            <div className={collapsed ? "sb-search sb-search-hidden" : "sb-search"}>
              <Search map={map} focusToken={searchToken} onShortcut={requestSearch} onPickNode={props.onPickNode} onPickCommit={props.onPickCommit} />
            </div>
            <SidebarItem icon="compass" label="Start here" collapsed={collapsed} pressed={props.tourOpen} onClick={props.onToggleTour} />
            <SidebarItem icon="overview" label="Overview" collapsed={collapsed} disabledHint={states.overview.hint} onClick={props.onOverview} />
            <SidebarItem icon="issues" label="Issues" collapsed={collapsed} pressed={props.issuesOpen} onClick={props.onToggleIssues} />
            <SidebarMenu icon="features" label="Features" collapsed={collapsed} disabledHint={states.features.hint}>
              <FeatureItems map={map} activeId={props.activeFeatureId} onPick={props.onPickFeature} onAll={props.onAllFeatures} />
            </SidebarMenu>
            <SidebarMenu icon="tools" label="Tools" collapsed={collapsed} disabledHint={states.tools.hint}>
              <ToolItems map={map} onPick={props.onPickTool} />
            </SidebarMenu>
          </SidebarGroup>
        )}

        {map !== null && (
          <SidebarGroup title="Display" collapsed={collapsed}>
            <SidebarItem icon="library" label="Include Libraries" collapsed={collapsed} pressed={props.includeLibraries} disabledHint={states.libraries.hint} onClick={props.onToggleLibraries} />
            <SidebarItem icon="description" label="Descriptions" collapsed={collapsed} pressed={props.showDescriptions} onClick={props.onToggleDescriptions} />
            <SidebarItem icon="public" label="Public only" collapsed={collapsed} pressed={props.publicOnly} onClick={props.onTogglePublicOnly} />
            <SidebarItem icon="palette" label="Color code" collapsed={collapsed} pressed={props.colourCodeOpen} onClick={props.onToggleColourCode} />
          </SidebarGroup>
        )}
      </div>

      <div className="sb-foot">
        {map !== null && !collapsed && (
          <div className="sb-info">
            <strong>{projectName}</strong>
            <span className="muted">{infoText}</span>
          </div>
        )}
        {map !== null && collapsed && (
          <button type="button" className="sb-item" aria-label={`${projectName}: ${infoText}`} data-tip={`${projectName}: ${infoText}`}>
            <Icon name="info" />
          </button>
        )}
      </div>
    </nav>
  );
}
