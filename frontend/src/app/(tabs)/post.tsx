import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError, createEvent, describeError, uploadImage } from "../../api";
import { AddressField } from "../../components/address-field";
import { Button } from "../../components/button";
import { Chip } from "../../components/chip";
import { Dropdown } from "../../components/dropdown";
import { TextField } from "../../components/text-field";
import { MAX_IMAGE_BYTES } from "../../config";
import { Place, searchPlaces } from "../../geocode";
import { fonts, radius, space, ThemeColors } from "../../theme";
import { useTheme, useThemedStyles } from "../../theme-context";
import { EventType, Genre } from "../../types";

const EVENT_TYPES: { label: string; value: EventType }[] = [
  { label: "Audition", value: "audition" },
  { label: "Performance", value: "performance" },
  { label: "Workshop", value: "workshop" },
  { label: "Class", value: "class" },
];

const GENRES: { label: string; value: Genre }[] = [
  { label: "Comedy", value: "comedy" },
  { label: "Drama", value: "drama" },
  { label: "Musical", value: "musical" },
  { label: "Other", value: "other" },
];

const DAYS_AHEAD = 60;

// Start time is three dropdowns: hour, minutes, and AM or PM.
const HOUR_OPTIONS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => ({ label: String(h), value: h }));
const MINUTE_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  label: `:${String(i * 5).padStart(2, "0")}`,
  value: i * 5,
}));
const HALF_OPTIONS = [
  { label: "AM", value: "AM" as const },
  { label: "PM", value: "PM" as const },
];

type Photo = { uri: string; mimeType: string };
type Errors = Partial<Record<"title" | "type" | "date" | "time" | "location" | "photo" | "form", string>>;

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

