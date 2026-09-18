# 03 — API Spec

Base path: `/api/v1`. All bodies are JSON. All datetimes are UTC ISO-8601 (`2026-03-14T19:30:00Z`).

Auth column: **—** public · **JWT** any logged-in user · **Owner** resource author ·
**Staff** `is_staff`.

## Auth

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | — | Create account + profile in one call |
| POST | `/auth/login` | — | Exchange credentials for tokens |
| POST | `/auth/refresh` | — | Rotate refresh token, issue new access token |
| POST | `/auth/logout` | JWT | Revoke the current refresh token |
| GET | `/auth/me` | JWT | Current user + profile |

```http
POST /api/v1/auth/register
{ "email": "kyle@example.edu", "password": "...", "display_name": "Kyle" }

201 Created
{ "access_token": "eyJ...", "refresh_token": "eyJ...", "token_type": "bearer",
  "user": { "id": "...", "email": "kyle@example.edu", "display_name": "Kyle" } }
```

## Events — UC1, UC3, UC4

**One endpoint serves all three use cases.** ViewNearbyEvents is `GET /events` with
`lat`/`lon`; SearchEvent adds `q`; FilterEvents adds the filter params. They are the same
query with different fields populated, so they should not be three code paths that drift
apart.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/events` | — | List / search / filter |
| GET | `/events/{id}` | — | Detail, includes roles |
| POST | `/events` | JWT | UC2 — create |
| PATCH | `/events/{id}` | Owner | Edit |
| DELETE | `/events/{id}` | Owner | Soft delete → `cancelled` |
| POST | `/events/{id}/image` | Owner | Get a presigned upload URL |
| GET | `/events/suggest` | — | Typeahead, ≤10 titles/venues |
| GET | `/events/{id}/roles` | — | Roles for an event |
| POST | `/events/{id}/roles` | Owner | Add a role |
| PATCH | `/events/{id}/status` | Staff | Moderate: approve / reject |

### `GET /events` query parameters

| Param | Type | Default | Use case |
| --- | --- | --- | --- |
| `lat`, `lon` | float | profile home, else required | UC1 |
| `radius_km` | int | profile `default_radius_km` (40) | UC1 |
| `q` | string | — | UC3 free-text |
| `event_type` | enum, repeatable | — | UC4 |
| `genre` | enum, repeatable | — | UC4 |
| `format` | enum, repeatable | — | UC4 |
| `role_type` | enum, repeatable | — | UC4 (joins `event_roles`) |
| `vocal_part` | enum, repeatable | — | UC4 |
| `is_paid` | bool | — | UC4 |
| `max_ticket_price_cents` | int | — | UC4 `price` |
| `date_from`, `date_to` | date | `date_from` = today | UC4 date range |
| `include_past` | bool | `false` | hides expired events |
| `sort` | `distance`\|`date`\|`relevance` | `relevance` if `q`, else `distance` | |
| `cursor` | string | — | pagination |
| `limit` | int 1–50 | 20 | |

Repeatable params are OR'd within a param and AND'd across params: `?genre=comedy&genre=drama&is_paid=true`
means *(comedy OR drama) AND paid*. This is what a filter sheet with checkbox groups
actually produces, so it should be the default semantics.

```http
GET /api/v1/events?lat=41.31&lon=-72.92&radius_km=40&genre=musical_comedy&is_paid=true

