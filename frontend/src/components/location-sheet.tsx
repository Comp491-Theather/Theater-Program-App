import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { Place, searchPlaces } from "../geocode";
import { AppLocation, getGpsLocation } from "../saved-location";
import { fonts, radius, space, ThemeColors } from "../theme";
import { useTheme, useThemedStyles } from "../theme-context";
import { BottomSheet } from "./bottom-sheet";
import { TextField } from "./text-field";

const WAIT_MS = 400;

type LocationSheetProps = {
  visible: boolean;
  current: AppLocation | null;
  onClose: () => void;
  // null = no location (show every event)
  onChoose: (location: AppLocation | null) => void;
};

// Pick where to look for events: your current location, a city or ZIP, or nowhere.
export function LocationSheet({ visible, current, onClose, onChoose }: LocationSheetProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState("");
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const latest = useRef(0);

  // Fresh start each time it opens.
  useEffect(() => {
    if (visible) {
      setQuery("");
      setResults([]);
      setGpsError(null);
    }
  }, [visible]);

  // Search once typing pauses.
  useEffect(() => {
    if (query.trim().length < 3) {
      setResults([]);
      setSearching(false);
      setSearched("");
      return;
    }
    const id = ++latest.current;
    setSearching(true);
    const timer = setTimeout(async () => {
      const found = await searchPlaces(query, null, 6);
      if (id !== latest.current) return;
      setResults(found);
      setSearched(query);
      setSearching(false);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const pickGps = async () => {
    setLocating(true);
    setGpsError(null);
    const result = await getGpsLocation(true);
    setLocating(false);
    if (result.ok) onChoose(result.location);
    else
      setGpsError(
        result.reason === "denied"
          ? "Location is turned off for this app. Turn it on in your phone's settings, or search for a city below."
          : "Couldn't get your location. Search for a city below instead.",
      );
  };

  const choosePlace = (p: Place) =>
    onChoose({
      source: "manual",
      lat: p.lat,
      lon: p.lon,
      label: p.city ? [p.city, p.state].filter(Boolean).join(", ") : p.title,
    });

  const noMatches = query.trim().length >= 3 && !searching && searched === query && results.length === 0;

  return (
    <BottomSheet visible={visible} title="Your location" onClose={onClose}>
      <Text style={styles.intro}>We use this to show events near you and how far away they are.</Text>

      <View style={styles.options}>
        <Option
          icon="navigate"
          title={locating ? "Finding you…" : "Use my current location"}
          selected={current?.source === "gps"}
          onPress={pickGps}
          disabled={locating}
        />
        {gpsError ? <Text style={styles.error}>{gpsError}</Text> : null}
      </View>

      <View style={styles.searchGroup}>
        <TextField
          label="Or search for a city or ZIP code"
          icon="search"
          placeholder="Glendale, or 91205"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => results[0] && choosePlace(results[0])}
          returnKeyType="search"
          autoCorrect={false}
          textContentType="addressCityAndState"
        />

        {searching && results.length === 0 ? (
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color={colors.textMuted} />
            <Text style={styles.status}>Searching…</Text>
          </View>
        ) : noMatches ? (
          <Text style={styles.status}>No matches. Try the city name with its state, like "Glendale CA".</Text>
        ) : results.length > 0 ? (
          <View style={styles.results}>
            {results.map((p, i) => (
              <Pressable
                key={`${p.title}|${p.subtitle}|${i}`}
                accessibilityRole="button"
                accessibilityLabel={`${p.title}, ${p.subtitle}`}
                onPress={() => choosePlace(p)}
                style={({ pressed }) => [styles.result, i > 0 && styles.divider, pressed && styles.pressed]}
              >
                <Ionicons name="location-outline" size={18} color={colors.textMuted} />
                <View style={styles.flex}>
                  <Text style={styles.resultTitle} numberOfLines={1}>
                    {p.title}
                  </Text>
                  {p.subtitle ? (
                    <Text style={styles.resultSubtitle} numberOfLines={1}>
                      {p.subtitle}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      <Option
        icon="globe-outline"
        title="Show all events"
        subtitle="No location, no distances"
        selected={current === null}
        onPress={() => onChoose(null)}
      />
    </BottomSheet>
  );
}

function Option({
  icon,
  title,
  subtitle,
  selected,
  onPress,
  disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.option, selected && styles.optionSelected, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color={colors.pin} />
      <View style={styles.flex}>
        <Text style={styles.optionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.resultSubtitle}>{subtitle}</Text> : null}
      </View>
      {selected ? <Ionicons name="checkmark" size={20} color={colors.text} /> : null}
    </Pressable>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.8 },
    intro: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: c.textMuted },
    options: { gap: space.sm },
    error: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: c.errorText },

    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      minHeight: 56,
      paddingHorizontal: space.lg,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: c.border,
      backgroundColor: c.card,
    },
    optionSelected: { borderColor: c.primary },
    optionTitle: { fontFamily: fonts.semibold, fontSize: 15, color: c.text },

    searchGroup: { gap: space.sm },
    results: { borderWidth: 1.5, borderColor: c.border, borderRadius: radius.md, backgroundColor: c.card, overflow: "hidden" },
    result: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: 14, paddingVertical: 10 },
    divider: { borderTopWidth: 1, borderTopColor: c.border },
    resultTitle: { fontFamily: fonts.semibold, fontSize: 15, color: c.text },
    resultSubtitle: { fontFamily: fonts.regular, fontSize: 13, color: c.textMuted },
    statusRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
    status: { fontFamily: fonts.regular, fontSize: 14, color: c.textMuted },
  });
