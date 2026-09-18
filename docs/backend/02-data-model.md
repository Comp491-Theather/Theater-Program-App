# 02 — Data Model

Every table below traces to something in the project doc or a use case. Where a field
exists only because of an open question, it is marked.

Conventions: `id` is a UUID primary key; `created_at` / `updated_at` are UTC timestamps
on every table; foreign keys are `ON DELETE CASCADE` unless noted.

## Entity overview

```
users ─1:1─ profiles ─M:N─ skills
  │              └─1:N─ availability_slots
  │
  ├─1:N─ events ─1:N─ event_roles
  │         │            └─1:N─ signups ──┐
  │         ├─1:N─ saved_events           │
  │         └─1:N─ shares                 │
  │                                       │
  ├─1:N─ resumes ◀──────────────────────┘ (signup attaches a resume)
  │         └─1:N─ resume_exports
  ├─1:N─ chat_sessions ─1:N─ chat_messages
  └─1:N─ recommendation_feedback
```

## Increment 1 tables

### `users`
Authentication only. Anything a user *shows* other people lives in `profiles`.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID PK | |
| `email` | citext UNIQUE NOT NULL | case-insensitive; people will type `Kyle@` and `kyle@` |
| `password_hash` | text NOT NULL | bcrypt |
| `is_active` | bool DEFAULT true | soft deactivation instead of deleting rows |
| `is_staff` | bool DEFAULT false | gates the moderation endpoints |
| `created_at` | timestamptz | |

### `profiles`
The project doc: *"People can make an account with their information (height, skills, availability, etc.)"*

| Column | Type | Notes |
| --- | --- | --- |
| `user_id` | UUID PK FK→users | |
| `display_name` | text NOT NULL | |
| `bio` | text | |
| `headshot_url` | text | object storage key |
| `height_cm` | int | stored metric, displayed in ft/in — do not store a formatted string |
| `vocal_part` | enum | `soprano`,`mezzo`,`alto`,`countertenor`,`tenor`,`baritone`,`bass`,`n_a` |
| `pronouns` | text | free text, not an enum — an enum here will be wrong for someone |
| `birth_date` | date | drives age-range matching; store the date, compute age |
| `home_lat` | double | default center for UC1 |
| `home_lon` | double | |
| `default_radius_km` | int DEFAULT 40 | UC1's "default radius", per-user adjustable |
| `union_status` | text | AEA / non-union — theater listings care |
| `is_searchable` | bool DEFAULT true | privacy: opt out of appearing to casting |

`height_cm`, `vocal_part`, `birth_date`, and skills are the signals UC5's recommender
reads. They are worth collecting from day one even though UC5 is increment 2.

### `skills` and `profile_skills`
Project doc: *"Theater Data Set (need to make) — roles / type / vocal part / skills"*.
A controlled vocabulary, not free text, so filters and the recommender can match on it.

`skills`: `id`, `name` (UNIQUE), `category` (`dance`,`voice`,`instrument`,`stage_combat`,`accent`,`technical`,`other`)

`profile_skills`: `profile_id`, `skill_id`, `proficiency` (`beginner`/`intermediate`/`advanced`/`professional`), PK on the pair.

Seed the table with a starter list (ballet, tap, jazz, tumbling, stage combat, piano,
RP accent, …) in a migration. Let users request additions rather than type free text.

### `availability_slots`
Project doc lists availability as profile information. Recurring weekly availability
plus date-range blackouts covers real rehearsal scheduling.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID PK | |
| `profile_id` | UUID FK | |
| `kind` | enum | `recurring` or `blackout` |
| `day_of_week` | smallint | 0–6, set when `kind='recurring'` |
| `start_time` / `end_time` | time | recurring only |
| `start_date` / `end_date` | date | blackout only |

### `events`
The central table. Serves UC1, UC2, UC3, and UC4.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID PK | |
| `author_id` | UUID FK→users | who posted it |
| `title` | text NOT NULL | |
| `description` | text | |
| `event_type` | enum NOT NULL | `audition`,`performance`,`workshop`,`class`,`callback` |
| `genre` | enum | `comedy`,`drama`,`musical_comedy`,`tragedy`,`experimental`,`childrens`,`other` — project doc: *"Categorize each post as comedy/drama/etc"* |
| `format` | enum | `play`,`musical`,`opera`,`dance`,`improv`,`staged_reading`,`film`,`other` — project doc: *"another category for musical/play/etc"* |
| `is_paid` | bool NOT NULL | project doc: *"Pay or no pay"* |
| `pay_details` | text | shown only when `is_paid` |
| `compensation_cents` | int | nullable; enables a numeric pay filter |
| `ticket_price_cents` | int | UC4 lists `price` as a filter option |
| `starts_at` / `ends_at` | timestamptz | UTC |
| `venue_name` | text | |
| `address` | text | |
| `lat` / `lon` | double NOT NULL | geocoded on write, not on read |
| `image_url` | text | UC2's form includes an image |
| `status` | enum NOT NULL | `draft`,`pending`,`published`,`rejected`,`cancelled` |
| `rejection_reason` | text | set when `status='rejected'` |
| `search_vector` | tsvector | generated column over title/description/venue (Postgres only) |
| `created_at` / `updated_at` | timestamptz | |