200 OK
{
  "items": [
    { "id": "...", "title": "Into the Woods — Open Call",
      "event_type": "audition", "genre": "musical_comedy", "format": "musical",
      "starts_at": "2026-04-02T18:00:00Z", "venue_name": "Lyric Hall",
      "distance_km": 6.4, "is_paid": true, "pay_details": "$150/week stipend",
      "image_url": "https://...", "role_types": ["lead", "ensemble"] }
  ],
  "next_cursor": "eyJvIjoxfQ"
}
```

`distance_km` is computed server-side and included whenever `lat`/`lon` were supplied —
the client should never be doing trigonometry to render a list.

### `POST /events`

```http
POST /api/v1/events
Authorization: Bearer <token>
{
  "title": "Into the Woods — Open Call",
  "description": "Seeking all voice types...",
  "event_type": "audition", "genre": "musical_comedy", "format": "musical",
  "starts_at": "2026-04-02T18:00:00Z", "ends_at": "2026-04-02T21:00:00Z",
  "venue_name": "Lyric Hall", "address": "827 Chapel St, New Haven, CT",
  "is_paid": true, "pay_details": "$150/week stipend",
  "roles": [ { "name": "Baker's Wife", "role_type": "lead", "vocal_part": "mezzo",
               "age_min": 25, "age_max": 40 } ]
}

201 Created  → full event object with "status": "published" (or "pending", see OQ3)
```

Server-side on create: geocode `address` → `lat`/`lon`; reject `starts_at` in the past
(UC2 exception 2); require title, `event_type`, `starts_at`, and location (UC2 exception 1).

**Images.** Two steps, never proxied through the API: `POST /events/{id}/image` returns
`{ "upload_url": "...", "public_url": "...", "expires_at": "..." }`; the client PUTs the
file straight to object storage. Keeps large uploads off our request workers and makes
UC2 exception 3 (retry on upload failure) a client-side retry against a stable URL.

## Profiles

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/profiles/me` | JWT | Own profile, full |
| PATCH | `/profiles/me` | JWT | Partial update |
| GET | `/profiles/{user_id}` | JWT | Public view, respects `is_searchable` |
| PUT | `/profiles/me/skills` | JWT | Replace skill set |
| PUT | `/profiles/me/availability` | JWT | Replace availability |
| POST | `/profiles/me/headshot` | JWT | Presigned upload |
| GET | `/skills` | — | Skill taxonomy for the picker |

`PUT` (replace) rather than `PATCH` for skills and availability: the UI is a multi-select
that submits the whole set, and replace semantics avoid an add/remove diffing dance.

## Signups — the Google-form replacement

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/events/{id}/signups` | JWT | Sign up for an audition |
| GET | `/me/signups` | JWT | My submitted signups |
| DELETE | `/signups/{id}` | Owner | Withdraw |
| GET | `/events/{id}/signups` | Owner (event) | Roster for the poster |
| PATCH | `/signups/{id}` | Owner (event) | Update status |
| GET | `/events/{id}/signups/export` | Owner (event) | CSV of the roster |

The CSV export is what actually gets a theater off Google Forms — they need the list in a
spreadsheet. It is ~20 lines of code and it is the difference between the app being used
and being demoed.

## Saves and shares

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| PUT | `/events/{id}/save` | JWT | Save |
| DELETE | `/events/{id}/save` | JWT | Unsave |
| GET | `/me/saved-events` | JWT | Saved list |
| POST | `/events/{id}/share` | JWT | Log a share, return a shareable link |

## Recommendations — UC5 (increment 2)

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/recommendations/auditions` | JWT | Ranked auditions |
| POST | `/recommendations/feedback` | JWT | thumbs up/down/dismiss |

```http
GET /api/v1/recommendations/auditions?limit=20

200 OK
{ "items": [ { "event": { ... }, "score": 0.87,
               "reasons": ["Matches your vocal part (mezzo)", "Within 12 km"] } ],
  "is_personalized": true,
  "next_cursor": null }
```

`is_personalized: false` with popular events is how UC5 exception 1 (insufficient profile
data) is served — a degraded response, not an error, so the client renders the same list
component either way with a "complete your profile" prompt above it.

`reasons` is not decoration. A recommender nobody can explain is one nobody trusts, and
at demo time "why did it pick that?" is the first question you will be asked.

**Ranking for v1** — a transparent weighted score, no model training required:

