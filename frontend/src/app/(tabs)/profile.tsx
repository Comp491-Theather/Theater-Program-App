import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError, describeError, getProfile, updateProfile, uploadImage } from "../../api";
import { useAuth } from "../../auth-context";
import { Avatar } from "../../components/avatar";
import { Button } from "../../components/button";
import { ErrorState } from "../../components/error-state";
import { SkeletonCard } from "../../components/skeleton-card";
import { TagInput } from "../../components/tag-input";
import { TextField } from "../../components/text-field";
import { fonts, radius, space, ThemeColors, ThemeName, THEMES } from "../../theme";
import { PickedPhoto, pickPhoto } from "../../photo-picker";
import { useTheme, useThemedStyles } from "../../theme-context";
import { UserProfile, UserProfileUpdate } from "../../types";

const THEME_NAMES = Object.keys(THEMES) as ThemeName[];

const SKILL_IDEAS = ["Acting", "Singing", "Dancing", "Improv", "Stage combat", "Lighting", "Sound", "Set design"];
const INTEREST_IDEAS = ["Lead roles", "Ensemble", "Musicals", "Comedy", "Directing", "Backstage crew"];

// The Profile tab (AUD-39, AUD-38): your profile, an editor for it, signing
// in and out, and the theme.
export default function ProfileScreen() {
  const { text } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const auth = useAuth();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    setProfile(null);
    if (auth.userId === null) return;
    try {
      setProfile(await getProfile(auth.userId));
    } catch (err) {
      setError(err);
    }
  }, [auth.userId]);

  // Reload whenever someone signs in or out.
  useEffect(() => {
    setEditing(false);
    load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <Text style={text.title}>{editing ? "Edit profile" : "Profile"}</Text>

          {auth.userId === null ? (
            <SignedOut />
          ) : error ? (
            <ErrorState {...describeError(error)} onRetry={load} />
          ) : !profile ? (
            <SkeletonCard />
          ) : editing ? (
            <ProfileForm
              profile={profile}
              onCancel={() => setEditing(false)}
              onSaved={(saved) => {
                setProfile(saved);
                setEditing(false);
              }}
            />
          ) : (
            <ProfileView profile={profile} onEdit={() => setEditing(true)} />
          )}

          {editing ? null : (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Theme</Text>
              <ThemeDropdown />
            </View>
          )}

          {auth.userId !== null && !editing ? (
            <Button title="Sign out" variant="secondary" onPress={auth.signOut} />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Shown when nobody is signed in.
function SignedOut() {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={[styles.avatar, styles.avatarEmpty]}>
          <Ionicons name="person-outline" size={28} color={colors.textMuted} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.name}>You're not signed in</Text>
          <Text style={styles.muted}>Create a profile to save your skills and get auditions picked for you.</Text>
        </View>
      </View>
      <Button title="Create account" onPress={() => router.push({ pathname: "/sign-in", params: { mode: "signup" } })} />
      <Button title="Sign in" variant="secondary" onPress={() => router.push("/sign-in")} />
    </View>
  );
}

// Your profile as other people would see it.
function ProfileView({ profile, onEdit }: { profile: UserProfile; onEdit: () => void }) {
  const { colors, text } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.content}>
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <Avatar name={profile.name} url={profile.avatar_url} />
          <View style={styles.flex}>
            <Text style={styles.name} accessibilityRole="header">
              {profile.name}
            </Text>
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={16} color={colors.pin} />
              <Text style={profile.home_location ? text.secondary : styles.muted}>
                {profile.home_location ?? "No home location yet"}
              </Text>
            </View>
          </View>
        </View>

        <TagList title="Skills" tags={profile.skills} empty="Add what you can do, like singing or lighting." />
        <TagList title="Interested in" tags={profile.interests} empty="Add the kinds of roles you're looking for." />

        <Button title="Edit profile" variant="secondary" onPress={onEdit} />
      </View>
    </View>
  );
}

