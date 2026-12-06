import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  applyFilters,
  COST_OPTIONS,
  Filters,
  MILE_OPTIONS,
  NO_FILTERS,
  TYPE_OPTIONS,
  WHEN_OPTIONS,
} from "../filters";
import { fonts, space, ThemeColors } from "../theme";
import { useThemedStyles } from "../theme-context";
import { TheaterEvent } from "../types";
import { BottomSheet } from "./bottom-sheet";
import { Button } from "./button";
import { Chip } from "./chip";

type FilterSheetProps = {
  visible: boolean;
  filters: Filters;
  // Events after search and genre, so the button can say how many will show.
  events: TheaterEvent[];
  hasLocation: boolean;
  onApply: (filters: Filters) => void;
  onClose: () => void;
};

// Changes stay a draft until "Show N events" is tapped.
export function FilterSheet({ visible, filters, events, hasLocation, onApply, onClose }: FilterSheetProps) {
  const styles = useThemedStyles(makeStyles);
  const [draft, setDraft] = useState(filters);

  // Start from the current filters each time the sheet opens.
  useEffect(() => {
    if (visible) setDraft(filters);
  }, [visible, filters]);

  const count = applyFilters(events, draft).length;
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <BottomSheet
      visible={visible}
      title="Filters"
      onClose={onClose}
      footer={
        <>
          <Button title="Clear all" variant="secondary" onPress={() => setDraft(NO_FILTERS)} style={styles.clear} />
          <Button
            title={count === 1 ? "Show 1 event" : `Show ${count} events`}
            onPress={() => onApply(draft)}
            style={styles.apply}
          />
        </>
      }
    >
      <Group label="Type of event">
        {TYPE_OPTIONS.map((o) => (
          <Chip key={o.label} label={o.label} selected={draft.type === o.value} onPress={() => set("type", o.value)} />
        ))}
      </Group>

      <Group label="Cost">
        {COST_OPTIONS.map((o) => (
          <Chip key={o.label} label={o.label} selected={draft.cost === o.value} onPress={() => set("cost", o.value)} />
        ))}
      </Group>

      <Group label="When">
        {WHEN_OPTIONS.map((o) => (
          <Chip key={o.label} label={o.label} selected={draft.when === o.value} onPress={() => set("when", o.value)} />
        ))}
      </Group>

      <Group
        label="Distance"
        hint={hasLocation ? undefined : "Set your location at the top of the Events tab to use this."}
      >
        {MILE_OPTIONS.map((o) => (
          <Chip
            key={o.label}
            label={o.label}
            selected={draft.miles === o.value}
            onPress={() => set("miles", o.value)}
            disabled={!hasLocation && o.value !== null}
          />
        ))}
      </Group>
    </BottomSheet>
  );
}

function Group({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>{children}</View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    group: { gap: space.sm },
    label: { fontFamily: fonts.semibold, fontSize: 15, color: c.text },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    hint: { fontFamily: fonts.regular, fontSize: 13, color: c.textMuted },
    clear: { flex: 1 },
    apply: { flex: 2 },
  });
