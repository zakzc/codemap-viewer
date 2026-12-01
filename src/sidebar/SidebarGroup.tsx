import type { ReactNode } from "react";

/** A titled group of commands; the title is hidden (but kept for screen readers) when the bar is collapsed. */
export function SidebarGroup({ title, collapsed, children }: { title: string; collapsed: boolean; children: ReactNode }) {
  return (
    <section className="sb-group" aria-label={title}>
      <h2 className={collapsed ? "sb-heading sb-heading-hidden" : "sb-heading"}>{title}</h2>
      {children}
    </section>
  );
}
