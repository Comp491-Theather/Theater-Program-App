// Shapes of the data the backend sends and receives.
// Keep these in sync with the models in backend/main.py and backend/Models/.

export type EventType = "audition" | "performance" | "workshop" | "class";
export type Genre = "comedy" | "drama" | "musical" | "other";

// An event as the backend sends it (EventOut in backend/main.py).
export type TheaterEvent = {
  id: number;
  title: string;
  description: string | null;
  event_type: EventType;
  genre: Genre | null;
  starts_at: string; // ISO date and time
  venue_name: string | null;
  lat: number;
  lon: number;
  is_paid: boolean;
  image_url: string | null; // photo on Cloudinary, if the poster added one
  created_at: string;
  distance_km: number | null; // only set when you send your location
};

// Optional search, filter and location options for listing events.
export type EventQuery = {
  q?: string;
  genre?: Genre;
  is_paid?: boolean;
  lat?: number;
  lon?: number;
  radius_km?: number;
};

// What you send to create an event (EventIn in backend/main.py).
export type NewEvent = {
  title: string;
  description?: string | null;
  event_type: EventType;
  genre?: Genre | null;
  starts_at: string; // ISO date and time, including the timezone
  venue_name?: string | null;
  lat: number;
  lon: number;
  is_paid?: boolean;
  image_url?: string | null; // from uploadImage()
};

// A user's profile (backend/Models/user.py).
export type UserProfile = {
  id: number;
  name: string;
  skills: string[];
  interests: string[];
  home_location: string | null;
};

// Only include the fields you want to change.
export type UserProfileUpdate = {
  name?: string;
  skills?: string[];
  interests?: string[];
  home_location?: string | null;
};
