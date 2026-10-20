import { Pressable, StyleProp, StyleSheet, Text, ViewStyle } from "react-native";

import { colors, fonts, radius } from "../theme";

type ButtonProps = {
  title: string;
  onPress?: () => void;
  // "primary" is the one main action on a screen (yellow).
  // "secondary" is everything else (outlined).
  variant?: "primary" | "secondary";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = "primary", disabled = false, style }: ButtonProps) {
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

const styles = StyleSheet.create({
  base: {
    minHeight: 46,
    paddingHorizontal: 22,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: { backgroundColor: colors.bulb },
  secondary: { borderWidth: 1.5, borderColor: colors.borderStrong },
  disabled: { backgroundColor: colors.card, borderWidth: 0 },
  pressed: { opacity: 0.85 },

  label: { fontFamily: fonts.semibold, fontSize: 15 },
  primaryLabel: { color: colors.onBulb },
  secondaryLabel: { color: colors.text },
  disabledLabel: { color: colors.textDisabled },
});
