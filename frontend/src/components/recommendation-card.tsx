import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

import { fonts, radius, space, ThemeColors } from "../theme";
import { useTheme, useThemedStyles } from "../theme-context";
import { Recommendation } from "../types";
import { EventCard } from "./event-card";

const LEVEL_LABEL = { strong: "Great match", partial: "Good match", general: "Worth a look" } as const;

type RecommendationCardProps = {
  pick: Recommendation;
  aiWritten: boolean;
  onPress: () => void;
};

// An event card with the "why it fits you" panel underneath.
export function RecommendationCard({ pick, aiWritten, onPress }: RecommendationCardProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { role } = pick;

  const roleLine = role
    ? [
        role.role,
        role.role_type !== role.role && role.role_type, // skip "Ensemble. Ensemble."
        role.application_deadline && `Apply by ${formatDeadline(role.application_deadline)}`,
      ]
        .filter(Boolean)
        .join(". ")
    : null;

  return (
    <View style={styles.wrap}>
      <EventCard event={pick.event} onPress={onPress} />

      <View style={styles.panel}>
        <View style={styles.topRow}>
          <View style={[styles.level, pick.match_level === "strong" && styles.levelStrong]}>
            <Text style={[styles.levelText, pick.match_level === "strong" && styles.levelTextStrong]}>
              {LEVEL_LABEL[pick.match_level]}
            </Text>
          </View>
          {roleLine ? (
            <Text style={styles.role} numberOfLines={1}>
              {roleLine}
            </Text>
          ) : null}
        </View>

        <View style={styles.reasonRow}>
          <Ionicons
            name={aiWritten ? "sparkles" : "checkmark-circle-outline"}
            size={16}
            color={colors.pin}
            style={styles.reasonIcon}
          />
          <Text style={styles.reason}>{pick.reason}</Text>
        </View>

        {pick.matched_skills.length > 0 ? (
          <View style={styles.skills} accessibilityLabel={`Skills you have: ${pick.matched_skills.join(", ")}`}>
            {pick.matched_skills.map((s) => (
              <View key={s} style={styles.skill}>
                <Ionicons name="checkmark" size={12} color={colors.text} />
                <Text style={styles.skillText}>{capitalize(s)}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function capitalize(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// "2026-12-26" -> "Dec 26". Read as a calendar date, not a moment in UTC.
function formatDeadline(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    wrap: { gap: 0 },
    panel: {
      marginTop: -6,
      paddingTop: space.md + 6,
      paddingBottom: space.md,
      paddingHorizontal: space.lg,
      gap: space.sm,
      backgroundColor: c.card,
      borderWidth: 1,
      borderTopWidth: 0,
      borderColor: c.border,
      borderBottomLeftRadius: radius.card,
      borderBottomRightRadius: radius.card,
      marginHorizontal: space.sm,
    },
    topRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
    level: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    levelStrong: { backgroundColor: c.accent, borderColor: c.accent },
    levelText: { fontFamily: fonts.semibold, fontSize: 12, color: c.textMuted },
    levelTextStrong: { color: c.onAccent },
    role: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: c.textMuted },
    reasonRow: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
    reasonIcon: { marginTop: 2 },
    reason: { flex: 1, fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, color: c.text },
    skills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    skill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.pill,
      backgroundColor: c.background,
    },
    skillText: { fontFamily: fonts.medium, fontSize: 12, color: c.text },
  });
