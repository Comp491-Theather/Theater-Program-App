import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

import { fonts, ThemeColors } from "../theme";
import { useThemedStyles } from "../theme-context";

type AvatarProps = {
  name: string;
  url?: string | null; // a profile picture; without one we show initials
  size?: number;
};

// A round profile picture, or the person's initials on the accent color.
export function Avatar({ name, url, size = 64 }: AvatarProps) {
  const styles = useThemedStyles(makeStyles);
  const round = { width: size, height: size, borderRadius: size / 2 };

  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={[styles.image, round]}
        contentFit="cover"
        transition={150}
        accessibilityLabel={`Profile picture of ${name}`}
      />
    );
  }
  return (
    <View style={[styles.initialsBox, round]} accessibilityLabel={`${name}, no profile picture`}>
      <Text style={[styles.initials, { fontSize: size * 0.375 }]}>{initials(name)}</Text>
    </View>
  );
}

// "John Doe" -> "JD"
export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    image: { backgroundColor: c.skeleton },
    initialsBox: { alignItems: "center", justifyContent: "center", backgroundColor: c.accent },
    initials: { fontFamily: fonts.extrabold, color: c.onAccent },
  });
