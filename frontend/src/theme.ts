import { StyleSheet } from "react-native";

// Theater App design system: "Marquee, dark".
// Every screen and component pulls its colors, fonts and sizes from here,
// so changing a value here changes it everywhere in the app.

export const colors = {
  background: "#1A2033", // night navy, the screen behind everything
  card: "#252D45", // cards, inputs, panels
  border: "#38415E",
  borderStrong: "#4A5475", // outlined buttons, neutral tags

  text: "#FFF7E8", // cream
  textMuted: "#C3C8D8", // venue, distance, captions
  textDisabled: "#8C93AA",

  // Bulb yellow has two jobs only: date stubs and the main action.
  bulb: "#FFC857",
  onBulb: "#1A2033", // text on top of yellow

  // Lavender marks auditions, the app's most important event type.
  audition: "#B9A6FF",
  onAudition: "#1A1340",

  // Cherry is for errors only.
  error: "#E4572E",
  errorText: "#FF9A7A",
  errorSurface: "#3A2230",
};

// Outfit, loaded in app/_layout.tsx. With custom fonts, pick the weight by
// family name instead of fontWeight, so it looks the same on iOS and Android.
export const fonts = {
  regular: "Outfit_400Regular",
  medium: "Outfit_500Medium",
  semibold: "Outfit_600SemiBold",
  bold: "Outfit_700Bold",
  extrabold: "Outfit_800ExtraBold",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { md: 12, card: 14, panel: 16, pill: 999 };

export const text = StyleSheet.create({
  title: { fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: -0.5, color: colors.text },
  heading: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.text },
  secondary: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted },
  caption: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
});
