// Search ranking and "try this instead" suggestions for the events list.
// Kept separate from the screen so the rules are easy to read and change.

import { Genre, TheaterEvent } from "./types";

// Points for where a search word matches. Higher = more relevant.
const SCORE = {
  titleStart: 100, // "into" -> "Into the Woods"
  titleWord: 80, // "woods" -> "Into the Woods"
  titleAnywhere: 60, // "ood" -> "Into the Woods"
  eventType: 50, // "audition" -> any audition
  genre: 40, // "musical" -> any musical
  venueWord: 30, // "lyric" -> "Lyric Hall"
  venueAnywhere: 20,
  description: 10,
};

const words = (text: string) => text.toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);

// "audition" matches "auditions", and "auditions" matches "audition".
function sameWord(word: string, term: string) {
  return word.startsWith(term) || (term.startsWith(word) && term.length - word.length <= 1);
}

// How well one search word matches one event. 0 = no match.
function termScore(event: TheaterEvent, term: string): number {
  const title = event.title.toLowerCase();
  const venue = (event.venue_name ?? "").toLowerCase();

  if (title.startsWith(term)) return SCORE.titleStart;
  if (words(title).some((w) => w.startsWith(term))) return SCORE.titleWord;
  if (title.includes(term)) return SCORE.titleAnywhere;
  if (sameWord(event.event_type, term)) return SCORE.eventType;
  if (event.genre && sameWord(event.genre, term)) return SCORE.genre;
  if (words(venue).some((w) => w.startsWith(term))) return SCORE.venueWord;
  if (venue.includes(term)) return SCORE.venueAnywhere;
  if ((event.description ?? "").toLowerCase().includes(term)) return SCORE.description;
  return 0;
}

// Events matching the search, best match first. Every word typed has to
// match something ("musical hollywood" needs both). Ties go to the sooner event.
export function rankEvents(events: TheaterEvent[], query: string): TheaterEvent[] {
  const terms = words(query);
  if (terms.length === 0) return events;

  return events
    .map((event) => {
      const scores = terms.map((term) => termScore(event, term));
      const score = scores.includes(0) ? 0 : scores.reduce((a, b) => a + b, 0);
      return { event, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || Date.parse(a.event.starts_at) - Date.parse(b.event.starts_at))
    .map((r) => r.event);
}

export type Suggestion =
  | { label: string; kind: "genre"; genre: Genre | null } // pick a genre (null = all genres)
  | { label: string; kind: "search"; query: string }; // search for this instead

// When nothing matches: categories that DO have events, most events first.
export function suggestCategories(events: TheaterEvent[], query: string, genre: Genre | null): Suggestion[] {
  const suggestions: Suggestion[] = [];

  // If a genre filter is hiding matches, offer to drop it.
  if (genre !== null && query.trim() !== "" && rankEvents(events, query).length > 0) {
    suggestions.push({ label: "All genres", kind: "genre", genre: null });
  }

  const auditions = events.filter((e) => e.event_type === "audition").length;
  if (auditions > 0) suggestions.push({ label: "Auditions", kind: "search", query: "audition" });

  const counts = new Map<Genre, number>();
  for (const e of events) if (e.genre && e.genre !== "other") counts.set(e.genre, (counts.get(e.genre) ?? 0) + 1);
  [...counts.entries()]
    .filter(([g]) => g !== genre)
    .sort((a, b) => b[1] - a[1])
    .forEach(([g]) => suggestions.push({ label: g.charAt(0).toUpperCase() + g.slice(1), kind: "genre", genre: g }));

  return suggestions.slice(0, 4);
}
