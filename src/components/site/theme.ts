import type { SiteConfig, TemplateId } from "@/lib/site/config";

interface Palette {
  bg: string;
  fg: string;
  muted: string;
  card: string;
  line: string;
}

const PALETTES: Record<TemplateId, Palette> = {
  fjord: { bg: "#f7f4ee", fg: "#1b2a2a", muted: "#5e6a69", card: "#ffffff", line: "#e6dfd2" },
  studio: { bg: "#ffffff", fg: "#15171a", muted: "#666b73", card: "#f4f3f0", line: "#e6e4df" },
  kveld: { bg: "#14120f", fg: "#f2ece1", muted: "#a59d90", card: "#1e1b17", line: "#2f2a24" },
};

/** Svart eller hvit tekst oppå en farge, etter hva som er mest lesbart. */
export function onColor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return l > 0.4 ? "#15171a" : "#ffffff";
}

/** CSS-variabler for hele nettsiden. Brukes som style på ytterste element. */
export function themeVars(c: SiteConfig): React.CSSProperties {
  const p = PALETTES[c.template];
  return {
    ["--bg" as string]: p.bg,
    ["--fg" as string]: p.fg,
    ["--muted" as string]: p.muted,
    ["--card" as string]: p.card,
    ["--line" as string]: p.line,
    ["--p" as string]: c.primary,
    ["--on-p" as string]: onColor(c.primary),
    ["--a" as string]: c.accent,
    colorScheme: c.template === "kveld" ? "dark" : "light",
  };
}

/** Klassen for overskrifter, etter valgt skrift. */
export const headingFont = (c: SiteConfig) => (c.font === "serif" ? "font-display tracking-tight" : "font-sans font-bold tracking-tight");
