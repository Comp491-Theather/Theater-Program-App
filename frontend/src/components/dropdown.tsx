import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import { Pressable, ScrollView, ScrollViewInstance, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";

import { fonts, radius, space, ThemeColors } from "../theme";
import { useTheme, useThemedStyles } from "../theme-context";

export type DropdownOption<T> = { label: string; value: T };

type DropdownProps<T> = {
  label: string;
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  // Long lists scroll inside the menu instead of pushing the page down.
  menuHeight?: number;
  error?: boolean;
  style?: StyleProp<ViewStyle>;
};

const ROW_HEIGHT = 44;

// A box showing the current choice. Tap it to open a list underneath,
// tap an option to pick it and close the list.
export function Dropdown<T extends string | number>({
  label,
  value,
  options,
  onChange,
  menuHeight = 240,
  error = false,
  style,
}: DropdownProps<T>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const list = useRef<ScrollViewInstance>(null);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = options[selectedIndex];

  return (
    <View style={[styles.wrap, style]}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? "none"}`}
        accessibilityHint={open ? "Closes the list" : "Opens the list"}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [
          styles.field,
          open && styles.fieldOpen,
          error && styles.fieldError,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.value}>{selected?.label ?? "Choose"}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
      </Pressable>

      {open ? (
        <View style={[styles.menu, { maxHeight: menuHeight }]}>
          <ScrollView
            ref={list}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            // Start with the current choice in view.
            onLayout={() => {
              const y = Math.max(0, selectedIndex * ROW_HEIGHT - menuHeight / 2 + ROW_HEIGHT / 2);
              list.current?.scrollTo({ y, animated: false });
            }}
          >
            {options.map((option, i) => {
              const isSelected = option.value === value;
              return (
                <Pressable
                  key={String(option.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    i > 0 && styles.optionDivider,
                    isSelected && styles.optionSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>{option.label}</Text>
                  {isSelected ? <Ionicons name="checkmark" size={18} color={colors.text} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    wrap: { gap: 6 },
    label: { fontFamily: fonts.medium, fontSize: 13, color: c.textMuted },
    pressed: { opacity: 0.85 },

    field: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.sm,
      paddingHorizontal: 14,
      borderWidth: 1.5,
      borderColor: c.border,
      borderRadius: radius.md,
      backgroundColor: c.card,
    },
    fieldOpen: { borderColor: c.primary },
    fieldError: { borderColor: c.error },
    value: { fontFamily: fonts.medium, fontSize: 15, color: c.text },

    menu: {
      borderWidth: 1.5,
      borderColor: c.border,
      borderRadius: radius.md,
      backgroundColor: c.card,
      overflow: "hidden",
    },
    option: {
      height: ROW_HEIGHT,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 14,
    },
    optionDivider: { borderTopWidth: 1, borderTopColor: c.border },
    optionSelected: { backgroundColor: c.background },
    optionLabel: { fontFamily: fonts.regular, fontSize: 15, color: c.text },
    optionLabelSelected: { fontFamily: fonts.bold },
  });
