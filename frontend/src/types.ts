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
  email?: string;
  age?: number;
  skills: string[];
  interests: string[];
  home_location: string | null;
  avatar_url?: string | null; // profile picture
};

// Only include the fields you want to change.
export type UserProfileUpdate = {
  avatar_url?: string | null; // a link from uploadImage(), or null to remove
  name?: string;
  skills?: string[];
  interests?: string[];
  home_location?: string | null;
};

// One audition role (from GET /events/{id} and recommendations).
export type AuditionRole = {
  id: number; // send as audition_id to POST /applications
  role: string;
  role_type: string | null;
  required_skills: string[];
  application_deadline: string | null; // "2026-12-26"
};

// One pick on the For you screen (GET /users/{id}/recommendations).
export type Recommendation = {
  event: TheaterEvent;
  role: AuditionRole | null; // the role you match best
  match_level: "strong" | "partial" | "general";
  matched_skills: string[];
  reason: string; // why it fits you, written by AI when available
};

export type Recommendations = {
  recommendations: Recommendation[];
  reason_source: "ai" | "basic";
  profile_incomplete: boolean; // no skills on the profile yet
};

// Creating an account (POST /users/profile).
export type NewAccount = {
  name: string;
  email: string;
  password: string; // 15 to 128 characters
  age: number;
  home_location?: string | null;
  skills?: string[];
  interests?: string[];
};

// What signing in returns (POST /auth/login).
export type Session = {
  user_id: number;
  access_token: string;
  token_type: "bearer";
  expires_in: number; // seconds
};

