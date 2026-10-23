import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { DEFAULT_THEME, makeTextStyles, ThemeColors, ThemeName, THEMES } from "./theme";

// Where the user's pick is saved on the phone, so it's still set after
// they close the app.
const STORAGE_KEY = "theater-app/theme";

type ThemeContextValue = {
  name: ThemeName;
  setTheme: (name: ThemeName) => void;
  colors: ThemeColors;
  text: ReturnType<typeof makeTextStyles>;
  isDark: boolean;
  ready: boolean; // false until the saved theme has been read
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isThemeName(value: string): value is ThemeName {
  return value in THEMES;
}

// Wrap the whole app in this (see app/_layout.tsx).
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [name, setName] = useState<ThemeName>(DEFAULT_THEME);
  const [ready, setReady] = useState(false);

  // Load the saved theme once when the app opens.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved && isThemeName(saved)) setName(saved);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const setTheme = useCallback((next: ThemeName) => {
    setName(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const theme = THEMES[name];
    return {
      name,
      setTheme,
      colors: theme.colors,
      text: makeTextStyles(theme.colors),
      isDark: theme.dark,
      ready,
    };
  }, [name, setTheme, ready]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// Use in any component: const { colors, text } = useTheme();
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside <ThemeProvider>");
  return value;
}

// Builds a component's styles from the current theme's colors, and rebuilds
// them only when the theme changes. Define makeStyles outside the component:
//
//   const makeStyles = (c: ThemeColors) => StyleSheet.create({ box: { backgroundColor: c.card } });
//   const styles = useThemedStyles(makeStyles);
export function useThemedStyles<T>(makeStyles: (c: ThemeColors) => T): T {
  const { colors } = useTheme();
  return useMemo(() => makeStyles(colors), [makeStyles, colors]);
}
