import { StyleSheet } from "react-native";

// Theater App design system.
//
// Every theme fills in the same color "jobs", so components never need to
// know which theme is active. Only colors change between themes; fonts,
// sizes and layout are the same everywhere.
//
//   accent    -> date stubs on event cards
//   primary   -> the one main button per screen
//   audition  -> audition tags (the app's most important event type)
//   error     -> errors only

export type ThemeColors = {
  background: string; // the screen behind everything
  card: string; // cards, inputs, panels
  border: string;
  borderStrong: string; // outlined buttons, neutral tags, chips

  text: string;
  textMuted: string; // venue, distance, captions
  textDisabled: string;

  accent: string; // date stubs
  onAccent: string; // text on top of accent
  perforation: string; // the dashed line between stub and ticket

  primary: string; // main button, focused input border, refresh spinner
  onPrimary: string;

  pin: string; // location pin in the header

  audition: string;
  onAudition: string;

  error: string;
  errorText: string;
  errorSurface: string;
  onError: string;

  tabBar: string;
  tabActive: string;
  tabInactive: string;

  // Loading placeholders
  skeleton: string;
  skeletonStrong: string;
  skeletonStub: string;
};

export type ThemeName = "marquee" | "jumpsuit" | "jazzClub" | "dreamscape";

export type Theme = {
  label: string;
  description: string;
  dark: boolean; // decides light or dark status bar icons
  colors: ThemeColors;
};

export const DEFAULT_THEME: ThemeName = "marquee";

export const THEMES: Record<ThemeName, Theme> = {
  marquee: {
    label: "Marquee",
    description: "Night navy with bulb yellow. The default.",
    dark: true,
    colors: {
      background: "#1A2033",
      card: "#252D45",
      border: "#38415E",
      borderStrong: "#4A5475",
      text: "#FFF7E8",
      textMuted: "#C3C8D8",
      textDisabled: "#8C93AA",
      accent: "#FFC857",
      onAccent: "#1A2033",
      perforation: "#1A2033",
      primary: "#FFC857",
      onPrimary: "#1A2033",
      pin: "#FFC857",
      audition: "#B9A6FF",
      onAudition: "#1A1340",
      error: "#E4572E",
      errorText: "#FF9A7A",
      errorSurface: "#3A2230",
      onError: "#FFFFFF",
      tabBar: "#20273C",
      tabActive: "#FFC857",
      tabInactive: "#8C93AA",
      skeleton: "#2E3752",
      skeletonStrong: "#343E5C",
      skeletonStub: "#3A3524",
    },
  },
  // From the Kill Bill: Vol. 1 palette
  jumpsuit: {
    label: "Jumpsuit",
    description: "Jumpsuit yellow with cream tickets and black outlines.",
    dark: false,
    colors: {
      background: "#FFDE22",
      card: "#FFF6D2",
      border: "#070707",
      borderStrong: "#070707",
      text: "#070707",
      textMuted: "#4A4535",
      textDisabled: "#6B6552",
      accent: "#FFEDA6",
      onAccent: "#070707",
      perforation: "#070707",
      primary: "#070707",
      onPrimary: "#FFDE22",
      pin: "#070707",
      audition: "#FF242A",
      onAudition: "#070707",
      // Red already marks auditions here, so errors use burnt orange.
      error: "#C2410C",
      errorText: "#8A2C0D",
      errorSurface: "#FFF0E0",
      onError: "#FFFFFF",
      tabBar: "#070707",
      tabActive: "#FFDE22",
      tabInactive: "#BDB27A",
      skeleton: "#F0E4B0",
      skeletonStrong: "#E8D898",
      skeletonStub: "#F7E07A",
    },
  },
  // From the Whiplash palette
  jazzClub: {
    label: "Jazz Club",
    description: "Deep teal with brass. Moody, but not black.",
    dark: true,
    colors: {
      background: "#10302F",
      card: "#174241",
      border: "#23595A",
      borderStrong: "#2F6D6D",
      text: "#F1EBD8",
      textMuted: "#B7CFC9",
      textDisabled: "#93AFA9",
      accent: "#E0B64C",
      onAccent: "#10302F",
      perforation: "#10302F",
      primary: "#E0B64C",
      onPrimary: "#10302F",
      pin: "#E0B64C",
      audition: "#6FD3C0",
      onAudition: "#0E2E2B",
      error: "#FF7A66",
      errorText: "#FFB3A6",
      errorSurface: "#3A2026",
      onError: "#10302F",
      tabBar: "#133837",
      tabActive: "#E0B64C",
      tabInactive: "#93AFA9",
      skeleton: "#1E4E4D",
      skeletonStrong: "#245857",
      skeletonStub: "#4A4426",
    },
  },
  // From the Inception palette
  dreamscape: {
    label: "Dreamscape",
    description: "Light and muted: slate, sand and pale blue.",
    dark: false,
    colors: {
      background: "#DCE3E8",
      card: "#F4F6F7",
      border: "#C2CFD8",
      borderStrong: "#8CA1A4",
      text: "#2E2D33",
      textMuted: "#5E5D63",
      textDisabled: "#64696E",
      accent: "#D4B893",
      onAccent: "#2E2D33",
      perforation: "#DCE3E8",
      primary: "#D4B893",
      onPrimary: "#2E2D33",
      pin: "#4F6A6E",
      audition: "#4F6A6E",
      onAudition: "#FFFFFF",
      error: "#B4412F",
      errorText: "#8E2E20",
      errorSurface: "#F6E1DC",
      onError: "#FFFFFF",
      tabBar: "#F4F6F7",
      tabActive: "#4F6A6E",
      tabInactive: "#64696E",
      skeleton: "#D3DBE0",
      skeletonStrong: "#C7D1D8",
      skeletonStub: "#E6D7C0",
    },
  },
};

// Outfit, loaded in app/_layout.tsx. The same in every theme. With custom
// fonts, pick the weight by family name instead of fontWeight, so it looks
// the same on iOS and Android.
export const fonts = {
  regular: "Outfit_400Regular",
  medium: "Outfit_500Medium",
  semibold: "Outfit_600SemiBold",
  bold: "Outfit_700Bold",
  extrabold: "Outfit_800ExtraBold",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { md: 12, card: 14, panel: 16, pill: 999 };

export function makeTextStyles(c: ThemeColors) {
  return StyleSheet.create({
    title: { fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: -0.5, color: c.text },
    heading: { fontFamily: fonts.bold, fontSize: 17, color: c.text },
    body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: c.text },
    secondary: { fontFamily: fonts.regular, fontSize: 14, color: c.textMuted },
    caption: { fontFamily: fonts.regular, fontSize: 13, color: c.textMuted },
  });
}
