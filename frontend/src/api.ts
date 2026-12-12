// Every call the app makes to the backend goes through this file.
//
// Screens call the functions at the bottom (getEvents, createEvent, ...) and
// never use fetch directly. That way the backend address, timeouts and error
// handling live in one place, and every screen handles problems the same way.

import { API_URL, REQUEST_TIMEOUT_MS } from "./config";
import {
  EventQuery,
  NewAccount,
  NewEvent,
  Recommendations,
  Session,
  TheaterEvent,
  UserProfile,
  UserProfileUpdate,
} from "./types";

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

// What kind of problem happened. Screens use this to decide what to show.
export type ApiErrorKind =
  | "offline" // couldn't reach the server at all
  | "timeout" // the server took too long
  | "not_found" // 404: the thing doesn't exist
  | "invalid" // 400/413/422: the server rejected what we sent
  | "unauthorized" // 401/403: not signed in, sign-in expired, or not your account
  | "conflict" // 409: e.g. an account with that email already exists
  | "server" // 500s: something broke on the backend
  | "unknown";

export class ApiError extends Error {
  kind: ApiErrorKind;
  status: number | null; // HTTP status code, if we got a response

  constructor(kind: ApiErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

// Turns any error into a short title and message for an ErrorState.
export function describeError(error: unknown): { title: string; message: string } {
  const kind = error instanceof ApiError ? error.kind : "unknown";

  switch (kind) {
    case "offline":
      return {
        title: "Can't reach the server",
        message: "Check your connection, and make sure the backend is running. Then try again.",
      };
    case "timeout":
      return {
        title: "This is taking too long",
        message: "The server didn't answer in time. Try again in a moment.",
      };
    case "not_found":
      return {
        title: "Not found",
        message: "This may have been removed. Go back and try again.",
      };
    case "invalid":
      return {
        title: "Something needs fixing",
        // The backend's own explanation, e.g. "An event cannot start in the past."
        message: (error as ApiError).message,
      };
    case "unauthorized":
      return {
        title: "Please sign in",
        message: "You need to be signed in to do that. If you were, your sign-in may have expired.",
      };
    case "conflict":
      return { title: "Already exists", message: (error as ApiError).message };
    case "server":
      return {
        title: "Something went wrong on our end",
        message: "The server had a problem. Try again in a moment.",
      };
    default:
      return {
        title: "Something went wrong",
        message: "Try again in a moment.",
      };
  }
}

// FastAPI sends errors as {"detail": "text"} or, for invalid input,
// {"detail": [{"loc": [..., "title"], "msg": "..."}]}. Pull out readable text.
function readDetail(body: unknown): string | null {
  if (!body || typeof body !== "object" || !("detail" in body)) return null;
  const detail = (body as { detail: unknown }).detail;

  if (typeof detail === "string") return detail;

  if (Array.isArray(detail)) {
    const lines = detail
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const { loc, msg } = item as { loc?: unknown[]; msg?: string };
        const field = Array.isArray(loc) ? loc[loc.length - 1] : null;
        if (!msg) return null;
        return typeof field === "string" ? `${field.replace(/_/g, " ")}: ${msg}` : msg;
      })
      .filter(Boolean);
    return lines.length > 0 ? lines.join("\n") : null;
  }

  return null;
}

function kindForStatus(status: number): ApiErrorKind {
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 409) return "conflict";
  if (status === 404) return "not_found";
  if (status === 400 || status === 413 || status === 422) return "invalid"; // 413 = photo too big
  if (status >= 500) return "server";
  return "unknown";
}

// ---------------------------------------------------------------------------
// The one function that actually talks to the server
// ---------------------------------------------------------------------------

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  query?: Record<string, string | number | boolean | undefined | null>;
  json?: unknown; // sent as JSON
  form?: FormData; // sent as a file upload
  token?: string | null; // sign-in token, sent as "Authorization: Bearer ..."
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", query, json, form, token } = options;

  // Build the URL, skipping empty query values.
  const params = Object.entries(query ?? {})
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");
  const url = `${API_URL}${path}${params ? `?${params}` : ""}`;

  // Cancel the request if it takes longer than REQUEST_TIMEOUT_MS.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      signal: controller.signal,
      headers: {
        ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: json !== undefined ? JSON.stringify(json) : form,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError("timeout", "The server took too long to answer.");
    }
    throw new ApiError("offline", `Couldn't reach the server at ${API_URL}.`);
  } finally {
    clearTimeout(timer);
  }

  // Read the body once. Some responses have none.
  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const message = readDetail(body) ?? `The server returned an error (${response.status}).`;
    throw new ApiError(kindForStatus(response.status), message, response.status);
  }

  return body as T;
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

