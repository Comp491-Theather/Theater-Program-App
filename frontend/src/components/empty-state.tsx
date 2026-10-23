import { StyleSheet, Text, View } from "react-native";

import { fonts, radius, space, ThemeColors } from "../theme";
import { useThemedStyles } from "../theme-context";
import { Button } from "./button";

type EmptyStateProps = {
  title: string;
  message: string;
  // Optional button, e.g. "Show events farther away".
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ title, message, actionLabel, onAction }: EmptyStateProps) {
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.box}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    box: {
      backgroundColor: c.card,
      borderRadius: radius.panel,
      paddingVertical: 26,
      paddingHorizontal: 20,
      alignItems: "center",
      gap: space.md,
    },
    title: { fontFamily: fonts.extrabold, fontSize: 22, color: c.text, textAlign: "center" },
    message: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: c.textMuted, textAlign: "center" },
  });
