import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import * as Location from "expo-location";
import Constants from "expo-constants";

const host =
  Platform.OS === "web" ? "localhost" : Constants.expoConfig?.hostUri?.split(":")[0];
const API_URL = `http://${host}:8000`;

export default function NearbyEventsScreen() {
  const [events, setEvents] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
            let url = `${API_URL}/events`;

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const pos = await Location.getCurrentPositionAsync();
        url += `?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`;
      }

      const res = await fetch(url);
      setEvents(await res.json());
    })();
  }, []);

  // Search (step 5) and genre filter (step 6)
  const shown = events.filter(
    (event) =>
      event.title.toLowerCase().includes(query.toLowerCase()) &&
      (genre === null || event.genre === genre)
  );

  return (
    <ScrollView style={{ flex: 1, padding: 24 }}>
      <Text style={{ fontSize: 28, fontWeight: "bold" }}>Nearby events</Text>

      <TextInput
        placeholder="Search events"
        value={query}
        onChangeText={setQuery}
        style={{ marginTop: 12, padding: 12, borderWidth: 1, borderColor: "#ccc", borderRadius: 10 }}
      />

      <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
        {[null, "comedy", "drama", "musical"].map((g) => (
          <Pressable
            key={g ?? "all"}
            onPress={() => setGenre(g)}
            style={{
              paddingVertical: 6,
              paddingHorizontal: 14,
              borderRadius: 20,
              borderWidth: 1,
              borderColor: "#ccc",
              backgroundColor: genre === g ? "#222" : "white",
            }}
          >
            <Text style={{ color: genre === g ? "white" : "black" }}>{g ?? "All"}</Text>
          </Pressable>
        ))}
      </View>

      {shown.length === 0 && (
        <Text style={{ marginTop: 20, color: "#666" }}>
          No events match. Try a different search or filter.
        </Text>
      )}

      {shown.map((event) => (
        <View
          key={event.id}
          style={{
            marginTop: 12,
            padding: 14,
            borderWidth: 1,
            borderColor: "#ddd",
            borderRadius: 12,
          }}
        >
          <Text style={{ fontSize: 17, fontWeight: "bold" }}>{event.title}</Text>
          <Text>{event.venue_name}</Text>
          <Text>{new Date(event.starts_at).toLocaleDateString()}</Text>
          {event.distance_km != null && (
            <Text>{(event.distance_km / 1.609).toFixed(1)} mi away</Text>
          )}
        </View>
      ))}
    </ScrollView>
  );
}