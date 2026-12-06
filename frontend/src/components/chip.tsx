import { Pressable, StyleSheet, Text } from "react-native";

import { fonts, radius, ThemeColors } from "../theme";
import { useThemedStyles } from "../theme-context";

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
};

// A small pill used for filters like genre.
export function Chip({ label, selected = false, onPress, disabled = false }: ChipProps) {
  const styles = useThemedStyles(makeStyles);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[styles.chip, selected && styles.selected, disabled && styles.disabled]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    chip: {
      minHeight: 36,
      paddingHorizontal: 16,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: c.borderStrong,
      justifyContent: "center",
    },
    selected: { backgroundColor: c.text, borderColor: c.text },
    label: { fontFamily: fonts.medium, fontSize: 14, color: c.text },
    selectedLabel: { color: c.background },
    disabled: { opacity: 0.4 },
  });
