export const MIN_SCALE = 0.1;
export const MAX_SCALE = 4;
export const FIT_PADDING = 40;
/** A press that moves farther than this is a pan, not a click. */
export const PAN_THRESHOLD = 4;

/** Screen position of content point (0,0) and the zoom factor: screen = content * k + (x, y). */
export interface Transform {
  x: number;
  y: number;
  k: number;
}

export interface Size {
  width: number;
  height: number;
}

export const IDENTITY: Transform = { x: 0, y: 0, k: 1 };

export function clampScale(k: number): number {
  return Number.isFinite(k) ? Math.min(MAX_SCALE, Math.max(MIN_SCALE, k)) : 1;
}

/** Scales the whole content to fit the view (never above 100%), centred. Empty content or view gives the identity. */
export function fitTransform(content: Size, view: Size, padding = FIT_PADDING): Transform {
  if (content.width <= 0 || content.height <= 0 || view.width <= 0 || view.height <= 0) return IDENTITY;
  const k = clampScale(Math.min(1, (view.width - 2 * padding) / content.width, (view.height - 2 * padding) / content.height));
  return { k, x: (view.width - content.width * k) / 2, y: (view.height - content.height * k) / 2 };
}

/** Zooms by `factor` keeping the content under screen point (cx, cy) in place. */
export function zoomAt(t: Transform, factor: number, cx: number, cy: number): Transform {
  const k = clampScale(t.k * factor);
  const ratio = k / t.k;
  return { k, x: cx - (cx - t.x) * ratio, y: cy - (cy - t.y) * ratio };
}

/** Sets the zoom to `k`, keeping the centre of the view in place. */
export function zoomTo(t: Transform, k: number, view: Size): Transform {
  return zoomAt(t, clampScale(k) / t.k, view.width / 2, view.height / 2);
}

/** Moves the view so content point (px, py) sits in the middle of the view. */
export function centerOn(t: Transform, px: number, py: number, view: Size): Transform {
  return { k: t.k, x: view.width / 2 - px * t.k, y: view.height / 2 - py * t.k };
}

export function toContent(t: Transform, sx: number, sy: number): { x: number; y: number } {
  return { x: (sx - t.x) / t.k, y: (sy - t.y) / t.k };
}

/** The part of the content that is on screen. */
export function visibleRect(t: Transform, view: Size): { x: number; y: number; width: number; height: number } {
  return { x: -t.x / t.k, y: -t.y / t.k, width: view.width / t.k, height: view.height / t.k };
}
