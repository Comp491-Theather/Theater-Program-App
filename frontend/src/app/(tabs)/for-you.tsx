import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { describeError, getRecommendations } from "../../api";
import { useAuth } from "../../auth-context";
import { Button } from "../../components/button";
import { EmptyState } from "../../components/empty-state";
import { ErrorState } from "../../components/error-state";
import { RecommendationCard } from "../../components/recommendation-card";
import { SkeletonCard } from "../../components/skeleton-card";
import { getGpsLocation, loadSavedLocation } from "../../saved-location";
import { fonts, radius, space, ThemeColors } from "../../theme";
import { useTheme, useThemedStyles } from "../../theme-context";
import { Recommendations } from "../../types";

// The For you tab (AUD-40): auditions that match your profile, best first,
// each with a short reason. The backend ranks them; AI writes the reasons.
export default function ForYouScreen() {
  const { colors, text } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { userId } = useAuth();

  const [data, setData] = useState<Recommendations | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadedOnce = useRef<number | null | undefined>(undefined);

  const load = useCallback(async () => {
    setError(null);
    if (userId === null) return;
    try {
      // Same place as the Events tab: a picked city, else GPS if already allowed.
      // Never pops up a permission request here.
      const saved = await loadSavedLocation();
      const gps = saved ? null : await getGpsLocation(false);
      const where = saved ?? (gps?.ok ? gps.location : null);
      setData(await getRecommendations(userId, where ? { lat: where.lat, lon: where.lon } : undefined));
    } catch (err) {
      setError(err);
    }
  }, [userId]);

  // Refresh each time the tab opens, since the profile may have changed.
  useFocusEffect(
    useCallback(() => {
      if (loadedOnce.current !== userId) {
        loadedOnce.current = userId; // someone new signed in: start fresh
        setData(null);
      }
      load();
    }, [load, userId]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const picks = data?.recommendations ?? [];
  const ai = data?.reason_source === "ai";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.page}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textMuted} />}
      >
        <View style={styles.header}>
          <Text style={text.title}>For you</Text>
          <Text style={text.secondary}>Auditions picked for your skills and interests.</Text>
        </View>

        {userId === null ? (
          <View style={styles.prompt}>
            <View style={styles.promptText}>
              <Text style={styles.promptTitle}>Sign in to see your picks</Text>
              <Text style={styles.promptBody}>
                Create a free profile with your skills, and AI will pick the auditions that fit you best.
              </Text>
            </View>
            <Button title="Create account" onPress={() => router.push({ pathname: "/sign-in", params: { mode: "signup" } })} />
            <Button title="Sign in" variant="secondary" onPress={() => router.push("/sign-in")} />
          </View>
        ) : error && !data ? (
          <ErrorState {...describeError(error)} onRetry={load} />
        ) : !data ? (
          <View style={styles.list}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : (
          <>
            {data.profile_incomplete ? (
              <View style={styles.prompt}>
                <View style={styles.promptText}>
                  <Text style={styles.promptTitle}>Get better picks</Text>
                  <Text style={styles.promptBody}>
                    Add your skills, like singing or dancing, and we'll match you with roles that need them.
                  </Text>
                </View>
                <Button title="Add skills" onPress={() => router.push("/profile")} />
              </View>
            ) : null}

            {picks.length === 0 ? (
              <EmptyState
                title="No open auditions right now"
                message="Check back soon. New auditions show up here as they're posted."
                actionLabel="Browse all events"
                onAction={() => router.push("/")}
              />
            ) : (
              <View style={styles.list}>
                {picks.map((pick) => (
                  <RecommendationCard
                    key={pick.event.id}
                    pick={pick}
                    aiWritten={ai}
                    onPress={() =>
                      router.push({
                        pathname: "/event/[id]",
                        params: { id: String(pick.event.id), distance_km: pick.event.distance_km ?? undefined },
                      })
                    }
                  />
                ))}
              </View>
            )}

            {picks.length > 0 ? (
              <View style={styles.note}>
                <Ionicons name={ai ? "sparkles-outline" : "information-circle-outline"} size={14} color={colors.textMuted} />
                <Text style={styles.noteText}>
                  {ai
                    ? "Reasons are written by AI from your profile. Check each listing for the full details."
                    : "Picked by matching your profile to each role's skills."}
                </Text>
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
    list: { gap: space.xl },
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
    note: { flexDirection: "row", gap: 6, alignItems: "flex-start" },
    noteText: { flex: 1, fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: c.textMuted },
  });
