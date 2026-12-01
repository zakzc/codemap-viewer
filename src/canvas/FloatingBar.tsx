import type { ReactNode } from "react";

interface FloatingBarProps {
  /** Current zoom as a fraction (1 = 100%). */
  zoom: number;
  onFit: () => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onActualSize: () => void;
  /** Views without expandable parts leave these out. */
  onCollapseAll?: () => void;
  onExpandLevel?: () => void;
  /** Extra controls (highlight mode, kind filter). */
  children?: ReactNode;
}

/** Bottom-centre bar: fit, zoom, collapse/expand and the controls passed in. */
export function FloatingBar({ zoom, onFit, onZoomOut, onZoomIn, onActualSize, onCollapseAll, onExpandLevel, children }: FloatingBarProps) {
  return (
    <div className="floating-bar" role="toolbar" aria-label="View controls" onClick={(event) => event.stopPropagation()}>
      <button type="button" onClick={onFit} title="Fit to screen">Fit</button>
      <button type="button" onClick={onZoomOut} aria-label="Zoom out" title="Zoom out">−</button>
      <button type="button" onClick={onActualSize} title="Actual size (100%)">{Math.round(zoom * 100)}%</button>
      <button type="button" onClick={onZoomIn} aria-label="Zoom in" title="Zoom in">+</button>
      {onCollapseAll !== undefined && <span className="bar-sep" aria-hidden="true" />}
      {onCollapseAll !== undefined && <button type="button" onClick={onCollapseAll} title="Back to the initial view">Collapse all</button>}
      {onExpandLevel !== undefined && <button type="button" onClick={onExpandLevel} title="Open every card one level deeper">Expand one level</button>}
      {children}
    </div>
  );
}
