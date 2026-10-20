import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts, radius, space } from "../theme";

type ErrorStateProps = {
  title: string;
  message: string;
  onRetry?: () => void;
};

// Cherry red is reserved for errors, so this is the only component that uses it.
export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonLabel}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.errorSurface,
    borderWidth: 1.5,
    borderColor: colors.error,
    borderRadius: radius.panel,
    padding: space.lg,
    gap: 10,
  },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.errorText },
  message: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.text },
  button: {
    alignSelf: "flex-start",
    minHeight: 46,
    paddingHorizontal: 22,
    borderRadius: radius.md,
    backgroundColor: colors.error,
    justifyContent: "center",
  },
  pressed: { opacity: 0.85 },
  buttonLabel: { fontFamily: fonts.semibold, fontSize: 15, color: "#FFFFFF" },
});
