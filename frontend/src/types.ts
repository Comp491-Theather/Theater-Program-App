// What the backend sends for each event (see EventOut in backend/main.py).
export type TheaterEvent = {
  id: string;
  title: string;
  description: string | null;
  event_type: "audition" | "performance" | "workshop" | "class";
  genre: "comedy" | "drama" | "musical" | "other" | null;
  starts_at: string;
  venue_name: string | null;
  lat: number;
  lon: number;
  is_paid: boolean;
  created_at: string;
  distance_km: number | null;
};
