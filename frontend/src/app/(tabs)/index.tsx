import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { describeError, getEvents } from "../../api";
import { Button } from "../../components/button";
import { Chip } from "../../components/chip";
import { EmptyState } from "../../components/empty-state";
import { ErrorState } from "../../components/error-state";
import { EventCard } from "../../components/event-card";
import { FilterSheet } from "../../components/filter-sheet";
import { LocationSheet } from "../../components/location-sheet";
import { SkeletonCard } from "../../components/skeleton-card";
import { TextField } from "../../components/text-field";
import { applyFilters, countFilters, Filters, NO_FILTERS } from "../../filters";
import { AppLocation, cityName, getGpsLocation, loadSavedLocation, saveLocation } from "../../saved-location";
import { fonts, radius, space, ThemeColors } from "../../theme";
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
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Location (AUD-30): GPS, a city the person picked, or none.
  const [location, setLocation] = useState<AppLocation | null>(null);
  const [locating, setLocating] = useState(true);
  const [locationOpen, setLocationOpen] = useState(false);
  const [askForCity, setAskForCity] = useState(false); // GPS was denied or failed
  const locationRef = useRef<AppLocation | null>(null);

  const fetchEvents = useCallback(async (loc: AppLocation | null, quiet = false) => {
    if (!quiet) setLoading(true);
    setError(null);
    const params: EventQuery = loc ? { lat: loc.lat, lon: loc.lon } : {};
    try {
      setEvents(await getEvents(params));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const applyLocation = useCallback(
    async (loc: AppLocation | null, quiet = false) => {
      locationRef.current = loc;
      setLocation(loc);
      // Fill in the city name for GPS. Doesn't hold up the list.
      if (loc?.source === "gps" && !loc.label) {
        cityName(loc.lat, loc.lon).then((label) => {
          if (label && locationRef.current === loc) {
            const named = { ...loc, label };
            locationRef.current = named;
            setLocation(named);
          }
        });
      }
      await fetchEvents(loc, quiet);
    },
    [fetchEvents],
  );

  // First load: a city picked earlier wins; otherwise ask for GPS.
  const start = useCallback(
    async (quiet = false) => {
      const saved = await loadSavedLocation();
      if (saved) {
        setAskForCity(false);
        setLocating(false);
        await applyLocation(saved, quiet);
        return;
      }
      const gps = await getGpsLocation(true);
      setLocating(false);
      setAskForCity(!gps.ok);
      await applyLocation(gps.ok ? gps.location : null, quiet);
    },
    [applyLocation],
  );

  useEffect(() => {
    start();
  }, [start]);

  const chooseLocation = (loc: AppLocation | null) => {
    setLocationOpen(false);
    setAskForCity(false);
    saveLocation(loc?.source === "manual" ? loc : null);
    if (!loc) setFilters((f) => ({ ...f, miles: null })); // distance needs a location
    applyLocation(loc);
  };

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
    // A picked city stays put; GPS is checked again.
    if (location?.source === "manual") await fetchEvents(location, true);
    else await start(true);
    setRefreshing(false);
  };

  // Genre filter, then search. With a search, the best matches come first.
  const searching = query.trim() !== "";
  const inGenre = events.filter((event) => genre === null || event.genre === genre);
  const shown = rankEvents(applyFilters(inGenre, filters), query);
  const filterCount = countFilters(filters);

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

  const filtersOn = query !== "" || genre !== null || filterCount > 0;
  const clearAll = () => {
    setQuery("");
    setGenre(null);
    setFilters(NO_FILTERS);
  };
  const locationLabel = locating
    ? "Finding your location…"
    : location
      ? `Near ${location.label ?? "you"}`
      : "All locations";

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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${locationLabel}. Change location`}
            onPress={() => setLocationOpen(true)}
            disabled={locating}
            hitSlop={6}
            style={({ pressed }) => [styles.locationRow, pressed && styles.pressed]}
          >
            <Ionicons name={location?.source === "manual" ? "location" : "location-outline"} size={16} color={colors.pin} />
            <Text style={styles.location}>{locationLabel}</Text>
            {locating ? null : <Ionicons name="chevron-down" size={14} color={colors.textMuted} />}
          </Pressable>
          <Text style={text.title}>Nearby events</Text>
        </View>

        {askForCity && !locating ? (
          <View style={styles.prompt}>
            <View style={styles.promptText}>
              <Text style={styles.promptTitle}>See what's near you</Text>
              <Text style={styles.promptBody}>Location is off, so we're showing events everywhere. Pick a city to see distances.</Text>
            </View>
            <Button title="Set location" onPress={() => setLocationOpen(true)} />
          </View>
        ) : null}

        <View style={styles.searchRow}>
          <View style={styles.flex}>
            <TextField
              label="Search events"
              hideLabel
              icon="search"
              placeholder="Search shows, venues, auditions"
              value={query}
              onChangeText={setQuery}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={filterCount ? `Filters, ${filterCount} on` : "Filters"}
            onPress={() => setFiltersOpen(true)}
            style={({ pressed }) => [styles.filterButton, filterCount > 0 && styles.filterButtonOn, pressed && styles.pressed]}
          >
            <Ionicons name="options-outline" size={22} color={filterCount > 0 ? colors.onPrimary : colors.text} />
            {filterCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{filterCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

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
          <ErrorState {...describeError(error)} onRetry={() => fetchEvents(location)} />
        ) : shown.length === 0 ? (
          <View style={styles.list}>
            <EmptyState
              title={filtersOn ? "No matches" : "Lights out"}
              message={
                filtersOn
                  ? filterCount > 0 && !searching
                    ? "No events match your filters. Try loosening them."
                    : searching
                    ? `Nothing matches "${query.trim()}". Check the spelling or try a category below.`
                    : "No events in this genre right now. Try another category below."
                  : "No upcoming events yet."
              }
              actionLabel={filtersOn ? "Show all events" : undefined}
              onAction={clearAll}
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
            {filterCount > 0 ? <FilterNote count={filterCount} onClear={() => setFilters(NO_FILTERS)} /> : null}
            <Text style={styles.section} accessibilityLiveRegion="polite">
              {shown.length === 1 ? "1 result" : `${shown.length} results`}, best match first
            </Text>
            {shown.map((event) => (
              <EventCard key={event.id} event={event} onPress={() => openEvent(event)} />
            ))}
          </View>
        ) : (
          <>
            {filterCount > 0 ? <FilterNote count={filterCount} onClear={() => setFilters(NO_FILTERS)} /> : null}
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

      <FilterSheet
        visible={filtersOpen}
        filters={filters}
        events={rankEvents(inGenre, query)}
        hasLocation={location !== null}
        onApply={(f) => {
          setFilters(f);
          setFiltersOpen(false);
        }}
        onClose={() => setFiltersOpen(false)}
      />
      <LocationSheet
        visible={locationOpen}
        current={location}
        onClose={() => setLocationOpen(false)}
        onChoose={chooseLocation}
      />
    </SafeAreaView>
  );
}

function FilterNote({ count, onClear }: { count: number; onClear: () => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.filterNote}>
      <Text style={styles.section}>{count === 1 ? "1 filter on" : `${count} filters on`}</Text>
      <Pressable accessibilityRole="button" onPress={onClear} hitSlop={8}>
        <Text style={styles.clearLink}>Clear filters</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    page: { padding: space.xl, paddingTop: space.lg, gap: space.lg, width: "100%", maxWidth: 600, alignSelf: "center" },
    header: { gap: 2 },
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    locationRow: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 32, alignSelf: "flex-start" },
    searchRow: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
    filterButton: {
      width: 48,
      height: 48,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.card,
    },
    filterButtonOn: { backgroundColor: c.primary, borderColor: c.primary },
    badge: {
      position: "absolute",
      top: -6,
      right: -6,
      minWidth: 20,
      height: 20,
      paddingHorizontal: 5,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.text,
      borderWidth: 2,
      borderColor: c.background,
    },
    badgeText: { fontFamily: fonts.bold, fontSize: 11, color: c.background },
    filterNote: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    clearLink: { fontFamily: fonts.semibold, fontSize: 14, color: c.text, textDecorationLine: "underline", marginTop: space.xs },
    prompt: {
      gap: space.md,
      padding: space.lg,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
    },
    promptText: { gap: 2 },
    promptTitle: { fontFamily: fonts.bold, fontSize: 16, color: c.text },
    promptBody: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: c.textMuted },
    location: { fontFamily: fonts.medium, fontSize: 14, color: c.textMuted },
    chipRow: { marginHorizontal: -space.xl },
    chips: { gap: space.sm, paddingHorizontal: space.xl },
    list: { gap: space.md },
    section: { fontFamily: fonts.semibold, fontSize: 15, color: c.textMuted, marginTop: space.xs },
    suggest: { gap: space.sm },
    suggestRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  });
