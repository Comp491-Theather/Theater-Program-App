// The extra filters behind the "Filters" button on the home screen (AUD-34).
// They run on the events we already loaded, so changing one is instant.

import { EventType, TheaterEvent } from "./types";

const KM_PER_MILE = 1.609;
const DAY_MS = 24 * 60 * 60 * 1000;

export type Cost = "any" | "free" | "paid";
export type When = "any" | "week" | "month";

export type Filters = {
  type: EventType | null; // null = every type
  cost: Cost;
  when: When;
  miles: number | null; // null = any distance
};

export const NO_FILTERS: Filters = { type: null, cost: "any", when: "any", miles: null };

export const TYPE_OPTIONS: { label: string; value: EventType | null }[] = [
  { label: "Any", value: null },
  { label: "Auditions", value: "audition" },
  { label: "Shows", value: "performance" },
  { label: "Workshops", value: "workshop" },
  { label: "Classes", value: "class" },
];

export const COST_OPTIONS: { label: string; value: Cost }[] = [
  { label: "Any", value: "any" },
  { label: "Free", value: "free" },
  { label: "Paid", value: "paid" },
];

export const WHEN_OPTIONS: { label: string; value: When }[] = [
  { label: "Anytime", value: "any" },
  { label: "This week", value: "week" },
  { label: "Next 30 days", value: "month" },
];

export const MILE_OPTIONS: { label: string; value: number | null }[] = [
  { label: "Any", value: null },
  { label: "5 mi", value: 5 },
  { label: "10 mi", value: 10 },
  { label: "25 mi", value: 25 },
  { label: "50 mi", value: 50 },
];

// How many filters are turned on, for the badge on the button.
export function countFilters(f: Filters): number {
  return [f.type !== null, f.cost !== "any", f.when !== "any", f.miles !== null].filter(Boolean).length;
}

// Events that pass every filter that's on.
export function applyFilters(events: TheaterEvent[], f: Filters, now = Date.now()): TheaterEvent[] {
  const days = f.when === "week" ? 7 : f.when === "month" ? 30 : null;

  return events.filter((e) => {
    if (f.type !== null && e.event_type !== f.type) return false;
    if (f.cost === "free" && e.is_paid) return false;
    if (f.cost === "paid" && !e.is_paid) return false;
    if (days !== null && Date.parse(e.starts_at) - now > days * DAY_MS) return false;
    // Without a location we can't tell distance, so the distance filter is skipped.
    if (f.miles !== null && e.distance_km != null && e.distance_km / KM_PER_MILE > f.miles) return false;
    return true;
  });
}
