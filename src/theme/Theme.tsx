import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { colorScheme } from "nativewind";
import { loadJson, saveJson } from "@/src/storage/asyncJson";
import { COLOR_SCHEME_KEY } from "@/src/storage/keys";
import { palettes, themeVars, type AppScheme, type ThemeColors } from "@/src/theme/palette";

type ThemeValue = {
  scheme: AppScheme;
  colors: ThemeColors;
  vars: (typeof themeVars)[AppScheme];
  setScheme: (scheme: AppScheme) => void;
  toggle: () => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

function normalize(value: unknown): AppScheme {
  return value === "light" ? "light" : "dark";
}

export function useThemeBoot() {
  const [state, setState] = useState<{ ready: boolean; scheme: AppScheme }>({ ready: false, scheme: "dark" });

  useEffect(() => {
    let active = true;
    loadJson<unknown>(COLOR_SCHEME_KEY, "dark").then((stored) => {
      if (!active) return;
      setState({ ready: true, scheme: normalize(stored) });
    });
    return () => {
      active = false;
    };
  }, []);

  return state;
}

export function ThemeProvider({ initialScheme, children }: { initialScheme: AppScheme; children: ReactNode }) {
  const [scheme, setSchemeState] = useState<AppScheme>(initialScheme);

  useEffect(() => {
    colorScheme.set(initialScheme);
  }, [initialScheme]);

  const setScheme = useCallback((next: AppScheme) => {
    setSchemeState(next);
    colorScheme.set(next);
    void saveJson(COLOR_SCHEME_KEY, next);
  }, []);

  const toggle = useCallback(() => {
    setScheme(scheme === "dark" ? "light" : "dark");
  }, [scheme, setScheme]);

  const value = useMemo<ThemeValue>(
    () => ({
      scheme,
      colors: palettes[scheme],
      vars: themeVars[scheme],
      setScheme,
      toggle,
    }),
    [scheme, setScheme, toggle]
  );

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1, backgroundColor: value.colors.background }, value.vars]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useAppTheme must be used within ThemeProvider");
  return value;
}
