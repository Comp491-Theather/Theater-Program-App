import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { describeError, getEvents } from "../../api";
import { Chip } from "../../components/chip";
import { EmptyState } from "../../components/empty-state";
import { ErrorState } from "../../components/error-state";
import { EventCard } from "../../components/event-card";
import { SkeletonCard } from "../../components/skeleton-card";
import { TextField } from "../../components/text-field";
import { fonts, space, ThemeColors } from "../../theme";
import { useTheme, useThemedStyles } from "../../theme-context";
import { rankEvents, suggestCategories, Suggestion } from "../../search";
import { EventQuery, Genre, TheaterEvent } from "../../types";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const GENRES: { label: string; value: Genre | null }[] = [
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
  const [genre, setGenre] = useState<Genre | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [locating, setLocating] = useState(true);
  const [place, setPlace] = useState<string | null>(null);

  // quiet = true for pull-to-refresh, so the list stays on screen.
  const loadEvents = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError(null);

    const params: EventQuery = {};

    // Location is optional. If it's off or fails, we still show events.
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const pos = await Location.getCurrentPositionAsync();
        const { latitude, longitude } = pos.coords;
        params.lat = latitude;
        params.lon = longitude;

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
      setEvents(await getEvents(params));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  // Open the event detail screen, passing along the distance we already know.
  const openEvent = (event: TheaterEvent) =>
    router.push({
      pathname: "/event/[id]",
      params: {
        id: String(event.id),
        ...(event.distance_km != null ? { distance_km: String(event.distance_km) } : {}),
      },
    });

  const onRefresh = async () => {
    setRefreshing(true);
    await loadEvents(true);
    setRefreshing(false);
  };

  // Genre filter, then search. With a search, the best matches come first.
  const searching = query.trim() !== "";
  const inGenre = events.filter((event) => genre === null || event.genre === genre);
  const shown = rankEvents(inGenre, query);

  // When nothing matches, suggest categories that do have events.
  const suggestions = shown.length === 0 && events.length > 0 ? suggestCategories(events, query, genre) : [];
  const applySuggestion = (s: Suggestion) => {
    if (s.kind === "genre") {
      setGenre(s.genre);
      if (s.genre !== null) setQuery("");
    } else {
      setQuery(s.query);
      setGenre(null);
    }
  };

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
        ) : error ? (
          <ErrorState {...describeError(error)} onRetry={() => loadEvents()} />
        ) : shown.length === 0 ? (
          <View style={styles.list}>
            <EmptyState
              title={filtersOn ? "No matches" : "Lights out"}
              message={
                filtersOn
                  ? searching
                    ? `Nothing matches "${query.trim()}". Check the spelling or try a category below.`
                    : "No events in this genre right now. Try another category below."
                  : "No upcoming events yet."
              }
              actionLabel={filtersOn ? "Show all events" : undefined}
              onAction={() => {
                setQuery("");
                setGenre(null);
              }}
            />
            {suggestions.length > 0 ? (
              <View style={styles.suggest}>
                <Text style={styles.section}>Try instead</Text>
                <View style={styles.suggestRow}>
                  {suggestions.map((s) => (
                    <Chip key={s.label} label={s.label} onPress={() => applySuggestion(s)} />
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        ) : searching ? (
          <View style={styles.list}>
            <Text style={styles.section} accessibilityLiveRegion="polite">
              {shown.length === 1 ? "1 result" : `${shown.length} results`}, best match first
            </Text>
            {shown.map((event) => (
              <EventCard key={event.id} event={event} onPress={() => openEvent(event)} />
            ))}
          </View>
        ) : (
          <>
            {soon.length > 0 ? (
              <View style={styles.list}>
                <Text style={styles.section}>This week</Text>
                {soon.map((event) => (
                  <EventCard key={event.id} event={event} onPress={() => openEvent(event)} />
                ))}
              </View>
            ) : null}
            {later.length > 0 ? (
              <View style={styles.list}>
                <Text style={styles.section}>Later</Text>
                {later.map((event) => (
                  <EventCard key={event.id} event={event} onPress={() => openEvent(event)} />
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
    suggest: { gap: space.sm },
    suggestRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  });