**Indexes**
- `(lat, lon)` — bounding-box prefilter for UC1. Replace with a GiST index on
  `geography(Point)` if we adopt PostGIS.
- GIN on `search_vector` — UC3 relevance ranking.
- `(status, starts_at)` — the hot path: published, upcoming, sorted by date.
- `(genre, format, event_type)` — UC4 filter combinations.

**Expired events.** No cron job. `starts_at < now()` is excluded by default via a
`include_past` query parameter defaulting to `false`. This answers the use case doc's
open issue *"Should past/expired events be hidden automatically?"* without a scheduler
we would have to operate.

### `event_roles`
Project doc: *"List on each post what type of role they are looking for. Open
Audition/Lead Role/Support Role/Etc"*. One post can seek several roles at once, so this
is a child table, not a column on `events`.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID PK | |
| `event_id` | UUID FK | |
| `name` | text | e.g. "Ensemble", "Javert" |
| `role_type` | enum NOT NULL | `open_call`,`lead`,`supporting`,`ensemble`,`understudy`,`crew`,`musician` |
| `vocal_part` | enum | same enum as profiles — this is the join the recommender uses |
| `age_min` / `age_max` | int | nullable |
| `description` | text | |

### `signups`
Project doc: *"Allow people to sign up for auditions through the app and provide their
information to the theater to eliminate the need for redundant Google forms."* This
table is the point of the whole project — it is what replaces the Google form.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID PK | |
| `event_id` | UUID FK | |
| `role_id` | UUID FK nullable | null = general audition |
| `user_id` | UUID FK | |
| `resume_id` | UUID FK→resumes nullable | ties UC6 back into UC2 |
| `status` | enum | `submitted`,`reviewed`,`invited`,`declined`,`withdrawn` |
| `answers` | jsonb | responses to any per-event custom questions |
| `submitted_at` | timestamptz | |

UNIQUE on `(event_id, user_id, role_id)` — prevents a double-tap creating two signups.

Because the profile already holds height, skills, availability, and headshot, a signup
sends a **snapshot reference** to the profile rather than re-collecting it. That is the
"no redundant Google forms" requirement, stated as a schema property.

### `saved_events`
`user_id`, `event_id`, `created_at`. PK on the pair. Backs "save an audition of
interest" in UC5's scenario, and is a recommender signal.

### `shares`
Project doc: *"People can send audition listings to their friends."*

`id`, `event_id`, `from_user_id`, `to_user_id` (nullable — null means shared out of app
via link), `channel` (`in_app`,`link`,`sms`,`email`), `created_at`.

The nullable `to_user_id` matters: most sharing will be a copied link to someone with
no account, and we still want the analytics row.

## Increment 2 tables

### `resumes`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID PK | |
| `user_id` | UUID FK | |
| `title` | text | |
| `content` | jsonb | structured sections, **not** a blob of text |
| `target_event_id` | UUID FK nullable | UC6 tailors to a specific posting |
| `generated_by_ai` | bool | provenance, for honest UI labeling |
| `source_upload_url` | text | if the user uploaded an existing resume |

Storing `content` as structured JSON (`{"credits": [...], "training": [...], "skills": [...]}`)
rather than rendered text is what makes multi-format export cheap — the same JSON
renders to PDF or DOCX. This directly answers the use case doc's open issue *"Should
exported resumes support multiple formats?"*: yes, and the schema makes it nearly free.

### `resume_exports`
`id`, `resume_id`, `format` (`pdf`/`docx`), `file_url`, `created_at`. Cached renders, so
re-downloading does not re-run the renderer.

### `chat_sessions` / `chat_messages`
`chat_sessions`: `id`, `user_id`, `resume_id` nullable, `target_event_id` nullable, `created_at`.

`chat_messages`: `id`, `session_id`, `role` (`user`/`assistant`/`system`), `content` text,
`token_count` int, `created_at`.

Persisting messages is required for UC6 exception 3 (*"User rejects the draft: system
allows regeneration with adjusted instructions"*) — regeneration needs the prior turns.
`token_count` exists so we can see our LLM spend before the bill does.

### `recommendation_feedback`
`id`, `user_id`, `event_id`, `signal` (`up`,`down`,`dismissed`,`clicked`,`saved`), `created_at`.

Covers the use case doc's open issue *"Should users be able to give feedback (thumbs
up/down) to refine recommendations?"* Log the signals from increment 1 even if the
recommender does not read them yet — a recommender with no history to train on is the
predictable way this feature underdelivers at demo time.

## What is deliberately absent

- **No `organizations` table for v1.** Events belong to the user who posted them. Adding
  theater accounts with multiple admins is a real feature, but it is not in any of the
  six use cases, and it would touch auth, permissions, and the post flow.
- **No friends/follows graph.** Sharing works by link. A social graph is a second project.
- **No notifications table.** UC5 mentions push notification as optional. Ship the
  recommendation feed first.
