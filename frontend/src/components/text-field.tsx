import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useState } from "react";
import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";

import { fonts, radius, ThemeColors } from "../theme";
import { useTheme, useThemedStyles } from "../theme-context";

type TextFieldProps = TextInputProps & {
  label: string;
  // Hide the label on screen (it's still read out by screen readers).
  hideLabel?: boolean;
  // Optional icon inside the box, e.g. "search".
  icon?: ComponentProps<typeof Ionicons>["name"];
  // Small text under the box, e.g. "Like 7:30 PM".
  hint?: string;
  // Shown in the error color under the box, and outlines the box.
  error?: string | null;
};

// A text box with a label. Accepts everything a normal TextInput
// does (value, onChangeText, placeholder, ...).
export function TextField({
  label,
  hideLabel = false,
  icon,
  hint,
  error,
  style,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      {hideLabel ? null : <Text style={styles.label}>{label}</Text>}
      <View>
        {icon ? <Ionicons name={icon} size={18} color={colors.textDisabled} style={styles.icon} /> : null}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors.textDisabled}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            icon ? styles.withIcon : null,
            rest.multiline ? styles.multiline : null,
            focused && styles.focused,
            error ? styles.invalid : null,
            style,
          ]}
        />
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    wrap: { gap: 6 },
    label: { fontFamily: fonts.medium, fontSize: 13, color: c.textMuted },
    icon: { position: "absolute", left: 14, top: 15, zIndex: 1 },
    input: {
      minHeight: 48,
      paddingHorizontal: 14,
      borderWidth: 1.5,
      borderColor: c.border,
      borderRadius: radius.md,
      backgroundColor: c.card,
      fontFamily: fonts.regular,
      fontSize: 15,
      color: c.text,
    },
    withIcon: { paddingLeft: 42 },
    focused: { borderColor: c.primary },
    multiline: { minHeight: 110, paddingTop: 12, paddingBottom: 12, textAlignVertical: "top" },
    invalid: { borderColor: c.error },
    hint: { fontFamily: fonts.regular, fontSize: 13, color: c.textMuted },
    error: { fontFamily: fonts.medium, fontSize: 13, color: c.errorText },
  });
