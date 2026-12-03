import { Icon } from "./icons.tsx";
import { THEMES } from "./theme.ts";
import type { Theme } from "./theme.ts";
import { useTheme } from "./useTheme.ts";

const LABELS: Record<Theme, string> = { dark: "Dark", light: "Light", solarized: "Solarized", sepia: "Sepia" };

/** Dark | Light | Solarized | Sepia, plus the dotted-background toggle; top center of the canvas. */
export function ThemeSwitch() {
  const { theme, choose, dots, toggleDots } = useTheme();
  return (
    <div className="theme-switch" role="group" aria-label="Background">
      {THEMES.map((name) => (
        <button key={name} type="button" className={`ts-${name}`} aria-pressed={theme === name} onClick={() => choose(name)}>
          <span className="ts-swatch"><Icon name="arrow-right" /></span>{LABELS[name]}
        </button>
      ))}
      <span className="bar-sep" />
      <button type="button" className="ts-dots" aria-pressed={dots} aria-label="Dotted background" title="Dotted background" onClick={toggleDots}><Icon name="dots" /></button>
    </div>
  );
}
