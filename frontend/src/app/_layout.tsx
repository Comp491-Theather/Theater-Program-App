import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/outfit";
import { Stack } from "expo-router";
import Head from "expo-router/head";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";

import { AuthProvider, useAuth } from "../auth-context";
import { ThemeProvider, useTheme } from "../theme-context";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    Outfit_800ExtraBold,
  });

  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell fontsLoaded={fontsLoaded} />
      </AuthProvider>
    </ThemeProvider>
  );
}

// Lives inside ThemeProvider so it can read the current theme.
function AppShell({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { colors, isDark, ready } = useTheme();
  const auth = useAuth();

  // A plain screen in the theme's background for the split second the fonts
  // and the saved theme take to load.
  if (!fontsLoaded || !ready || !auth.ready) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <>
      {/* The browser tab title on web. Phones ignore it. */}
      <Head>
        <title>AuditionsDoorAI</title>
      </Head>
      {/* Status bar icons: light on dark themes, dark on light themes. */}
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="sign-in" options={{ presentation: "modal" }} />
      </Stack>
    </>
  );
}
