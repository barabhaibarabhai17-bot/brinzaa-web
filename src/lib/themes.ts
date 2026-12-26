export type ThemePreset =
  | "signature-blue"
  | "aqua-teal"
  | "royal-indigo"
  | "crisp-slate";

export interface ThemeConfig {
  id: ThemePreset;
  name: string;
  description: string;
  navy: string;
  brand: string;
  accent: string;
  light: string;
  ink: string;
}

export const THEME_PRESETS: Record<ThemePreset, ThemeConfig> = {
  "signature-blue": {
    id: "signature-blue",
    name: "Midnight Marine",
    description: "Deep midnight navy, refined marine blue, and porcelain surfaces.",
    navy: "#0E223D",
    brand: "#1B649B",
    accent: "#28A9E8",
    light: "#F5F8FB",
    ink: "#14263E",
  },
  "aqua-teal": {
    id: "aqua-teal",
    name: "Seafoam Linen",
    description: "Serene oceanic teal inspired by freshly rinsed cotton.",
    navy: "#0B333E",
    brand: "#0F766E",
    accent: "#2DD4BF",
    light: "#F2FAF9",
    ink: "#134040",
  },
  "royal-indigo": {
    id: "royal-indigo",
    name: "Twilight Indigo",
    description: "Tailored indigo ink with understated luminous accents.",
    navy: "#1B1942",
    brand: "#3B36A8",
    accent: "#818CF8",
    light: "#F2F3FB",
    ink: "#1B1942",
  },
  "crisp-slate": {
    id: "crisp-slate",
    name: "Architectural Slate",
    description: "Minimal slate charcoal paired with crisp cobalt clarity.",
    navy: "#0F172A",
    brand: "#1D4ED8",
    accent: "#60A5FA",
    light: "#F6F8FA",
    ink: "#1E293B",
  },
};

export function getThemeConfig(preset?: string | null): ThemeConfig {
  if (preset && preset in THEME_PRESETS) {
    return THEME_PRESETS[preset as ThemePreset];
  }
  return THEME_PRESETS["signature-blue"];
}