// List upcoming events. Pass lat/lon to get distances, nearest first.
export function getEvents(query: EventQuery = {}): Promise<TheaterEvent[]> {
  return request<TheaterEvent[]>("/events", { query });
}

// One event, for the event detail screen.
export function getEvent(id: number): Promise<TheaterEvent> {
  return request<TheaterEvent>(`/events/${id}`);
}

// Create an event, for the post event form.
export function createEvent(event: NewEvent): Promise<TheaterEvent> {
  return request<TheaterEvent>("/events", { method: "POST", json: event });
}

// ---------------------------------------------------------------------------
// Profiles
// ---------------------------------------------------------------------------

export function getProfile(userId: number): Promise<UserProfile> {
  return request<UserProfile>(`/users/${userId}/profile`);
}

// Send only the fields that changed.
// Only the signed-in owner can edit a profile, so this needs their token.
export function updateProfile(userId: number, updates: UserProfileUpdate, token: string): Promise<UserProfile> {
  return request<UserProfile>(`/users/${userId}/profile`, { method: "PATCH", json: updates, token });
}

// ---------------------------------------------------------------------------
// Accounts (AUD-38, using Dishal's login backend)
// ---------------------------------------------------------------------------

// Creates the account. Sign in afterwards to get a token.
export function signUp(account: NewAccount): Promise<UserProfile> {
  return request<UserProfile>("/users/profile", { method: "POST", json: account });
}

// Returns a token that lasts 24 hours.
export function signIn(email: string, password: string): Promise<Session> {
  return request<Session>("/auth/login", { method: "POST", json: { email, password } });
}

export function signOut(token: string): Promise<null> {
  return request<null>("/auth/logout", { method: "POST", token });
}

// Auditions picked for this user, best match first (AUD-40).
export function getRecommendations(userId: number, near?: { lat: number; lon: number }): Promise<Recommendations> {
  return request<Recommendations>(`/users/${userId}/recommendations`, { query: near ?? {} });
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

// Upload a photo picked on the phone. Returns the image's web address.
// uri comes from an image picker; mimeType is e.g. "image/jpeg".
export async function uploadImage(uri: string, mimeType = "image/jpeg"): Promise<string> {
  const form = new FormData();
  const extension = mimeType.split("/")[1] ?? "jpg";

  if (uri.startsWith("blob:") || uri.startsWith("data:")) {
    // In the browser, the picked file has to be read into a Blob first.
    const blob = await (await fetch(uri)).blob();
    form.append("file", blob, `upload.${extension}`);
    const result = await request<{ url: string }>("/upload/image", { method: "POST", form });
    return result.url;
  }

  // On a phone, React Native reads the file from its uri for us. Expo's
  // fetch() can't send a file this way ("uri is not supported"), so phones
  // upload with XMLHttpRequest instead, which still can.
  form.append("file", { uri, name: `upload.${extension}`, type: mimeType } as unknown as Blob);
  const result = await uploadWithXhr<{ url: string }>("/upload/image", form);
  return result.url;
}

const UPLOAD_TIMEOUT_MS = 60_000; // photos take longer than normal requests

function uploadWithXhr<T>(path: string, form: FormData): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}${path}`);
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        body = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as T);
      else {
        const message = readDetail(body) ?? `The server returned an error (${xhr.status}).`;
        reject(new ApiError(kindForStatus(xhr.status), message, xhr.status));
      }
    };
    xhr.onerror = () => reject(new ApiError("offline", `Couldn't reach the server at ${API_URL}.`));
    xhr.ontimeout = () => reject(new ApiError("timeout", "The photo took too long to upload."));
    xhr.send(form);
  });
}
