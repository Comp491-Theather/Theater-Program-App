import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError, describeError, getEvent } from "../../api";
import { Button } from "../../components/button";
import { ErrorState } from "../../components/error-state";
import { SkeletonCard } from "../../components/skeleton-card";
import { fonts, radius, space, ThemeColors } from "../../theme";
import { useTheme, useThemedStyles } from "../../theme-context";
import { TheaterEvent } from "../../types";

const KM_PER_MILE = 1.609;

// The event detail screen. Opens when you tap an event card.
// The address is /event/<id>. The list can also pass the distance it already
// knows, since this endpoint doesn't calculate it.
export default function EventDetailScreen() {
  const { id, distance_km } = useLocalSearchParams<{ id: string; distance_km?: string }>();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [event, setEvent] = useState<TheaterEvent | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setError(null);
    setEvent(null);
    try {
      setEvent(await getEvent(Number(id)));
    } catch (err) {
      setError(err);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Go back to the list, or to Events if this screen was opened directly.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={goBack}
          hitSlop={8}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        {error ? (
          error instanceof ApiError && error.kind === "not_found" ? (
            <ErrorState {...describeError(error)} onRetry={goBack} retryLabel="Back to events" />
          ) : (
            <ErrorState {...describeError(error)} onRetry={load} />
          )
        ) : !event ? (
          <SkeletonCard />
        ) : (
          <EventDetails event={event} distanceKm={distance_km ? Number(distance_km) : event.distance_km} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function EventDetails({ event, distanceKm }: { event: TheaterEvent; distanceKm: number | null }) {
  const { colors, text } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const start = new Date(event.starts_at);
  const month = start.toLocaleDateString(undefined, { month: "long" });
  const weekday = start.toLocaleDateString(undefined, { weekday: "long" });
  const time = start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const isAudition = event.event_type === "audition";

  const openDirections = () => {
    // Google Maps links open the maps app on phones and a map in the browser.
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lon}`);
  };

  return (
    <View style={styles.content}>
      {event.image_url ? (
        <Image
          source={{ uri: event.image_url }}
          style={styles.photo}
          contentFit="cover"
          transition={200}
          accessibilityLabel={`Photo for ${event.title}`}
        />
      ) : null}

      {/* The ticket: date stub on the left, time on the right */}
      <View style={styles.ticket}>
        <View style={styles.stub}>
          <Text style={styles.stubMonth}>{month}</Text>
          <Text style={styles.stubDay}>{start.getDate()}</Text>
        </View>
        <View style={styles.perforation} pointerEvents="none">
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={styles.hole} />
          ))}
        </View>
        <View style={styles.ticketBody}>
          <Text style={styles.weekday}>{weekday}</Text>
          <Text style={styles.time}>{time}</Text>
          <Text style={styles.countdown}>{countdown(start)}</Text>
        </View>
      </View>

      <View style={styles.tags}>
        <View style={[styles.tag, isAudition ? styles.auditionTag : styles.neutralTag]}>
          <Text style={[styles.tagLabel, isAudition ? styles.auditionLabel : styles.neutralLabel]}>
            {capitalize(event.event_type)}
          </Text>
        </View>
        {event.genre ? (
          <View style={[styles.tag, styles.neutralTag]}>
            <Text style={[styles.tagLabel, styles.neutralLabel]}>{capitalize(event.genre)}</Text>
          </View>
        ) : null}
        <View style={[styles.tag, styles.neutralTag]}>
          <Text style={[styles.tagLabel, styles.neutralLabel]}>{event.is_paid ? "Paid" : "Free"}</Text>
        </View>
      </View>

      <Text style={text.title} accessibilityRole="header">
        {event.title}
      </Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Where</Text>
        <View style={styles.panel}>
          <View style={styles.whereRow}>
            <Ionicons name="location-outline" size={20} color={colors.pin} />
            <View style={styles.whereText}>
              <Text style={styles.venue}>{event.venue_name ?? "Venue to be announced"}</Text>
              {distanceKm != null ? (
                <Text style={text.secondary}>{(distanceKm / KM_PER_MILE).toFixed(1)} mi away</Text>
              ) : null}
            </View>
          </View>
          <Button title="Get directions" variant="secondary" onPress={openDirections} />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <Text style={event.description ? text.body : styles.noDetails}>
          {event.description ?? "No details yet. Check back closer to the date."}
        </Text>
      </View>
    </View>
  );
}

function capitalize(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// "Today", "Tomorrow", "In 5 days", "In 3 weeks"
function countdown(start: Date) {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(start) - startOfDay(new Date())) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 14) return `In ${days} days`;
  return `In ${Math.round(days / 7)} weeks`;
}

const STUB_WIDTH = 104;

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    pressed: { opacity: 0.8 },

    topBar: { paddingHorizontal: space.lg, paddingTop: space.sm },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
    },

    page: { padding: space.xl, paddingTop: space.lg, width: "100%", maxWidth: 600, alignSelf: "center" },
    content: { gap: space.lg },
    photo: { width: "100%", aspectRatio: 16 / 9, borderRadius: radius.card, backgroundColor: c.skeleton },

    ticket: {
      flexDirection: "row",
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.card,
      overflow: "hidden",
    },
    stub: {
      width: STUB_WIDTH,
      paddingVertical: space.lg,
      backgroundColor: c.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    stubMonth: { fontFamily: fonts.bold, fontSize: 15, color: c.onAccent },
    stubDay: { fontFamily: fonts.extrabold, fontSize: 44, lineHeight: 48, color: c.onAccent },
    perforation: {
      position: "absolute",
      left: STUB_WIDTH - 2,
      top: 14,
      bottom: 14,
      width: 2,
      justifyContent: "space-between",
    },
    hole: { width: 2, height: 6, borderRadius: 1, backgroundColor: c.perforation },
    ticketBody: { flex: 1, padding: space.lg, justifyContent: "center", gap: 2 },
    weekday: { fontFamily: fonts.medium, fontSize: 15, color: c.textMuted },
    time: { fontFamily: fonts.extrabold, fontSize: 26, color: c.text },
    countdown: { fontFamily: fonts.medium, fontSize: 14, color: c.textMuted },

    tags: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    tag: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
    auditionTag: { backgroundColor: c.audition },
    neutralTag: { borderWidth: 1, borderColor: c.borderStrong, paddingVertical: 3 },
    tagLabel: { fontSize: 13 },
    auditionLabel: { fontFamily: fonts.bold, color: c.onAudition },
    neutralLabel: { fontFamily: fonts.semibold, color: c.textMuted },

    section: { gap: space.sm },
    sectionTitle: { fontFamily: fonts.semibold, fontSize: 15, color: c.textMuted },
    panel: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.card,
      padding: space.lg,
      gap: space.md,
    },
    whereRow: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
    whereText: { flex: 1, gap: 2 },
    venue: { fontFamily: fonts.bold, fontSize: 17, color: c.text },
    noDetails: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: c.textMuted },
  });
