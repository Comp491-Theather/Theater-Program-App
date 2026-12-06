// Address search for the post form.
//
// Uses Photon, a free address search built on OpenStreetMap data
// (https://photon.komoot.io). It needs no key and works on phones and in
// the browser. It's a shared public server, so we only search after the
// person stops typing for a moment, never on every key press.
//
// On a phone, if Photon can't be reached, we fall back to the phone's own
// address lookup (expo-location). That one doesn't work in the browser.

import * as Location from "expo-location";
import { Platform } from "react-native";

const PHOTON_URL = "https://photon.komoot.io/api/";
const TIMEOUT_MS = 6_000;

// Results lean toward here when we don't know where the person is.
const LOS_ANGELES = { lat: 34.05, lon: -118.24 };

export type Place = {
  title: string; // "6340 Santa Fe Ave" or "Pantages Theatre"
  subtitle: string; // "Huntington Park, CA 90255"
  name: string | null; // the place's own name, if it has one (e.g. a theater)
  city: string | null; // "Glendale"
  state: string | null; // "CA"
  lat: number;
  lon: number;
};

type PhotonFeature = {
  geometry: { coordinates: [number, number] }; // [lon, lat]
  properties: {
    name?: string;
    housenumber?: string;
    street?: string;
    city?: string;
    district?: string;
    county?: string;
    state?: string;
    postcode?: string;
    countrycode?: string;
  };
};

const STATE_CODES: Record<string, string> = {
  California: "CA", Nevada: "NV", Arizona: "AZ", Oregon: "OR", Washington: "WA", "New York": "NY",
  Texas: "TX", Florida: "FL", Illinois: "IL", Connecticut: "CT", Massachusetts: "MA", "New Jersey": "NJ",
};

function toPlace(f: PhotonFeature): Place {
  const p = f.properties;
  const street = [p.housenumber, p.street].filter(Boolean).join(" ");
  const city = p.city ?? p.district ?? p.county;
  const state = p.state ? (STATE_CODES[p.state] ?? p.state) : undefined;
  const region = [state, p.postcode].filter(Boolean).join(" ");
  const placeName = p.name && p.name !== street ? p.name : null;

  return {
    title: placeName ?? (street || city || "Unnamed place"),
    subtitle: [placeName ? street : null, city, region].filter(Boolean).join(", "),
    name: placeName,
    // A search for a city returns the city itself, named in "name".
    city: !street && !p.city && p.name ? p.name : (p.city ?? p.district ?? null),
    state: state ?? null,
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
  };
}

// Up to `limit` places matching what was typed, closest to `near` first.
export async function searchPlaces(
  query: string,
  near: { lat: number; lon: number } | null = null,
  limit = 5,
): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const bias = near ?? LOS_ANGELES;

  try {
    const params = `q=${encodeURIComponent(q)}&limit=${limit}&lang=en&lat=${bias.lat}&lon=${bias.lon}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const response = await fetch(`${PHOTON_URL}?${params}`, { signal: controller.signal }).finally(() =>
      clearTimeout(timer),
    );
    if (!response.ok) throw new Error(`Photon ${response.status}`);
    const body = (await response.json()) as { features?: PhotonFeature[] };

    // Drop duplicates, e.g. the same street listed twice.
    const seen = new Set<string>();
    return (body.features ?? []).map(toPlace).filter((place) => {
      const key = `${place.title}|${place.subtitle}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  } catch {
    return phoneLookup(q);
  }
}

// The phone's built-in lookup. Gives coordinates only, no list of matches.
async function phoneLookup(query: string): Promise<Place[]> {
  if (Platform.OS === "web") return [];
  try {
    const [first] = await Location.geocodeAsync(query);
    return first
      ? [{ title: query, subtitle: "", name: null, city: null, state: null, lat: first.latitude, lon: first.longitude }]
      : [];
  } catch {
    return [];
  }
}
