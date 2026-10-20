import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius, text } from "../theme";
import { TheaterEvent } from "../types";

const KM_PER_MILE = 1.609;

type EventCardProps = {
  event: TheaterEvent;
  onPress?: () => void;
};

export function EventCard({ event, onPress }: EventCardProps) {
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
    </Pressable>
  );
}

function capitalize(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  pressed: { opacity: 0.9 },

  stub: {
    width: 76,
    backgroundColor: colors.bulb,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  stubMonth: { fontFamily: fonts.bold, fontSize: 13, color: colors.onBulb },
  stubDay: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 36, color: colors.onBulb },
  stubWeekday: { fontFamily: fonts.medium, fontSize: 12, color: colors.onBulb },

  body: { flex: 1, padding: 14, gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },

  tag: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  auditionTag: { backgroundColor: colors.audition },
  neutralTag: { borderWidth: 1, borderColor: colors.borderStrong, paddingVertical: 2 },
  tagLabel: { fontSize: 12 },
  auditionLabel: { fontFamily: fonts.bold, color: colors.onAudition },
  neutralLabel: { fontFamily: fonts.semibold, color: colors.textMuted },
});
