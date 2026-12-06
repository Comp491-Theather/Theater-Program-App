// Where the home screen looks for events (AUD-30).
//
// "gps": the phone's location, asked for each time the list loads.
// "manual": a city or ZIP the person picked. Saved on the device, so they
//           aren't asked again, and used instead of GPS until they change it.
// null:    no location, so every event shows with no distances.

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";

export type AppLocation = {
  source: "gps" | "manual";
  lat: number;
  lon: number;
  label: string | null; // "Glendale, CA"; null while we're still looking it up
};

const KEY = "theater-app/location";

export async function loadSavedLocation(): Promise<AppLocation | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AppLocation) : null;
  } catch {
    return null;
  }
}

// Save a picked city, or pass null to go back to using GPS.
export async function saveLocation(location: AppLocation | null): Promise<void> {
  try {
    if (location) await AsyncStorage.setItem(KEY, JSON.stringify(location));
    else await AsyncStorage.removeItem(KEY);
  } catch {
    // Not saved. It still works for this visit.
  }
}

export type GpsResult = { ok: true; location: AppLocation } | { ok: false; reason: "denied" | "failed" };

// Ask for the phone's location. `prompt` = false only checks, never shows the permission popup.
export async function getGpsLocation(prompt = true): Promise<GpsResult> {
  try {
    const { status } = prompt
      ? await Location.requestForegroundPermissionsAsync()
      : await Location.getForegroundPermissionsAsync();
    if (status !== "granted") return { ok: false, reason: "denied" };

    const pos = await Location.getCurrentPositionAsync();
    return {
      ok: true,
      location: { source: "gps", lat: pos.coords.latitude, lon: pos.coords.longitude, label: null },
    };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

// "Glendale, CA" for some coordinates, or null. Works on phones only.
export async function cityName(lat: number, lon: number): Promise<string | null> {
  try {
    const [p] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
    if (!p?.city) return null;
    return p.region ? `${p.city}, ${shortState(p.region)}` : p.city;
  } catch {
    return null;
  }
}

function shortState(region: string) {
  return region === "California" ? "CA" : region;
}
