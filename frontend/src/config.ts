import Constants from "expo-constants";
import { Platform } from "react-native";

// Where the backend lives.
//
// In the browser the backend is on this same computer (localhost). On a phone
// running Expo Go, "localhost" would mean the phone itself, so we use the
// laptop address Expo is already connected to instead.
function findApiUrl(): string {
  if (Platform.OS === "web") return "http://localhost:8000";
  const host = Constants.expoConfig?.hostUri?.split(":")[0] ?? "localhost";
  return `http://${host}:8000`;
}

export const API_URL = findApiUrl();

// Give up on a request after this long, so the app never hangs forever.
export const REQUEST_TIMEOUT_MS = 10_000;

// There's no login yet, so the Profile tab uses the sample user (John Doe).
// When login is ready (AUD-9), replace this with the signed-in user's id.
export const CURRENT_USER_ID = 1;

// The backend rejects photos bigger than this (AUD-51).
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