// The post event form (AUD-35).
export default function PostScreen() {
  const { text } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [genre, setGenre] = useState<Genre | null>(null);
  const [day, setDay] = useState<Date | null>(null);
  const [hour, setHour] = useState(7);
  const [minute, setMinute] = useState(0);
  const [half, setHalf] = useState<"AM" | "PM">("PM");
  const [venue, setVenue] = useState("");
  const [addressText, setAddressText] = useState("");
  const [place, setPlace] = useState<Place | null>(null);
  const [isPaid, setIsPaid] = useState(false);
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<Photo | null>(null);

  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [posting, setPosting] = useState<false | "uploading" | "posting">(false);

  // Hide a field's error as soon as the person changes that field.
  const clear = (field: keyof Errors) => setErrors((e) => (e[field] ? { ...e, [field]: undefined } : e));
  const hasErrors = Object.values(errors).some(Boolean);

  const reset = () => {
    setTitle("");
    setEventType(null);
    setGenre(null);
    setDay(null);
    setHour(7);
    setMinute(0);
    setHalf("PM");
    setVenue("");
    setAddressText("");
    setPlace(null);
    setIsPaid(false);
    setDescription("");
    setPhoto(null);
    setErrors({});
    setSubmitError(null);
  };

  // Picking a theater from the list fills in the venue name too.
  const choosePlace = (p: Place | null) => {
    setPlace(p);
    clear("location");
    if (p?.name && venue.trim() === "") setVenue(p.name);
  };

  // Pick a photo from the phone's library. It's uploaded when you post.
  const pickPhoto = async () => {
    clear("photo");
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });
    if (result.canceled) return;

    const asset = result.assets[0];
    const mimeType = asset.mimeType ?? "image/jpeg";
    if (!PHOTO_TYPES.includes(mimeType)) {
      setErrors((e) => ({ ...e, photo: "Use a JPG, PNG or WebP photo." }));
      return;
    }
    if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) {
      setErrors((e) => ({ ...e, photo: "That photo is too big. Pick one that's 5 MB or smaller." }));
      return;
    }
    setPhoto({ uri: asset.uri, mimeType });
  };

  const submit = async () => {
    setSubmitError(null);

    // 1. Check the form before sending anything.
    const found: Errors = {};
    if (title.trim().length < 3) found.title = "Give it a title (at least 3 characters).";
    if (!eventType) found.type = "Pick what kind of event this is.";
    if (!day) found.date = "Pick a date.";
    const clock = toClock(hour, minute, half);
    if (!place && addressText.trim() === "") found.location = "Add an address, or use your current location.";

    let startsAt: Date | null = null;
    if (day) {
      startsAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), clock.hours, clock.minutes);
      if (startsAt.getTime() <= Date.now()) found.time = "That time has already passed. Pick a later one.";
    }

    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setPosting("posting");
    try {
      // 2. If an address was typed but not picked from the list, use the top match.
      let coords = place;
      if (!coords) {
        const [best] = await searchPlaces(addressText);
        if (!best) {
          setErrors({ location: "We couldn't find that address. Pick one from the list, or use your current location." });
          return;
        }
        coords = best;
        setPlace(best);
      }

      // 3. Upload the photo, if there is one.
      let imageUrl: string | null = null;
      if (photo) {
        setPosting("uploading");
        try {
          imageUrl = await uploadImage(photo.uri, photo.mimeType);
        } catch (err) {
          const message =
            err instanceof ApiError && err.kind === "invalid"
              ? err.message
              : "Couldn't upload the photo. Try again, or remove it to post without one.";
          setErrors({ photo: message });
          return;
        }
        setPosting("posting");
      }

      // 4. Send it. toISOString() includes the timezone, which the backend needs.
      const created = await createEvent({
        title: title.trim(),
        event_type: eventType!,
        genre,
        starts_at: startsAt!.toISOString(),
        venue_name: venue.trim() || null,
        lat: coords.lat,
        lon: coords.lon,
        is_paid: isPaid,
        description: description.trim() || null,
        image_url: imageUrl,
      });

      // 5. Clear the form and show the new event.
      reset();
      router.push({ pathname: "/event/[id]", params: { id: String(created.id) } });
    } catch (err) {
      setSubmitError(err);
    } finally {
      setPosting(false);
    }
  };

  const submitProblem =
    submitError instanceof ApiError && submitError.kind === "invalid"
      ? submitError.message
      : submitError
        ? `${describeError(submitError).title}. ${describeError(submitError).message}`
        : null;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={text.title}>Post an event</Text>
            <Text style={text.secondary}>Share an audition, show, workshop or class with people nearby.</Text>
          </View>

          <TextField
            label="Title"
            placeholder="Into the Woods, open call"
            value={title}
            onChangeText={(v) => {
              setTitle(v);
              clear("title");
            }}
            maxLength={200}
            error={errors.title}
          />

          <ChoiceGroup label="What kind of event?" error={errors.type}>
            {EVENT_TYPES.map((t) => (
              <Chip
                key={t.value}
                label={t.label}
                selected={eventType === t.value}
                onPress={() => {
                  setEventType(t.value);
                  clear("type");
                }}
              />
            ))}
          </ChoiceGroup>

          <ChoiceGroup label="Genre (optional)">
            {GENRES.map((g) => (
              <Chip
                key={g.value}
                label={g.label}
                selected={genre === g.value}
                onPress={() => setGenre(genre === g.value ? null : g.value)}
              />
            ))}
          </ChoiceGroup>

          <View style={styles.group}>
            <Text style={styles.label}>Date</Text>
            <DateStrip
              selected={day}
              onSelect={(d) => {
                setDay(d);
                clear("date");
                clear("time");
              }}
            />
            {errors.date ? <Text style={styles.error}>{errors.date}</Text> : null}
          </View>

          <View style={styles.group}>
            <Text style={styles.label}>Start time</Text>
            <View style={styles.timeRow}>
              <Dropdown
                label="Hour"
                value={hour}
                options={HOUR_OPTIONS}
                onChange={(v) => {
                  setHour(v);
                  clear("time");
                }}
                error={Boolean(errors.time)}
                style={styles.timeField}
              />
              <Dropdown
                label="Minutes"
                value={minute}
                options={MINUTE_OPTIONS}
                onChange={(v) => {
                  setMinute(v);
                  clear("time");
                }}
                error={Boolean(errors.time)}
                style={styles.timeField}
              />
              <Dropdown
                label="AM or PM"
                value={half}
                options={HALF_OPTIONS}
                onChange={(v) => {
                  setHalf(v);
                  clear("time");
                }}
                error={Boolean(errors.time)}
                style={styles.timeField}
              />
            </View>
            {errors.time ? <Text style={styles.error}>{errors.time}</Text> : null}
          </View>

          <AddressField
            label="Where is it?"
            query={addressText}
            onQueryChange={(v) => {
              setAddressText(v);
              clear("location");
            }}
            place={place}
            onPlaceChange={choosePlace}
            error={errors.location}
          />

          <TextField
            label="Venue name (optional)"
            placeholder="Hollywood Playhouse"
            value={venue}
            onChangeText={setVenue}
          />

          <ChoiceGroup label="Cost">
            <Chip label="Free" selected={!isPaid} onPress={() => setIsPaid(false)} />
            <Chip label="Paid" selected={isPaid} onPress={() => setIsPaid(true)} />
          </ChoiceGroup>

          <View style={styles.group}>
            <Text style={styles.label}>Photo (optional)</Text>
            {photo ? (
              <View style={styles.photoWrap}>
                <Image
                  source={{ uri: photo.uri }}
                  style={styles.photo}
                  contentFit="cover"
                  accessibilityLabel="Photo for this event"
                />
                <View style={styles.photoActions}>
                  <Pressable accessibilityRole="button" onPress={pickPhoto} hitSlop={8}>
                    <Text style={styles.link}>Change photo</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setPhoto(null);
                      clear("photo");
                    }}
                    hitSlop={8}
                  >
                    <Text style={styles.link}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add a photo"
                onPress={pickPhoto}
                style={({ pressed }) => [styles.photoPicker, errors.photo && styles.photoPickerError, pressed && styles.pressed]}
              >
                <Ionicons name="image-outline" size={28} style={styles.photoIcon} />
                <Text style={styles.photoPickerTitle}>Add a photo</Text>
                <Text style={styles.photoPickerHint}>A poster or stage shot. JPG, PNG or WebP, up to 5 MB.</Text>
              </Pressable>
            )}
            {errors.photo ? <Text style={styles.error}>{errors.photo}</Text> : null}
          </View>

          <TextField
            label="Details (optional)"
            placeholder="Roles, what to prepare, how to sign up…"
            value={description}
            onChangeText={setDescription}
            multiline
          />

          {submitProblem ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {submitProblem}
            </Text>
          ) : hasErrors ? (
            <Text style={styles.error}>Fix the highlighted fields above.</Text>
          ) : null}

          <Button
            title={posting === "uploading" ? "Uploading photo…" : posting ? "Posting…" : "Post event"}
            onPress={submit}
            disabled={Boolean(posting)}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// A label over a row of chips, with an optional error under it.
