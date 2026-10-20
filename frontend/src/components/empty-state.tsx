import { StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius, space } from "../theme";
import { Button } from "./button";

type EmptyStateProps = {
  title: string;
  message: string;
  // Optional button, e.g. "Show events farther away".
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ title, message, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.card,
    borderRadius: radius.panel,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: "center",
    gap: space.md,
  },
  title: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.text, textAlign: "center" },
  message: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.textMuted, textAlign: "center" },
});
