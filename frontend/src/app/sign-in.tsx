import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError, describeError } from "../api";
import { useAuth } from "../auth-context";
import { Button } from "../components/button";
import { TextField } from "../components/text-field";
import { fonts, radius, space, ThemeColors } from "../theme";
import { useTheme, useThemedStyles } from "../theme-context";

const MIN_PASSWORD = 8; // the backend's rule: 8+ characters, a capital letter and a number
const MAX_PASSWORD = 128;

type Mode = "signin" | "signup";
type Field = "name" | "email" | "age" | "password" | "form";

// Sign in, or create an account (AUD-38). Opens over the current screen and
// closes itself when done. Pass ?mode=signup to start on Create account.
export default function SignInScreen() {
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const { colors, text } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const auth = useAuth();

  const [mode, setMode] = useState<Mode>(params.mode === "signup" ? "signup" : "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [age, setAge] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState(false);

  const signingUp = mode === "signup";
  const clear = (field: Field) => setErrors((e) => ({ ...e, [field]: undefined, form: undefined }));
  const close = () => (router.canGoBack() ? router.back() : router.replace("/profile"));

  const switchMode = () => {
    setMode(signingUp ? "signin" : "signup");
    setErrors({});
  };

  const validate = (): boolean => {
    const found: Partial<Record<Field, string>> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) found.email = "Enter your email address.";
    if (!password) found.password = "Enter your password.";
    if (signingUp) {
      if (!name.trim()) found.name = "Enter your name.";
      const n = Number(age);
      if (!age.trim() || !Number.isInteger(n) || n < 1 || n > 120) found.age = "Enter your age in years.";
      if (password && !passwordOk(password)) {
        found.password = `Use at least ${MIN_PASSWORD} characters, with a capital letter and a number.`;
      }
    }
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  const submit = async () => {
    if (busy || !validate()) return;
    setBusy(true);
    try {
      if (signingUp) {
        await auth.signUp({ name: name.trim(), email: email.trim(), age: Number(age), password });
      } else {
        await auth.signIn(email, password);
      }
      close();
    } catch (err) {
      if (err instanceof ApiError && err.kind === "unauthorized") {
        setErrors({ form: "That email and password don't match. Check them and try again." });
      } else if (err instanceof ApiError && err.kind === "conflict") {
        setErrors({ email: "An account with this email already exists. Sign in instead." });
      } else if (err instanceof ApiError && err.kind === "invalid") {
        setErrors({ form: err.message });
      } else {
        const { title, message } = describeError(err);
        setErrors({ form: `${title}. ${message}` });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            hitSlop={8}
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <Ionicons name="close" size={22} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={text.title} accessibilityRole="header">
              {signingUp ? "Create your account" : "Welcome back"}
            </Text>
            <Text style={text.secondary}>
              {signingUp
                ? "Save your profile and get auditions picked for your skills."
                : "Sign in to edit your profile and see your picks."}
            </Text>
          </View>

          <View style={styles.form}>
            {signingUp ? (
              <TextField
                label="Name"
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  clear("name");
                }}
                autoComplete="name"
                textContentType="name"
                maxLength={100}
                error={errors.name}
              />
            ) : null}

            <TextField
              label="Email"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                clear("email");
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              maxLength={320}
              error={errors.email}
            />

            {signingUp ? (
              <TextField
                label="Age"
                value={age}
                onChangeText={(v) => {
                  setAge(v.replace(/[^0-9]/g, ""));
                  clear("age");
                }}
                keyboardType="number-pad"
                maxLength={3}
                error={errors.age}
                style={styles.ageField}
              />
            ) : null}

            <View>
              <TextField
                label="Password"
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  clear("password");
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={signingUp ? "new-password" : "current-password"}
                textContentType={signingUp ? "newPassword" : "password"}
                maxLength={MAX_PASSWORD}
                onSubmitEditing={submit}
                returnKeyType="go"
                hint={signingUp && !errors.password ? passwordHint(password) : undefined}
                error={errors.password}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={8}
                style={styles.eye}
              >
                <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color={colors.textMuted} />
              </Pressable>
            </View>

            {errors.form ? (
              <View style={styles.formError} accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle-outline" size={18} color={colors.errorText} />
                <Text style={styles.formErrorText}>{errors.form}</Text>
              </View>
            ) : null}

            <Button
              title={busy ? (signingUp ? "Creating account…" : "Signing in…") : signingUp ? "Create account" : "Sign in"}
              onPress={submit}
              disabled={busy}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={text.secondary}>{signingUp ? "Already have an account?" : "New here?"}</Text>
            <Pressable accessibilityRole="button" onPress={switchMode} hitSlop={8}>
              <Text style={styles.link}>{signingUp ? "Sign in" : "Create an account"}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function passwordOk(pw: string) {
  return pw.length >= MIN_PASSWORD && pw.length <= MAX_PASSWORD && /[A-Z]/.test(pw) && /[0-9]/.test(pw);
}

// "✓ 8+ characters  ✓ capital letter  ○ number"
function passwordHint(pw: string) {
  const mark = (ok: boolean) => (ok ? "✓" : "○");
  return `${mark(pw.length >= MIN_PASSWORD)} ${MIN_PASSWORD}+ characters   ${mark(/[A-Z]/.test(pw))} capital letter   ${mark(/[0-9]/.test(pw))} number`;
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    flex: { flex: 1 },
    pressed: { opacity: 0.8 },
    topBar: { paddingHorizontal: space.lg, paddingTop: space.sm, alignItems: "flex-end" },
    close: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
    },
    page: { padding: space.xl, paddingTop: space.md, gap: space.xl, width: "100%", maxWidth: 480, alignSelf: "center" },
    header: { gap: space.xs },
    form: { gap: space.lg },
    ageField: { maxWidth: 140 },
    eye: { position: "absolute", right: 14, top: 36, height: 28, justifyContent: "center" },
    formError: {
      flexDirection: "row",
      gap: space.sm,
      alignItems: "flex-start",
      padding: space.md,
      borderRadius: radius.md,
      backgroundColor: c.errorSurface,
    },
    formErrorText: { flex: 1, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: c.errorText },
    switchRow: { flexDirection: "row", gap: space.sm, justifyContent: "center", alignItems: "center" },
    link: { fontFamily: fonts.semibold, fontSize: 15, color: c.text, textDecorationLine: "underline" },
  });
