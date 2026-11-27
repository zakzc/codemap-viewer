/** Colours for the language bar, chips and card stripes. Pure: no React. */

const LANGUAGES: Record<string, { label: string; colour: string }> = {
  typescript: { label: "TypeScript", colour: "#3178c6" },
  javascript: { label: "JavaScript", colour: "#d4b52a" },
  python: { label: "Python", colour: "#3572a5" },
  rust: { label: "Rust", colour: "#c0714a" },
  go: { label: "Go", colour: "#00add8" },
  java: { label: "Java", colour: "#b07219" },
  kotlin: { label: "Kotlin", colour: "#a97bff" },
  swift: { label: "Swift", colour: "#f05138" },
  csharp: { label: "C#", colour: "#178600" },
  cpp: { label: "C++", colour: "#f34b7d" },
  c: { label: "C", colour: "#7a7a7a" },
  ruby: { label: "Ruby", colour: "#cc342d" },
  php: { label: "PHP", colour: "#4f5d95" },
  html: { label: "HTML", colour: "#e34c26" },
  css: { label: "CSS", colour: "#7b4fc4" },
  scss: { label: "SCSS", colour: "#c6538c" },
  shell: { label: "Shell", colour: "#89e051" },
  batchfile: { label: "Batchfile", colour: "#c1f12e" },
  mermaid: { label: "Mermaid", colour: "#e0556b" },
  markdown: { label: "Markdown", colour: "#6b8fb5" },
  json: { label: "JSON", colour: "#8a8f98" },
  sql: { label: "SQL", colour: "#e38c00" },
};

export const OTHER_LANGUAGE = "Other";
export const OTHER_COLOUR = "#8b949e";

/** Colours for non-language chips and library cards. */
export const APPROACH_COLOURS = {
  framework: "#8957e5",
  library: "#d29922",
  tool: "#768390",
  platform: "#1f9d8b",
} as const;
export type Approach = keyof typeof APPROACH_COLOURS;

const ALIASES: Record<string, string> = { "c++": "cpp", "c#": "csharp", "node.js": "javascript", sh: "shell", bash: "shell" };

function keyOf(name: string): string {
  const key = name.trim().toLowerCase();
  return ALIASES[key] ?? key;
}

const EXTENSIONS: Record<string, string> = {
  ts: "typescript", tsx: "typescript", mts: "typescript", cts: "typescript",
  js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript",
  py: "python", rs: "rust", go: "go", java: "java", kt: "kotlin", swift: "swift", cs: "csharp",
  cpp: "cpp", cc: "cpp", hpp: "cpp", c: "c", h: "c", rb: "ruby", php: "php",
  html: "html", css: "css", scss: "scss", sh: "shell", sql: "sql",
};

/** Language of a source file from its extension, or undefined when it is not a known source language. */
export function languageOfPath(path: string | undefined): string | undefined {
  if (path === undefined) return undefined;
  const dot = path.lastIndexOf(".");
  if (dot < 0 || path.lastIndexOf("/") > dot) return undefined;
  return EXTENSIONS[path.slice(dot + 1).toLowerCase()];
}

function hueOf(name: string): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

/** Same name (any casing) → same colour everywhere; unknown names get a stable hue. */
export function languageColour(name: string): string {
  const key = keyOf(name);
  if (key === OTHER_LANGUAGE.toLowerCase()) return OTHER_COLOUR;
  return LANGUAGES[key]?.colour ?? `hsl(${hueOf(key)} 55% 50%)`;
}

export function languageLabel(name: string): string {
  return LANGUAGES[keyOf(name)]?.label ?? name;
}
