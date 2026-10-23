import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { radius, ThemeColors } from "../theme";
import { useThemedStyles } from "../theme-context";

type SkeletonCardProps = {
  // Lower numbers make cards further down the list fainter.
  fade?: number;
};

// A placeholder in the shape of an EventCard, shown while events load.
// It gently pulses so the screen doesn't look frozen.
export function SkeletonCard({ fade = 1 }: SkeletonCardProps) {
  const styles = useThemedStyles(makeStyles);
  const pulse = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.6, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.card, { opacity: Animated.multiply(pulse, fade) }]}
    >
      <View style={styles.stub} />
      <View style={styles.body}>
        <View style={[styles.bar, { width: 68, height: 18, borderRadius: 9 }]} />
        <View style={[styles.bar, styles.strong, { width: "85%", height: 16 }]} />
        <View style={[styles.bar, { width: "65%" }]} />
        <View style={[styles.bar, { width: "40%" }]} />
      </View>
    </Animated.View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.card,
      overflow: "hidden",
    },
    stub: { width: 76, height: 112, backgroundColor: c.skeletonStub },
    body: { flex: 1, padding: 14, gap: 10 },
    bar: { height: 12, borderRadius: 6, backgroundColor: c.skeleton },
    strong: { backgroundColor: c.skeletonStrong, borderRadius: 8 },
  });
