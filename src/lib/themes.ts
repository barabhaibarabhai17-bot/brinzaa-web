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
    name: "BRINZAA Signature Blue",
    description: "Official deep navy, brand blue & fresh sky accent.",
    navy: "#102B50",
    brand: "#167BC0",
    accent: "#28A9E8",
    light: "#F4F9FC",
    ink: "#172B49",
  },
  "aqua-teal": {
    id: "aqua-teal",
    name: "Aqua Fresh Teal",
    description: "Clean oceanic teal inspired by crisp water freshness.",
    navy: "#0B3B48",
    brand: "#0D9488",
    accent: "#2DD4BF",
    light: "#F0FDFA",
    ink: "#134E4A",
  },
  "royal-indigo": {
    id: "royal-indigo",
    name: "Royal Indigo Clean",
    description: "Modern deep indigo & soft luminous blue accents.",
    navy: "#1E1B4B",
    brand: "#4338CA",
    accent: "#818CF8",
    light: "#EEF2FF",
    ink: "#1E1B4B",
  },
  "crisp-slate": {
    id: "crisp-slate",
    name: "Crisp Slate Minimal",
    description: "Minimal architectural dark slate with clean cobalt blue.",
    navy: "#0F172A",
    brand: "#2563EB",
    accent: "#60A5FA",
    light: "#F8FAFC",
    ink: "#1E293B",
  },
};

export function getThemeConfig(preset?: string | null): ThemeConfig {
  if (preset && preset in THEME_PRESETS) {
    return THEME_PRESETS[preset as ThemePreset];
  }
  return THEME_PRESETS["signature-blue"];
}
