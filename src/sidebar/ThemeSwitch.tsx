import { Icon } from "./icons.tsx";
import { useTheme } from "./useTheme.ts";

/** Light | Dark switch, top right of the canvas. */
export function ThemeSwitch() {
  const { theme, choose } = useTheme();
  return (
    <div className="theme-switch" role="group" aria-label="Background">
      <button type="button" aria-pressed={theme === "light"} onClick={() => choose("light")}><Icon name="sun" />Light</button>
      <button type="button" aria-pressed={theme === "dark"} onClick={() => choose("dark")}><Icon name="moon" />Dark</button>
    </div>
  );
}
