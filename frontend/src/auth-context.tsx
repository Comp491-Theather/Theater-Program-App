// Who's signed in (AUD-38). Wraps the app, so any screen can call useAuth().
//
// The sign-in token is saved in the phone's secure storage (Keychain on
// iPhone, Keystore on Android). The browser has no secure storage, so the web
// version falls back to regular storage.

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";

import { signIn as apiSignIn, signOut as apiSignOut, signUp as apiSignUp } from "./api";
import { NewAccount } from "./types";

const KEY = "theater-app.session";

type StoredSession = { userId: number; token: string; expiresAt: number };

type Auth = {
  ready: boolean; // false until the saved sign-in has been read
  userId: number | null;
  token: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (account: NewAccount) => Promise<void>;
  signOut: () => Promise<void>;
  // Call when the server says the sign-in is no longer valid (401).
  forget: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

async function load(): Promise<StoredSession | null> {
  try {
    const raw = Platform.OS === "web" ? await AsyncStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    const saved = raw ? (JSON.parse(raw) as StoredSession) : null;
    return saved && saved.expiresAt > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

async function save(session: StoredSession | null) {
  try {
    if (Platform.OS === "web") {
      if (session) await AsyncStorage.setItem(KEY, JSON.stringify(session));
      else await AsyncStorage.removeItem(KEY);
    } else if (session) {
      await SecureStore.setItemAsync(KEY, JSON.stringify(session));
    } else {
      await SecureStore.deleteItemAsync(KEY);
    }
  } catch {
    // Not saved. Still signed in until the app closes.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<StoredSession | null>(null);

  useEffect(() => {
    load().then((saved) => {
      setSession(saved);
      setReady(true);
    });
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await apiSignIn(email.trim(), password);
    const next = { userId: result.user_id, token: result.access_token, expiresAt: Date.now() + result.expires_in * 1000 };
    await save(next);
    setSession(next);
  }, []);

  // Create the account, then sign straight in.
  const signUp = useCallback(
    async (account: NewAccount) => {
      await apiSignUp(account);
      await signIn(account.email, account.password);
    },
    [signIn],
  );

  const forget = useCallback(async () => {
    await save(null);
    setSession(null);
  }, []);

  const signOut = useCallback(async () => {
    const token = session?.token;
    await forget();
    if (token) apiSignOut(token).catch(() => {}); // fine if this fails; the token is gone here anyway
  }, [session, forget]);

  const value = useMemo<Auth>(
    () => ({
      ready,
      userId: session?.userId ?? null,
      token: session?.token ?? null,
      signIn,
      signUp,
      signOut,
      forget,
    }),
    [ready, session, signIn, signUp, signOut, forget],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside <AuthProvider>");
  return auth;
}
