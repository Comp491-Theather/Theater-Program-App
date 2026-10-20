import Constants from "expo-constants";
import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Chip } from "../components/chip";
import { EmptyState } from "../components/empty-state";
import { ErrorState } from "../components/error-state";
import { EventCard } from "../components/event-card";
import { TextField } from "../components/text-field";
import { colors, space, text } from "../theme";
import { TheaterEvent } from "../types";

// In the browser the backend is on localhost. On a phone, use the laptop
// address Expo is already connected to.
const host = Platform.OS === "web" ? "localhost" : Constants.expoConfig?.hostUri?.split(":")[0];
const API_URL = `http://${host}:8000`;

const GENRES = [
  { label: "All", value: null },
  { label: "Comedy", value: "comedy" },
  { label: "Drama", value: "drama" },
  { label: "Musical", value: "musical" },
];

export default function NearbyEventsScreen() {
  const [events, setEvents] = useState<TheaterEvent[]>([]);
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setFailed(false);

    let url = `${API_URL}/events`;

    // Location is optional. If it's off or fails, we still show events.
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const pos = await Location.getCurrentPositionAsync();
        url += `?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`;
      }
    } catch {
      // Keep going without location.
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

  // Search and genre filter
  const shown = events.filter(
    (event) =>
      event.title.toLowerCase().includes(query.toLowerCase()) &&
      (genre === null || event.genre === genre)
  );

  const filtersOn = query !== "" || genre !== null;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text style={text.title}>Nearby events</Text>

        <TextField
          label="Search events"
          placeholder="Title, venue, or show"
          value={query}
          onChangeText={setQuery}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {GENRES.map((g) => (
            <Chip key={g.label} label={g.label} selected={genre === g.value} onPress={() => setGenre(g.value)} />
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator size="large" color={colors.bulb} style={styles.loading} />
        ) : failed ? (
          <ErrorState
            title="Can't load events"
            message="The server didn't respond. Check your connection, then try again."
            onRetry={loadEvents}
          />
        ) : shown.length === 0 ? (
          <EmptyState
            title="Lights out"
            message={filtersOn ? "No events match. Try a different search or filter." : "No upcoming events yet."}
            actionLabel={filtersOn ? "Clear search and filters" : undefined}
            onAction={() => {
              setQuery("");
              setGenre(null);
            }}
          />
        ) : (
          <View style={styles.list}>
            {shown.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  page: { padding: space.xl, gap: space.lg, width: "100%", maxWidth: 600, alignSelf: "center" },
  chips: { gap: space.sm },
  list: { gap: space.md },
  loading: { marginTop: space.xxl },
});
