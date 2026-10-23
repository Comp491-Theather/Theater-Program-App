import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmptyState } from "../../components/empty-state";
import { fonts, radius, space, ThemeColors, ThemeName, THEMES } from "../../theme";
import { useTheme, useThemedStyles } from "../../theme-context";

const THEME_NAMES = Object.keys(THEMES) as ThemeName[];

export default function ProfileScreen() {
  const { text } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={text.title}>Profile</Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Theme</Text>
          <ThemeDropdown />
        </View>

        <EmptyState title="More coming soon" message="Your saved events and audition resume will live here." />
      </ScrollView>
    </SafeAreaView>
  );
}

// A dropdown: shows the current theme, and opens a list of all themes
// when tapped. Picking one switches the app and closes the list.
function ThemeDropdown() {
  const { name: current, setTheme, colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const theme = THEMES[current];

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Theme: ${theme.label}`}
        accessibilityHint={open ? "Closes the list of themes" : "Opens the list of themes"}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.field, open && styles.fieldOpen, pressed && styles.pressed]}
      >
        <ThemePreview name={current} />
        <Text style={styles.fieldLabel}>{theme.label}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.textMuted} />
      </Pressable>

      {open ? (
        <View style={styles.menu}>
          {THEME_NAMES.map((name, i) => {
            const option = THEMES[name];
            const selected = name === current;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${option.label}. ${option.description}`}
                onPress={() => {
                  setTheme(name);
                  setOpen(false);
                }}
                style={({ pressed }) => [
                  styles.option,
                  i > 0 && styles.optionDivider,
                  selected && styles.optionSelected,
                  pressed && styles.pressed,
                ]}
              >
                <ThemePreview name={name} />
                <View style={styles.optionText}>
                  <Text style={styles.optionLabel}>{option.label}</Text>
                  <Text style={styles.optionDescription}>{option.description}</Text>
                </View>
                {selected ? <Ionicons name="checkmark" size={20} color={colors.text} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

// A tiny ticket drawn in a theme's own colors.
function ThemePreview({ name }: { name: ThemeName }) {
  const styles = useThemedStyles(makeStyles);
  const p = THEMES[name].colors;

  return (
    <View style={[styles.preview, { backgroundColor: p.background, borderColor: p.border }]}>
      <View style={[styles.previewStub, { backgroundColor: p.accent }]} />
      <View style={styles.previewBody}>
        <View style={[styles.previewTag, { backgroundColor: p.audition }]} />
        <View style={[styles.previewLine, { backgroundColor: p.text }]} />
        <View style={[styles.previewLine, styles.previewLineShort, { backgroundColor: p.textMuted }]} />
      </View>
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    page: { padding: space.xl, paddingTop: space.lg, gap: space.xl, width: "100%", maxWidth: 600, alignSelf: "center" },

    section: { gap: space.md },
    sectionTitle: { fontFamily: fonts.semibold, fontSize: 15, color: c.textMuted },
    pressed: { opacity: 0.85 },

    // The closed dropdown box
    field: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      minHeight: 60,
      paddingHorizontal: space.md,
      backgroundColor: c.card,
      borderWidth: 1.5,
      borderColor: c.border,
      borderRadius: radius.card,
    },
    fieldOpen: { borderColor: c.text },
    fieldLabel: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: c.text },

    // The open list
    menu: {
      marginTop: space.sm,
      backgroundColor: c.card,
      borderWidth: 1.5,
      borderColor: c.border,
      borderRadius: radius.card,
      overflow: "hidden",
    },
    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      paddingHorizontal: space.md,
      paddingVertical: space.md,
    },
    optionDivider: { borderTopWidth: 1, borderTopColor: c.border },
    optionSelected: { backgroundColor: c.background },
    optionText: { flex: 1, gap: 2 },
    optionLabel: { fontFamily: fonts.bold, fontSize: 16, color: c.text },
    optionDescription: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: c.textMuted },

    preview: {
      width: 56,
      height: 38,
      flexDirection: "row",
      borderRadius: 8,
      borderWidth: 1,
      overflow: "hidden",
    },
    previewStub: { width: 14 },
    previewBody: { flex: 1, padding: 5, gap: 3, justifyContent: "center" },
    previewTag: { width: 16, height: 5, borderRadius: 3 },
    previewLine: { height: 4, borderRadius: 2, width: "100%" },
    previewLineShort: { width: "60%" },
  });
