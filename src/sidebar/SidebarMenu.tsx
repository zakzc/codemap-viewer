import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { SidebarItem } from "./SidebarItem.tsx";
import type { IconName } from "./icons.tsx";

interface SidebarMenuProps {
  icon: IconName;
  label: string;
  collapsed: boolean;
  disabledHint: string | null;
  /** Expanded bar: starts open (the recent maps) or closed (features, tools). */
  startOpen?: boolean;
  badge?: string;
  /** The list items (`<li>`). */
  children: ReactNode;
}

/** A command with a list: shown inline under the item when the bar is expanded, as a flyout to the right when it is collapsed. */
export function SidebarMenu({ icon, label, collapsed, disabledHint, startOpen = false, badge, children }: SidebarMenuProps) {
  const [open, setOpen] = useState(startOpen && !collapsed);
  const wrapper = useRef<HTMLDivElement>(null);

  // A flyout belongs to the collapsed bar only; the inline list to the expanded one.
  useEffect(() => setOpen(startOpen && !collapsed), [collapsed, startOpen]);

  useEffect(() => {
    if (!open || !collapsed) return;
    const onDown = (event: globalThis.MouseEvent) => {
      if (event.target instanceof Node && wrapper.current?.contains(event.target) !== true) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, collapsed]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !open || !collapsed) return;
    event.stopPropagation();
    setOpen(false);
  };
  const closeAfterPick = (event: MouseEvent) => {
    if (collapsed && event.target instanceof Element && event.target.closest("button") !== null) setOpen(false);
  };
  const listId = `sb-list-${label.replace(/\s+/g, "-").toLowerCase()}`;

  return (
    <div ref={wrapper} className="sb-menu" onKeyDown={onKeyDown}>
      <SidebarItem icon={icon} label={label} collapsed={collapsed} disabledHint={disabledHint} expanded={collapsed ? undefined : open} badge={badge} onClick={() => setOpen(!open)} />
      {open && disabledHint === null && (
        <ul id={listId} className={collapsed ? "sb-list sb-flyout" : "sb-list sb-inline"} aria-label={label} onClick={closeAfterPick}>
          {children}
        </ul>
      )}
    </div>
  );
}
