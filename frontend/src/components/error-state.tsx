import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, radius, space, ThemeColors } from "../theme";
import { useThemedStyles } from "../theme-context";

type ErrorStateProps = {
  title: string;
  message: string;
  onRetry?: () => void;
  // Button text. Defaults to "Try again".
  retryLabel?: string;
};

// The error color is reserved for errors, so this is the only component that uses it.
export function ErrorState({ title, message, onRetry, retryLabel = "Try again" }: ErrorStateProps) {
  const styles = useThemedStyles(makeStyles);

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
          <Text style={styles.buttonLabel}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    box: {
      backgroundColor: c.errorSurface,
      borderWidth: 1.5,
      borderColor: c.error,
      borderRadius: radius.panel,
      padding: space.lg,
      gap: 10,
    },
    title: { fontFamily: fonts.bold, fontSize: 16, color: c.errorText },
    message: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: c.text },
    button: {
      alignSelf: "flex-start",
      minHeight: 46,
      paddingHorizontal: 22,
      borderRadius: radius.md,
      backgroundColor: c.error,
      justifyContent: "center",
    },
    pressed: { opacity: 0.85 },
    buttonLabel: { fontFamily: fonts.semibold, fontSize: 15, color: c.onError },
  });
