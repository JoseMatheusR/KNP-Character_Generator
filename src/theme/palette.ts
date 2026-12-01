import { vars } from "nativewind";

export type AppScheme = "light" | "dark";

export type ThemeColors = {
  background: string;
  foreground: string;
  card: string;
  cardStrong: string;
  border: string;
  primary: string;
  primarySoft: string;
  accent: string;
  destructive: string;
  success: string;
  muted: string;
  mutedForeground: string;
  sand: string;
  terminal: string;
};

const dark: ThemeColors = {
  background: "#0B0B09",
  foreground: "#F2E7CF",
  card: "#15130F",
  cardStrong: "#201B14",
  border: "#7D6C58",
  primary: "#D05E3E",
  primarySoft: "#3A1C17",
  accent: "#D7A63B",
  destructive: "#E05A47",
  success: "#9FBA72",
  muted: "#29231B",
  mutedForeground: "#B5A68F",
  sand: "#E0BE83",
  terminal: "#B7CC8A",
};

const light: ThemeColors = {
  background: "#FFFFFF",
  foreground: "#141414",
  card: "#FFFFFF",
  cardStrong: "#F6F6F6",
  border: "#E4E4E4",
  primary: "#F50302",
  primarySoft: "#FFE8E6",
  accent: "#F50302",
  destructive: "#C40000",
  success: "#1B7A32",
  muted: "#F3F3F3",
  mutedForeground: "#5C5C5C",
  sand: "#F50302",
  terminal: "#F50302",
};

export const palettes: Record<AppScheme, ThemeColors> = { light, dark };

export const themeVars: Record<AppScheme, ReturnType<typeof vars>> = {
  light: vars({
    "--color-background": light.background,
    "--color-foreground": light.foreground,
    "--color-card": light.card,
    "--color-card-strong": light.cardStrong,
    "--color-border": light.border,
    "--color-primary": light.primary,
    "--color-primary-soft": light.primarySoft,
    "--color-accent": light.accent,
    "--color-destructive": light.destructive,
    "--color-success": light.success,
    "--color-muted": light.muted,
    "--color-muted-foreground": light.mutedForeground,
    "--color-sand": light.sand,
    "--color-terminal": light.terminal,
  }),
  dark: vars({
    "--color-background": dark.background,
    "--color-foreground": dark.foreground,
    "--color-card": dark.card,
    "--color-card-strong": dark.cardStrong,
    "--color-border": dark.border,
    "--color-primary": dark.primary,
    "--color-primary-soft": dark.primarySoft,
    "--color-accent": dark.accent,
    "--color-destructive": dark.destructive,
    "--color-success": dark.success,
    "--color-muted": dark.muted,
    "--color-muted-foreground": dark.mutedForeground,
    "--color-sand": dark.sand,
    "--color-terminal": dark.terminal,
  }),
};
