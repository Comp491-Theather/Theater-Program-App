import { Pressable, StyleSheet, Text } from "react-native";

import { colors, fonts, radius } from "../theme";

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
};

// A small pill used for filters like genre.
export function Chip({ label, selected = false, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.selected]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 36,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: "center",
  },
  selected: { backgroundColor: colors.text, borderColor: colors.text },
  label: { fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  selectedLabel: { color: colors.background },
});
