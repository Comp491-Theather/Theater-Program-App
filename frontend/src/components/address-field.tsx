import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { Place, searchPlaces } from "../geocode";
import { fonts, radius, space, ThemeColors } from "../theme";
import { useTheme, useThemedStyles } from "../theme-context";
import { TextField } from "./text-field";

const WAIT_MS = 400; // search after typing stops for this long

type AddressFieldProps = {
  label: string;
  // What's typed in the box. The parent keeps it so it can try it on submit.
  query: string;
  onQueryChange: (text: string) => void;
  // The chosen place, or null while nothing is picked.
  place: Place | null;
  onPlaceChange: (place: Place | null) => void;
  error?: string | null;
};

// Type an address, pick it from the list that appears, or use where you are.
export function AddressField({ label, query, onQueryChange, place, onPlaceChange, error }: AddressFieldProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(""); // the text the current results are for
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const near = useRef<{ lat: number; lon: number } | null>(null);
  const latest = useRef(0);

  // Lean results toward where the person is, if they've already allowed location.
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== "granted") return;
        const last = await Location.getLastKnownPositionAsync();
        if (last) near.current = { lat: last.coords.latitude, lon: last.coords.longitude };
      } catch {
        // Not important. Results just lean toward Los Angeles instead.
      }
    })();
  }, []);

  // Search once typing pauses. Ignore answers that arrive after newer typing.
  useEffect(() => {
    if (place || query.trim().length < 3) {
      setResults([]);
      setSearching(false);
      setSearched("");
      return;
    }
    const id = ++latest.current;
    setSearching(true);
    const timer = setTimeout(async () => {
      const found = await searchPlaces(query, near.current);
      if (id !== latest.current) return;
      setResults(found);
      setSearched(query);
      setSearching(false);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [query, place]);

  const pick = (p: Place) => {
    onPlaceChange(p);
    setResults([]);
  };

  const pickCurrentLocation = async () => {
    setLocating(true);
    setLocationError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLocationError("Location is off. Type an address instead.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync();
      pick({
        title: "Your current location",
        subtitle: "",
        name: null,
        city: null,
        state: null,
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
      });
    } catch {
      setLocationError("Couldn't get your location. Type an address instead.");
    } finally {
      setLocating(false);
    }
  };

  // A place is picked: show it, with a way to change it.
  if (place) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.chosen}>
          <Ionicons name={place.title === "Your current location" ? "navigate" : "location"} size={20} color={colors.pin} />
          <View style={styles.flex}>
            <Text style={styles.chosenTitle}>{place.title}</Text>
            {place.subtitle ? <Text style={styles.chosenSubtitle}>{place.subtitle}</Text> : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change address"
            onPress={() => onPlaceChange(null)}
            hitSlop={8}
          >
            <Text style={styles.link}>Change</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const typed = query.trim().length >= 3;
  const noMatches = typed && !searching && searched === query && results.length === 0;
  const shownError = error ?? locationError;

  return (
    <View style={styles.wrap}>
      <TextField
        label={label}
        icon="search"
        placeholder="Start typing an address or venue"
        value={query}
        onChangeText={(v) => {
          onQueryChange(v);
          setLocationError(null);
        }}
        // Pressing enter picks the top match.
        onSubmitEditing={() => results[0] && pick(results[0])}
        returnKeyType="search"
        autoCorrect={false}
        textContentType="fullStreetAddress"
        error={shownError}
      />

      {typed && (searching || results.length > 0 || noMatches) ? (
        <View style={styles.menu} accessibilityLiveRegion="polite">
          {searching && results.length === 0 ? (
            <View style={styles.statusRow}>
              <ActivityIndicator size="small" color={colors.textMuted} />
              <Text style={styles.status}>Looking up addresses…</Text>
            </View>
          ) : noMatches ? (
            <View style={styles.statusRow}>
              <Text style={styles.status}>No matches. Try adding the city, or use your current location.</Text>
            </View>
          ) : (
            results.map((r, i) => (
              <Pressable
                key={`${r.title}|${r.subtitle}|${i}`}
                accessibilityRole="button"
                accessibilityLabel={`${r.title}, ${r.subtitle}`}
                onPress={() => pick(r)}
                style={({ pressed }) => [styles.result, i > 0 && styles.divider, pressed && styles.pressed]}
              >
                <Ionicons name="location-outline" size={18} color={colors.textMuted} />
                <View style={styles.flex}>
                  <Text style={styles.resultTitle} numberOfLines={1}>
                    {r.title}
                  </Text>
                  {r.subtitle ? (
                    <Text style={styles.resultSubtitle} numberOfLines={1}>
                      {r.subtitle}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={pickCurrentLocation}
        disabled={locating}
        style={styles.hereButton}
        hitSlop={6}
      >
        <Ionicons name="navigate-outline" size={16} color={colors.text} />
        <Text style={styles.link}>{locating ? "Finding you…" : "Use my current location"}</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    wrap: { gap: space.sm },
    flex: { flex: 1 },
    pressed: { opacity: 0.8 },
    label: { fontFamily: fonts.medium, fontSize: 13, color: c.textMuted },

    menu: {
      borderWidth: 1.5,
      borderColor: c.border,
      borderRadius: radius.md,
      backgroundColor: c.card,
      overflow: "hidden",
    },
    result: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: 14, paddingVertical: 10 },
    divider: { borderTopWidth: 1, borderTopColor: c.border },
    resultTitle: { fontFamily: fonts.semibold, fontSize: 15, color: c.text },
    resultSubtitle: { fontFamily: fonts.regular, fontSize: 13, color: c.textMuted },
    statusRow: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: 14, paddingVertical: 12 },
    status: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: c.textMuted },

    chosen: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      padding: space.md,
      minHeight: 56,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.card,
    },
    chosenTitle: { fontFamily: fonts.semibold, fontSize: 15, color: c.text },
    chosenSubtitle: { fontFamily: fonts.regular, fontSize: 13, color: c.textMuted },

    hereButton: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", minHeight: 32 },
    link: { fontFamily: fonts.semibold, fontSize: 14, color: c.text, textDecorationLine: "underline" },
  });
