import { z } from "zod";

/* ── The visitor's theme ──────────────────────────────────────────────────────
   What restyle_view may change, and nothing else: a closed set of tokens, no
   CSS, no code. Each token maps to CSS variables on <html> (see globals.css,
   "The visitor's theme"); the choice is saved on the visitor and rendered on
   the server, so it holds across pages and visits without a flash.
   ─────────────────────────────────────────────────────────────────────────── */

export const ACCENTS = {
  slate: { base: "#3a4f8c", ink: "#f9fafb", label: "Slate indigo" },
  ink: { base: "#1a1c21", ink: "#f9fafb", label: "Ink" },
  cobalt: { base: "#2f5bd3", ink: "#ffffff", label: "Cobalt" },
  teal: { base: "#0f6b6b", ink: "#ffffff", label: "Teal" },
  forest: { base: "#2d6a4a", ink: "#ffffff", label: "Forest" },
  plum: { base: "#6a3d8f", ink: "#ffffff", label: "Plum" },
  clay: { base: "#a0482a", ink: "#ffffff", label: "Clay" },
} as const;

export const DENSITY = { compact: 0.75, comfortable: 1, spacious: 1.25 } as const;
export const TYPE_SCALE = { small: 0.9375, default: 1, large: 1.0625 } as const;

const mode = z.enum(["light", "dark"]);
const accent = z.enum(Object.keys(ACCENTS) as [keyof typeof ACCENTS, ...(keyof typeof ACCENTS)[]]);
const density = z.enum(["compact", "comfortable", "spacious"]);
const typeScale = z.enum(["small", "default", "large"]);
/** focus collapses the rail so the content gets the room. */
const layout = z.enum(["default", "focus"]);

export const themeSchema = z.object({
  mode: mode.default("light"),
  accent: accent.default("slate"),
  density: density.default("comfortable"),
  typeScale: typeScale.default("default"),
  layout: layout.default("default"),
});

export type Theme = z.infer<typeof themeSchema>;
export const DEFAULT_THEME: Theme = themeSchema.parse({});

/** A partial change, as restyle_view receives it. Built from the bare enums:
 *  `themeSchema.partial()` would fill every omitted token with its default
 *  and quietly undo the visitor's other choices. */
export const themePatchSchema = z.object({
  mode: mode.optional(),
  accent: accent.optional(),
  density: density.optional(),
  typeScale: typeScale.optional(),
  layout: layout.optional(),
});

export function parseTheme(value: unknown): Theme {
  const parsed = themeSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : DEFAULT_THEME;
}

/** The CSS variables and attributes a theme puts on <html>. */
export function themeAttributes(theme: Theme) {
  const accent = ACCENTS[theme.accent];
  return {
    "data-mode": theme.mode,
    "data-layout": theme.layout,
    style: {
      "--theme-accent": accent.base,
      "--theme-accent-ink": accent.ink,
      "--theme-density": String(DENSITY[theme.density]),
      "--theme-type": String(TYPE_SCALE[theme.typeScale]),
    } as Record<string, string>,
  };
}

export function describeTheme(theme: Theme) {
  return [
    theme.mode === "dark" ? "Dark" : "Light",
    ACCENTS[theme.accent].label,
    theme.density !== "comfortable" ? theme.density : null,
    theme.typeScale !== "default" ? `${theme.typeScale} text` : null,
    theme.layout === "focus" ? "focus layout" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