function TagList({ title, tags, empty }: { title: string; tags: string[]; empty: string }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.tagGroup}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {tags.length === 0 ? (
        <Text style={styles.muted}>{empty}</Text>
      ) : (
        <View style={styles.tags}>
          {tags.map((tag) => (
            <View key={tag} style={styles.tag}>
              <Text style={styles.tagLabel}>{tag}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// The editor. Only the fields you changed are sent to the server.
function ProfileForm({
  profile,
  onCancel,
  onSaved,
}: {
  profile: UserProfile;
  onCancel: () => void;
  onSaved: (profile: UserProfile) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const auth = useAuth();
  const [name, setName] = useState(profile.name);
  const [home, setHome] = useState(profile.home_location ?? "");
  const [skills, setSkills] = useState(profile.skills);
  const [interests, setInterests] = useState(profile.interests);
  // A new picture to upload on Save, "removed", or null for no change.
  const [photo, setPhoto] = useState<PickedPhoto | "removed" | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const changes: UserProfileUpdate = {};
  if (name.trim() !== profile.name) changes.name = name.trim();
  if (home.trim() !== (profile.home_location ?? "")) changes.home_location = home.trim() || null;
  if (!sameList(skills, profile.skills)) changes.skills = skills;
  if (!sameList(interests, profile.interests)) changes.interests = interests;
  if (photo === "removed" && profile.avatar_url) changes.avatar_url = null;
  const changed = Object.keys(changes).length > 0 || (photo !== null && photo !== "removed");
  const shownPhoto = photo === "removed" ? null : photo ? photo.uri : profile.avatar_url;

  const choosePhoto = async () => {
    setPhotoError(null);
    const result = await pickPhoto([1, 1], 800);
    if ("photo" in result) setPhoto(result.photo);
    else if ("error" in result) setPhotoError(result.error);
  };

  const save = async () => {
    setSaveError(null);
    if (name.trim() === "") {
      setNameError("Your name can't be empty.");
      return;
    }
    if (!changed) {
      onCancel();
      return;
    }

    if (!auth.token) {
      router.push("/sign-in");
      return;
    }

    setSaving(true);
    try {
      if (photo && photo !== "removed") {
        try {
          changes.avatar_url = await uploadImage(photo.uri, photo.mimeType);
        } catch (err) {
          // Show the real reason so problems are easy to track down.
          setPhotoError(
            err instanceof ApiError
              ? `Couldn't upload the photo (${err.status ?? err.kind}): ${err.message}`
              : `Couldn't upload the photo: ${String(err)}`,
          );
          return;
        }
      }
      onSaved(await updateProfile(profile.id, changes, auth.token));
    } catch (err) {
      // Sign-in expired: forget it and ask them to sign in again.
      if (err instanceof ApiError && err.kind === "unauthorized") {
        await auth.forget();
        router.push("/sign-in");
      }
      setSaveError(err);
    } finally {
      setSaving(false);
    }
  };

  const problem =
    saveError instanceof ApiError && saveError.kind === "invalid"
      ? saveError.message
      : saveError
        ? `${describeError(saveError).title}. ${describeError(saveError).message}`
        : null;

  return (
    <View style={styles.content}>
      <View style={styles.photoRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Change profile picture" onPress={choosePhoto}>
          <Avatar name={name || profile.name} url={shownPhoto} size={88} />
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={16} color={styles.cameraIcon.color} />
          </View>
        </Pressable>
        <View style={styles.photoActions}>
          <Pressable accessibilityRole="button" onPress={choosePhoto} hitSlop={8}>
            <Text style={styles.link}>{shownPhoto ? "Change photo" : "Add a photo"}</Text>
          </Pressable>
          {shownPhoto ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setPhoto("removed");
                setPhotoError(null);
              }}
              hitSlop={8}
            >
              <Text style={styles.linkMuted}>Remove</Text>
            </Pressable>
          ) : null}
          {photoError ? <Text style={styles.error}>{photoError}</Text> : null}
        </View>
      </View>

      <TextField
        label="Name"
        value={name}
        onChangeText={(v) => {
          setName(v);
          setNameError(null);
        }}
        textContentType="name"
        autoComplete="name"
        maxLength={100}
        error={nameError}
      />
      <TextField
        label="Home location (optional)"
        placeholder="Los Angeles, CA"
        value={home}
        onChangeText={setHome}
        maxLength={100}
      />
      <TagInput label="Skills" placeholder="Add a skill" tags={skills} onChange={setSkills} suggestions={SKILL_IDEAS} />
      <TagInput
        label="Interested in"
        placeholder="Add an interest"
        tags={interests}
        onChange={setInterests}
        suggestions={INTEREST_IDEAS}
      />

      {problem ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {problem}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button title="Cancel" variant="secondary" onPress={onCancel} disabled={saving} style={styles.flex} />
        <Button
          title={saving ? (photo && photo !== "removed" ? "Uploading photo…" : "Saving…") : "Save"}
          onPress={save}
          disabled={saving || !changed}
          style={styles.flex}
        />
      </View>
    </View>
  );
}

function sameList(a: string[], b: string[]) {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

// A dropdown: shows the current theme, and opens a list of all themes
// when tapped. Picking one switches the app and closes the list.
function ThemeDropdown() {
  const { name: current, setTheme, colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const theme = THEMES[current];

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Theme: ${theme.label}`}
        accessibilityHint={open ? "Closes the list of themes" : "Opens the list of themes"}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.field, open && styles.fieldOpen, pressed && styles.pressed]}
      >
        <ThemePreview name={current} />
        <Text style={styles.fieldLabel}>{theme.label}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.textMuted} />
      </Pressable>

      {open ? (
        <View style={styles.menu}>
          {THEME_NAMES.map((name, i) => {
            const option = THEMES[name];
            const selected = name === current;
            return (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${option.label}. ${option.description}`}
                onPress={() => {
                  setTheme(name);
                  setOpen(false);
                }}
                style={({ pressed }) => [
                  styles.option,
                  i > 0 && styles.optionDivider,
                  selected && styles.optionSelected,
                  pressed && styles.pressed,
                ]}
              >
                <ThemePreview name={name} />
                <View style={styles.optionText}>
                  <Text style={styles.optionLabel}>{option.label}</Text>
                  <Text style={styles.optionDescription}>{option.description}</Text>
                </View>
                {selected ? <Ionicons name="checkmark" size={20} color={colors.text} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

// A tiny ticket drawn in a theme's own colors.
function ThemePreview({ name }: { name: ThemeName }) {
  const styles = useThemedStyles(makeStyles);
  const p = THEMES[name].colors;

  return (
    <View style={[styles.preview, { backgroundColor: p.background, borderColor: p.border }]}>
      <View style={[styles.previewStub, { backgroundColor: p.accent }]} />
      <View style={styles.previewBody}>
        <View style={[styles.previewTag, { backgroundColor: p.audition }]} />
        <View style={[styles.previewLine, { backgroundColor: p.text }]} />
        <View style={[styles.previewLine, styles.previewLineShort, { backgroundColor: p.textMuted }]} />
      </View>
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    flex: { flex: 1 },
    page: {
      padding: space.xl,
      paddingTop: space.lg,
      paddingBottom: space.xxl * 2,
      gap: space.xl,
      width: "100%",
      maxWidth: 600,
      alignSelf: "center",
    },
    content: { gap: space.lg },

    // Profile card
    card: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.card,
      padding: space.lg,
      gap: space.lg,
    },
    cardTop: { flexDirection: "row", alignItems: "center", gap: space.md },
    avatar: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.accent,
    },
    photoRow: { flexDirection: "row", alignItems: "center", gap: space.lg },
    photoActions: { flex: 1, gap: space.sm },
    cameraBadge: {
      position: "absolute",
      right: -2,
      bottom: -2,
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
      borderWidth: 2,
      borderColor: c.background,
    },
    cameraIcon: { color: c.onPrimary },
    link: { fontFamily: fonts.semibold, fontSize: 15, color: c.text, textDecorationLine: "underline" },
    linkMuted: { fontFamily: fonts.medium, fontSize: 14, color: c.textMuted, textDecorationLine: "underline" },
    avatarEmpty: { backgroundColor: c.background, borderWidth: 1.5, borderColor: c.border },
    avatarText: { fontFamily: fonts.extrabold, fontSize: 24, color: c.onAccent },
    name: { fontFamily: fonts.bold, fontSize: 22, color: c.text },
    locationRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
    muted: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: c.textMuted },
    tagGroup: { gap: space.sm },
    tags: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    tag: {
      minHeight: 32,
      justifyContent: "center",
      paddingHorizontal: 14,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    tagLabel: { fontFamily: fonts.medium, fontSize: 14, color: c.text },

    // Editor
    actions: { flexDirection: "row", gap: space.md },
    error: { fontFamily: fonts.medium, fontSize: 13, color: c.errorText },

    section: { gap: space.md },
    sectionTitle: { fontFamily: fonts.semibold, fontSize: 15, color: c.textMuted },
    pressed: { opacity: 0.85 },

    // The closed dropdown box
    field: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      minHeight: 60,
      paddingHorizontal: space.md,
      backgroundColor: c.card,
      borderWidth: 1.5,
      borderColor: c.border,
      borderRadius: radius.card,
    },
    fieldOpen: { borderColor: c.text },
    fieldLabel: { flex: 1, fontFamily: fonts.bold, fontSize: 16, color: c.text },

    // The open list
    menu: {
      marginTop: space.sm,
      backgroundColor: c.card,
      borderWidth: 1.5,
      borderColor: c.border,
      borderRadius: radius.card,
      overflow: "hidden",
    },
    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      paddingHorizontal: space.md,
      paddingVertical: space.md,
    },
    optionDivider: { borderTopWidth: 1, borderTopColor: c.border },
    optionSelected: { backgroundColor: c.background },
    optionText: { flex: 1, gap: 2 },
    optionLabel: { fontFamily: fonts.bold, fontSize: 16, color: c.text },
    optionDescription: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: c.textMuted },

    preview: {
      width: 56,
      height: 38,
      flexDirection: "row",
      borderRadius: 8,
      borderWidth: 1,
      overflow: "hidden",
    },
    previewStub: { width: 14 },
    previewBody: { flex: 1, padding: 5, gap: 3, justifyContent: "center" },
    previewTag: { width: 16, height: 5, borderRadius: 3 },
    previewLine: { height: 4, borderRadius: 2, width: "100%" },
    previewLineShort: { width: "60%" },
  });
