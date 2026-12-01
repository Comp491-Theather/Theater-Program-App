import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, radius, ThemeColors } from "../theme";
import { useTheme, useThemedStyles } from "../theme-context";
import { TheaterEvent } from "../types";

const KM_PER_MILE = 1.609;
const STUB_WIDTH = 76;
const NOTCH = 16;

type EventCardProps = {
  event: TheaterEvent;
  onPress?: () => void;
};

export function EventCard({ event, onPress }: EventCardProps) {
  const { text } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const start = new Date(event.starts_at);
  const month = start.toLocaleDateString(undefined, { month: "short" });
  const weekday = start.toLocaleDateString(undefined, { weekday: "short" });
  const time = start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

  const isAudition = event.event_type === "audition";
  const where = [event.genre && capitalize(event.genre), event.venue_name ?? "Venue to be announced"]
    .filter(Boolean)
    .join(". ");
  const extra = [
    event.distance_km != null && `${(event.distance_km / KM_PER_MILE).toFixed(1)} mi away`,
    event.is_paid ? "Paid" : "Free",
  ]
    .filter(Boolean)
    .join(". ");

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {/* The date stub: the first thing people scan for. */}
      <View style={styles.stub}>
        <Text style={styles.stubMonth}>{month}</Text>
        <Text style={styles.stubDay}>{start.getDate()}</Text>
        <Text style={styles.stubWeekday}>{weekday}</Text>
      </View>

      {/* Ticket details: a perforated line and two half-circle notches. */}
      <View style={styles.perforation} pointerEvents="none">
        {Array.from({ length: 7 }, (_, i) => (
          <View key={i} style={styles.hole} />
        ))}
      </View>
      <View style={[styles.notch, styles.notchTop]} pointerEvents="none" />
      <View style={[styles.notch, styles.notchBottom]} pointerEvents="none" />

      <View style={styles.body}>
        <View style={[styles.tag, isAudition ? styles.auditionTag : styles.neutralTag]}>
          <Text style={[styles.tagLabel, isAudition ? styles.auditionLabel : styles.neutralLabel]}>
            {capitalize(event.event_type)}
          </Text>
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>
        <Text style={text.secondary}>
          {where}, {time}
        </Text>
        <Text style={text.secondary}>{extra}</Text>
      </View>

      {event.image_url ? (
        <Image source={{ uri: event.image_url }} style={styles.thumb} contentFit="cover" transition={150} />
      ) : null}
    </Pressable>
  );
}

function capitalize(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.card,
      overflow: "hidden",
    },
    pressed: { opacity: 0.9 },

    stub: {
      width: STUB_WIDTH,
      backgroundColor: c.accent,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 12,
    },
    stubMonth: { fontFamily: fonts.bold, fontSize: 13, color: c.onAccent },
    stubDay: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 36, color: c.onAccent },
    stubWeekday: { fontFamily: fonts.medium, fontSize: 12, color: c.onAccent },

    perforation: {
      position: "absolute",
      left: STUB_WIDTH - 2,
      top: 14,
      bottom: 14,
      width: 2,
      justifyContent: "space-between",
    },
    hole: { width: 2, height: 5, borderRadius: 1, backgroundColor: c.perforation },
    notch: {
      position: "absolute",
      left: STUB_WIDTH - 1 - NOTCH / 2,
      width: NOTCH,
      height: NOTCH,
      borderRadius: NOTCH / 2,
      backgroundColor: c.background,
      borderWidth: 1,
      borderColor: c.border,
    },
    notchTop: { top: -NOTCH / 2 - 1 },
    notchBottom: { bottom: -NOTCH / 2 - 1 },

    body: { flex: 1, paddingVertical: 13, paddingHorizontal: 14, gap: 4 },
    title: { fontFamily: fonts.bold, fontSize: 17, color: c.text },
    thumb: {
      width: 64,
      height: 64,
      alignSelf: "center",
      marginRight: 14,
      borderRadius: 10,
      backgroundColor: c.skeleton,
    },

    tag: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
    auditionTag: { backgroundColor: c.audition },
    neutralTag: { borderWidth: 1, borderColor: c.borderStrong, paddingVertical: 2 },
    tagLabel: { fontSize: 12 },
    auditionLabel: { fontFamily: fonts.bold, color: c.onAudition },
    neutralLabel: { fontFamily: fonts.semibold, color: c.textMuted },
  });
