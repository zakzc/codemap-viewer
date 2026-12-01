import type { ReactNode } from "react";
import { Icon } from "./icons.tsx";
import type { IconName } from "./icons.tsx";

interface SidebarItemProps {
  icon: IconName;
  label: string;
  collapsed: boolean;
  onClick?: () => void;
  /** Toggle state (Include Libraries, Color code). */
  pressed?: boolean;
  /** The current choice among several (the view). */
  current?: boolean;
  disabledHint?: string | null;
  expanded?: boolean;
  /** Small text at the right (a count). */
  badge?: string;
  children?: ReactNode;
}

/** One command: icon + name when expanded, icon alone (name in the tooltip and `aria-label`) when collapsed. */
export function SidebarItem({ icon, label, collapsed, onClick, pressed, current, disabledHint, expanded, badge, children }: SidebarItemProps) {
  const disabled = disabledHint !== undefined && disabledHint !== null;
  const tip = disabled ? `${label}: ${disabledHint}` : label;
  return (
    <button
      type="button"
      className={current === true ? "sb-item sb-current" : "sb-item"}
      aria-label={label}
      aria-pressed={pressed}
      aria-current={current === true ? "true" : undefined}
      aria-expanded={expanded}
      disabled={disabled}
      title={collapsed ? undefined : (disabledHint ?? undefined)}
      data-tip={collapsed ? tip : undefined}
      onClick={onClick}
    >
      <Icon name={icon} />
      {!collapsed && <span className="sb-label">{label}</span>}
      {!collapsed && badge !== undefined && <span className="sb-badge">{badge}</span>}
      {!collapsed && expanded !== undefined && <Icon name={expanded ? "chevron-down" : "chevron-right"} />}
      {children}
    </button>
  );
}