function ChoiceGroup({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>{children}</View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

// A sideways-scrolling row of ticket stubs, one per day, starting today.
function DateStrip({ selected, onSelect }: { selected: Date | null; onSelect: (d: Date) => void }) {
  const styles = useThemedStyles(makeStyles);
  const days = useMemo(() => {
    const today = new Date();
    return Array.from(
      { length: DAYS_AHEAD },
      (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i),
    );
  }, []);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.stripRow}
      contentContainerStyle={styles.strip}
    >
      {days.map((d, i) => {
        const isSelected = selected?.getTime() === d.getTime();
        const month = d.toLocaleDateString(undefined, { month: "short" });
        const weekday = i === 0 ? "Today" : d.toLocaleDateString(undefined, { weekday: "short" });
        return (
          <Pressable
            key={d.toISOString()}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
            onPress={() => onSelect(d)}
            style={[styles.day, isSelected && styles.daySelected]}
          >
            <Text style={[styles.dayMonth, isSelected && styles.dayTextSelected]}>{month}</Text>
            <Text style={[styles.dayNumber, isSelected && styles.dayTextSelected]}>{d.getDate()}</Text>
            <Text style={[styles.dayWeekday, isSelected && styles.dayTextSelected]}>{weekday}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// 7, 30, "PM" -> { hours: 19, minutes: 30 }
function toClock(hour: number, minute: number, half: "AM" | "PM"): { hours: number; minutes: number } {
  const hours = (hour % 12) + (half === "PM" ? 12 : 0); // 12 AM is 0, 12 PM is 12
  return { hours, minutes: minute };
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    safe: { flex: 1, backgroundColor: c.background },
    page: {
      padding: space.xl,
      paddingTop: space.lg,
      paddingBottom: space.xxl * 2,
      gap: space.xl,
      width: "100%",
      maxWidth: 600,
      alignSelf: "center",
    },
    header: { gap: space.xs },

    group: { gap: space.sm },
    label: { fontFamily: fonts.medium, fontSize: 13, color: c.textMuted },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    error: { fontFamily: fonts.medium, fontSize: 13, color: c.errorText },
    timeRow: { flexDirection: "row", gap: space.md, alignItems: "flex-start" },
    timeField: { flex: 1 },

    stripRow: { marginHorizontal: -space.xl },
    strip: { gap: space.sm, paddingHorizontal: space.xl },
    day: {
      width: 60,
      paddingVertical: space.sm,
      alignItems: "center",
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.card,
    },
    daySelected: { backgroundColor: c.accent, borderColor: c.accent },
    dayMonth: { fontFamily: fonts.bold, fontSize: 12, color: c.textMuted },
    dayNumber: { fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 26, color: c.text },
    dayWeekday: { fontFamily: fonts.medium, fontSize: 11, color: c.textMuted },
    dayTextSelected: { color: c.onAccent },

    link: { fontFamily: fonts.semibold, fontSize: 14, color: c.text, textDecorationLine: "underline" },
    pressed: { opacity: 0.85 },

    photoPicker: {
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingVertical: space.xl,
      paddingHorizontal: space.lg,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: c.borderStrong,
      backgroundColor: c.card,
    },
    photoPickerError: { borderColor: c.error },
    photoIcon: { color: c.textMuted },
    photoPickerTitle: { fontFamily: fonts.semibold, fontSize: 15, color: c.text },
    photoPickerHint: { fontFamily: fonts.regular, fontSize: 13, color: c.textMuted, textAlign: "center" },
    photoWrap: { gap: space.sm },
    photo: { width: "100%", aspectRatio: 16 / 9, borderRadius: radius.md, backgroundColor: c.skeleton },
    photoActions: { flexDirection: "row", gap: space.lg },
  });
