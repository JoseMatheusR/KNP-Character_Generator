import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "react-native-reanimated";
import "../global.css";
import { ThemeProvider as AppTheme, useAppTheme, useThemeBoot } from "@/src/theme/Theme";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });
  const boot = useThemeBoot();

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded && boot.ready) SplashScreen.hideAsync();
  }, [boot.ready, loaded]);

  if (!loaded || !boot.ready) return null;

  return (
    <SafeAreaProvider>
      <AppTheme initialScheme={boot.scheme}>
        <ThemedStack />
      </AppTheme>
    </SafeAreaProvider>
  );
}

function ThemedStack() {
  const { scheme, colors } = useAppTheme();
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    dark: scheme === "dark",
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.card,
      text: colors.sand,
      border: colors.border,
      primary: colors.primary,
      notification: colors.primary,
    },
  };

  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <ThemeProvider value={navigationTheme}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.card },
            headerShadowVisible: false,
            headerTintColor: colors.sand,
            headerTitleStyle: { fontFamily: "SpaceMono", fontSize: 14 },
            headerBackTitle: "VOLTAR",
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" options={{ title: "> KNP_TERMINAL" }} />
          <Stack.Screen name="create" options={{ title: "> NOVO_AGENTE" }} />
          <Stack.Screen name="sheet/[id]" options={{ title: "> REGISTRO_AGENTE" }} />
          <Stack.Screen name="homebrew" options={{ title: "> ARQUIVO_HOMEBREW" }} />
        </Stack>
      </ThemeProvider>
    </>
  );
}
