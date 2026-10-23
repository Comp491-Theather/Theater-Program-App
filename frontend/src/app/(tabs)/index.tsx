import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Chip } from "../../components/chip";
import { EmptyState } from "../../components/empty-state";
import { ErrorState } from "../../components/error-state";
import { EventCard } from "../../components/event-card";
import { SkeletonCard } from "../../components/skeleton-card";
import { TextField } from "../../components/text-field";
import { fonts, space, ThemeColors } from "../../theme";
import { useTheme, useThemedStyles } from "../../theme-context";
import { TheaterEvent } from "../../types";

// In the browser the backend is on localhost. On a phone, use the laptop
// address Expo is already connected to.
const host = Platform.OS === "web" ? "localhost" : Constants.expoConfig?.hostUri?.split(":")[0];
const API_URL = `http://${host}:8000`;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const GENRES = [
  { label: "All", value: null },
  { label: "Comedy", value: "comedy" },
  { label: "Drama", value: "drama" },
  { label: "Musical", value: "musical" },
];

export default function NearbyEventsScreen() {
  const { colors, text } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [events, setEvents] = useState<TheaterEvent[]>([]);
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [locating, setLocating] = useState(true);
  const [place, setPlace] = useState<string | null>(null);

  // quiet = true for pull-to-refresh, so the list stays on screen.
  const loadEvents = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setFailed(false);

    let url = `${API_URL}/events`;

    // Location is optional. If it's off or fails, we still show events.
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const pos = await Location.getCurrentPositionAsync();
        const { latitude, longitude } = pos.coords;
        url += `?lat=${latitude}&lon=${longitude}`;

        // Turn coordinates into a city name for the header. Doesn't block the list.
        Location.reverseGeocodeAsync({ latitude, longitude })
          .then(([p]) => {
            if (p?.city) setPlace(p.region ? `${p.city}, ${p.region}` : p.city);
          })
          .catch(() => {});
      }
    } catch {
      // Keep going without location.
    } finally {
      setLocating(false);
    }

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      setEvents(await res.json());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadEvents(true);
    setRefreshing(false);
  };

  // Search (title or venue) and genre filter
  const q = query.toLowerCase();
  const shown = events.filter(
    (event) =>
      (event.title.toLowerCase().includes(q) || (event.venue_name ?? "").toLowerCase().includes(q)) &&
      (genre === null || event.genre === genre)
  );

  // Split into "This week" and "Later"
  const now = Date.now();
  const soon = shown.filter((e) => new Date(e.starts_at).getTime() - now < WEEK_MS);
  const later = shown.filter((e) => new Date(e.starts_at).getTime() - now >= WEEK_MS);

  const filtersOn = query !== "" || genre !== null;
  const locationLabel = locating ? "Finding your location…" : place ? `Near ${place}` : "Showing all events";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.card}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={16} color={colors.pin} />
            <Text style={styles.location}>{locationLabel}</Text>
          </View>
          <Text style={text.title}>Nearby events</Text>
        </View>

        <TextField
          label="Search events"
          hideLabel
          icon="search"
          placeholder="Search shows, venues, auditions"
          value={query}
          onChangeText={setQuery}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipRow}
          contentContainerStyle={styles.chips}
        >
          {GENRES.map((g) => (
            <Chip key={g.label} label={g.label} selected={genre === g.value} onPress={() => setGenre(g.value)} />
          ))}
        </ScrollView>

        {loading ? (
          <View style={styles.list}>
            {[1, 0.8, 0.6, 0.4].map((fade) => (
              <SkeletonCard key={fade} fade={fade} />
            ))}
          </View>
        ) : failed ? (
          <ErrorState
            title="Can't load events"
            message="The server didn't respond. Check your connection, then try again."
            onRetry={() => loadEvents()}
          />
        ) : shown.length === 0 ? (
          <EmptyState
            title="Lights out"
            message={filtersOn ? "No events match. Try a different search or filter." : "No upcoming events yet."}
            actionLabel={filtersOn ? "Show all events" : undefined}
            onAction={() => {
              setQuery("");
              setGenre(null);
            }}
          />
        ) : (
          <>
            {soon.length > 0 ? (
              <View style={styles.list}>
                <Text style={styles.section}>This week</Text>
                {soon.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </View>
            ) : null}
            {later.length > 0 ? (
              <View style={styles.list}>
                <Text style={styles.section}>Later</Text>
                {later.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    page: { padding: space.xl, paddingTop: space.lg, gap: space.lg, width: "100%", maxWidth: 600, alignSelf: "center" },
    header: { gap: 2 },
    locationRow: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 28 },
    location: { fontFamily: fonts.medium, fontSize: 14, color: c.textMuted },
    chipRow: { marginHorizontal: -space.xl },
    chips: { gap: space.sm, paddingHorizontal: space.xl },
    list: { gap: space.md },
    section: { fontFamily: fonts.semibold, fontSize: 15, color: c.textMuted, marginTop: space.xs },
  });
