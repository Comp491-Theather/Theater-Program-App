import { Pressable, StyleProp, StyleSheet, Text, ViewStyle } from "react-native";

import { fonts, radius, ThemeColors } from "../theme";
import { useThemedStyles } from "../theme-context";

type ButtonProps = {
  title: string;
  onPress?: () => void;
  // "primary" is the one main action on a screen (primary color).
  // "secondary" is everything else (outlined).
  variant?: "primary" | "secondary";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = "primary", disabled = false, style }: ButtonProps) {
  const styles = useThemedStyles(makeStyles);
  const primary = variant === "primary";

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        primary ? styles.primary : styles.secondary,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.label, primary ? styles.primaryLabel : styles.secondaryLabel, disabled && styles.disabledLabel]}>
        {title}
      </Text>
    </Pressable>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    base: {
      minHeight: 46,
      paddingHorizontal: 22,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    primary: { backgroundColor: c.primary },
    secondary: { borderWidth: 1.5, borderColor: c.borderStrong },
    disabled: { backgroundColor: c.card, borderWidth: 0 },
    pressed: { opacity: 0.85 },

    label: { fontFamily: fonts.semibold, fontSize: 15 },
    primaryLabel: { color: c.onPrimary },
    secondaryLabel: { color: c.text },
    disabledLabel: { color: c.textDisabled },
  });
