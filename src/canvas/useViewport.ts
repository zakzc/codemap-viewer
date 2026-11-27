import { useCallback, useEffect, useRef, useState } from "react";
import type { FocusEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { IDENTITY, PAN_THRESHOLD, centerOn, fitTransform, toContent, zoomAt, zoomTo } from "./viewport.ts";
import type { Size, Transform } from "./viewport.ts";

const WHEEL_ZOOM_SPEED = 0.01;
const BUTTON_ZOOM = 1.25;

interface PanStart {
  pointer: number;
  x: number;
  y: number;
  from: Transform;
  moved: boolean;
}

/** Pan (drag, wheel), zoom (pinch/Ctrl+wheel, buttons), fit and centre for one view element. */
export function useViewport() {
  const ref = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState<Transform>(IDENTITY);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [panning, setPanning] = useState(false);
  const latest = useRef({ transform, size });
  latest.current = { transform, size };
  const pan = useRef<PanStart | null>(null);
  const justPanned = useRef(false);

  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) {
        const factor = Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED);
        setTransform((t) => zoomAt(t, factor, event.clientX - rect.left, event.clientY - rect.top));
      } else {
        setTransform((t) => ({ ...t, x: t.x - event.deltaX, y: t.y - event.deltaY }));
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    // Focusing an off-screen row must not scroll the element; onFocus below moves the view instead.
    const resetScroll = () => {
      element.scrollLeft = 0;
      element.scrollTop = 0;
    };
    element.addEventListener("scroll", resetScroll);
    return () => {
      element.removeEventListener("scroll", resetScroll);
      observer.disconnect();
      element.removeEventListener("wheel", onWheel);
    };
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    pan.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, from: latest.current.transform, moved: false };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = pan.current;
    if (start === null || start.pointer !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moved) {
      if (Math.hypot(dx, dy) <= PAN_THRESHOLD) return;
      start.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setPanning(true);
    }
    setTransform({ ...start.from, x: start.from.x + dx, y: start.from.y + dy });
  };
  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = pan.current;
    if (start === null || start.pointer !== event.pointerId) return;
    pan.current = null;
    if (!start.moved) return;
    setPanning(false);
    justPanned.current = true;
    setTimeout(() => (justPanned.current = false), 0);
  };
  /** Capture-phase: a click that ends a pan must not pin, expand or clear anything. */
  const onClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!justPanned.current) return;
    event.stopPropagation();
    event.preventDefault();
  };

  const fit = useCallback((content: Size) => setTransform(fitTransform(content, latest.current.size)), []);
  const zoomBy = useCallback((direction: 1 | -1) => {
    const { size: view } = latest.current;
    setTransform((t) => zoomAt(t, direction === 1 ? BUTTON_ZOOM : 1 / BUTTON_ZOOM, view.width / 2, view.height / 2));
  }, []);
  const actualSize = useCallback(() => setTransform((t) => zoomTo(t, 1, latest.current.size)), []);
  const centerContent = useCallback((px: number, py: number) => {
    setTransform((t) => centerOn(t, px, py, latest.current.size));
  }, []);

  /** Centres a rendered element (found by the caller in the DOM) in the view. */
  const centerElement = useCallback((target: Element) => {
    const host = ref.current;
    if (host === null) return;
    const hostBox = host.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const point = toContent(latest.current.transform, box.left + box.width / 2 - hostBox.left, box.top + box.height / 2 - hostBox.top);
    centerContent(point.x, point.y);
  }, [centerContent]);

  /** Tab or arrow focus on a row that is off screen brings it to the middle. */
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element) || event.target === event.currentTarget) return;
    const host = event.currentTarget.getBoundingClientRect();
    const box = event.target.getBoundingClientRect();
    if (box.left < host.left || box.right > host.right || box.top < host.top || box.bottom > host.bottom) centerElement(event.target);
  };

  return {
    ref, transform, size, panning, fit, zoomBy, actualSize, centerContent, centerElement,
    handlers: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd, onClickCapture, onFocus },
  };
}
