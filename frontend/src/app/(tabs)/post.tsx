import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmptyState } from "../../components/empty-state";
import { space, ThemeColors } from "../../theme";
import { useTheme, useThemedStyles } from "../../theme-context";

// Placeholder until the PostEvent form is built.
export default function PostScreen() {
  const { text } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.page}>
        <Text style={text.title}>Post an event</Text>
        <EmptyState
          title="Coming soon"
          message="You'll be able to post auditions, shows, workshops and classes here."
        />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    page: { padding: space.xl, paddingTop: space.lg, gap: space.lg, width: "100%", maxWidth: 600, alignSelf: "center" },
  });