| Signal | Weight | Source |
| --- | --- | --- |
| Vocal part matches a role | 0.30 | `profiles.vocal_part` ↔ `event_roles.vocal_part` |
| Skill overlap | 0.25 | `profile_skills` ↔ event description/role tags |
| Distance decay | 0.20 | haversine vs. `default_radius_km` |
| Age within role range | 0.10 | `birth_date` ↔ `age_min`/`age_max` |
| Availability overlap | 0.10 | `availability_slots` ↔ `starts_at` |
| Recency of posting | 0.05 | `created_at` |

Then apply `recommendation_feedback`: a `down` signal suppresses that event and
down-weights its genre for that user. Ship this first; swap in something learned later
if the ML members want to. It is debuggable, it produces the `reasons` strings for free,
and it works on day one with zero training data.

## Resume + AI chatbot — UC6 (increment 2)

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/resumes` | JWT | List own resumes |
| POST | `/resumes` | JWT | Create blank or from profile |
| GET | `/resumes/{id}` | Owner | Structured content |
| PATCH | `/resumes/{id}` | Owner | Manual edit (UC6 exception 1 fallback) |
| DELETE | `/resumes/{id}` | Owner | |
| POST | `/resumes/import` | JWT | Upload existing resume, parse to JSON |
| POST | `/resumes/{id}/export` | Owner | `{"format": "pdf"\|"docx"}` → file URL |
| POST | `/chat/sessions` | JWT | Start a session, optionally `target_event_id` |
| GET | `/chat/sessions/{id}` | Owner | Message history |
| POST | `/chat/sessions/{id}/messages` | Owner | Send a turn; streams via SSE |

Streaming matters here: a resume draft is hundreds of tokens and a non-streaming request
leaves the user at a spinner for 10+ seconds. FastAPI's `StreamingResponse` with SSE is
the least-effort option that the Expo client can consume.

**The LLM never writes to the database.** It returns a proposed resume JSON; the user
reviews it; `PATCH /resumes/{id}` persists it. UC6 step 6 is *"User reviews, edits, and
saves"* — the review step is a real gate, not a formality, and wiring generation directly
to persistence would skip it.

`POST /resumes` with `{"from_profile": true}` pre-fills from the profile the user already
filled in. That is the answer to the use case doc's open issue *"How much should the
chatbot auto-populate vs. ask for?"* — auto-populate everything we already store, and
spend the conversation on what is specific to the target posting.

## Error codes

| HTTP | `code` | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Bad body/params; `details` has per-field messages |
| 400 | `INVALID_DATE_RANGE` | UC4 exception 2, conflicting filters |
| 400 | `EVENT_IN_PAST` | UC2 exception 2 |
| 401 | `NOT_AUTHENTICATED` | Missing/expired access token |
| 403 | `NOT_AUTHORIZED` | Not the owner / not staff |
| 404 | `EVENT_NOT_FOUND`, `RESUME_NOT_FOUND`, … | |
| 409 | `ALREADY_SIGNED_UP` | Duplicate signup |
| 413 | `FILE_TOO_LARGE` | Upload over limit |
| 415 | `UNSUPPORTED_FORMAT` | UC6 exception 2 |
| 422 | `LOCATION_REQUIRED` | UC1 with no location and no profile default |
| 429 | `RATE_LIMITED` | AI endpoints; `Retry-After` header set |
| 503 | `AI_SERVICE_UNAVAILABLE` | UC6 exception 1 |

Empty result sets are **200 with `items: []`**, never 404. UC1 exception 2, UC3
exception 1, and UC4 exception 1 are all "no results found" — that is a successful query
that matched nothing, and the client shows the empty state with a suggestion to widen
the search.

## Rate limits

| Scope | Limit |
| --- | --- |
| Auth endpoints | 10/min per IP |
| `POST /events` | 20/hour per user |
| Chat messages | 30/hour per user |
| Resume exports | 20/hour per user |
| Everything else | 120/min per user |

The AI limits are cost control, not abuse prevention. A loop in the Expo client during
development can run up a real bill against the LLM provider overnight.
