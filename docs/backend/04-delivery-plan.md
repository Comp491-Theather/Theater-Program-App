# 04 — Delivery Plan

The use case doc already assigns each use case to an increment. This turns that into
backend workstreams that can be worked in parallel without stepping on each other.

## Sequencing

```
Phase 0 ──▶ Phase 1 ──────────▶ Phase 2 ──────────▶ Phase 3
Foundation  Increment 1         Increment 2         Polish
            (UC1–UC4)           (UC5, UC6)
```

## Phase 0 — Foundation (blocks everything)

Small, and worth doing together in one sitting rather than dividing. Every later task
assumes it exists.

- [ ] `backend/` scaffold, `pyproject.toml`, ruff + black config
- [ ] `core/config.py` (pydantic-settings) + `.env.example`
- [ ] Database decision made ([OQ1](05-open-questions.md#1-which-database)), session setup, Alembic initialized
- [ ] Error envelope + exception handlers (`core/errors.py`)
- [ ] Cursor pagination helper
- [ ] `tests/conftest.py` with an app client fixture and a seeded-user fixture
- [ ] CI: GitHub Actions running ruff + pytest on every PR
- [ ] `backend/README.md` — how to run it in under five commands

**Do the CI setup in Phase 0, not later.** With five people merging into one repo, the
first "works on my machine" merge conflict costs more than the hour CI takes to set up.

## Phase 1 — Increment 1 (UC1–UC4, all Essential)

Four workstreams. A and B are independent; C depends on A's event model; D depends on B.

### Workstream A — Events core
Owner: ____

- [ ] `events` + `event_roles` models and migration
- [ ] `EventRepository` protocol + Postgres implementation + in-memory implementation
- [ ] `POST /events` with validation (UC2, incl. past-date and required-field exceptions)
- [ ] `GET /events/{id}`, `PATCH`, `DELETE`
- [ ] Geocoding integration (address → lat/lon on write)
- [ ] Presigned image upload
- [ ] Tests: create, validation failures, ownership enforcement

### Workstream B — Auth and profiles
Owner: ____

- [ ] `users`, `profiles`, `skills`, `profile_skills`, `availability_slots` models
- [ ] Password hashing, JWT issue/verify, refresh rotation
- [ ] `get_current_user` dependency
- [ ] `/auth/*` endpoints
- [ ] `/profiles/me` read/update, skills, availability
- [ ] Seed migration for the skill taxonomy
- [ ] Tests: register/login/refresh, expired token, ownership

### Workstream C — Query: nearby, search, filter
Owner: ____

Depends on A's event model. Start by writing tests against the in-memory repository
so this can begin before the DB work lands.

- [ ] `EventQuery` object + `GET /events` parameter parsing
- [ ] Distance: bounding box + haversine, or PostGIS `ST_DWithin` (UC1)
- [ ] Full-text search + relevance ranking (UC3)
- [ ] Filter composition, OR-within / AND-across (UC4)
- [ ] `GET /events/suggest` typeahead
- [ ] Cursor pagination over all three sort orders
- [ ] Tests: radius boundaries, empty results return `200 []`, filter combinations

### Workstream D — Signups, saves, shares
Owner: ____

- [ ] `signups`, `saved_events`, `shares` models
- [ ] `POST /events/{id}/signups` with duplicate prevention
- [ ] Poster roster view + status updates
- [ ] CSV export
- [ ] Save/unsave, saved list
- [ ] Share link generation
- [ ] Tests: duplicate signup → 409, non-owner cannot read the roster

### Phase 1 exit criteria

- All four Essential use cases have a working endpoint with tests.
- OpenAPI docs at `/docs` are accurate — the frontend team builds against them.
- A seed script produces ~50 realistic events so the app is demoable without hand entry.

**Write the seed script during Phase 1, not before the demo.** Every screen in the app
looks broken against an empty database, and the frontend team cannot build a list view
with nothing to list.

## Phase 2 — Increment 2 (UC5, UC6, both High)

### Workstream E — Recommendations (UC5)
Owner: ____

- [ ] `recommendation_feedback` model
- [ ] Weighted scorer per [the table in 03-api-spec.md](03-api-spec.md#recommendations--uc5-increment-2)
- [ ] `reasons` string generation
- [ ] Cold-start path: popular events + `is_personalized: false` (UC5 exception 1)
- [ ] Feedback endpoint and its effect on ranking
- [ ] Tests: cold start, vocal-part match ranks higher, `down` suppresses

**Start logging `saved_events` and `recommendation_feedback` signals in Phase 1**, before
the recommender is built. The alternative is a recommender with no history to work with
on the day it ships.

### Workstream F — Resume + AI chatbot (UC6)
Owner: ____

- [ ] `resumes`, `resume_exports`, `chat_sessions`, `chat_messages` models
- [ ] LLM client behind an interface (`integrations/llm.py`) so the provider is swappable
- [ ] Prompt construction: profile + target posting → tailored draft
- [ ] SSE streaming for chat turns
- [ ] Resume CRUD + `from_profile` pre-fill
- [ ] Resume import + parsing (UC6 exception 2 for unsupported formats)
- [ ] PDF export, then DOCX export
- [ ] Rate limiting + graceful `AI_SERVICE_UNAVAILABLE` (UC6 exception 1)
- [ ] Tests with a **fake LLM client** — no test should make a network call

The dataset links in the project doc (TextOCR, the resume screening set) are relevant to
**evaluating** resume quality, not to serving requests. Keep any dataset work in a
separate `notebooks/` or `ml/` directory so it never becomes a runtime dependency of the API.

## Phase 3 — Polish

- [ ] Rate limiting across all endpoints
- [ ] Structured request logging with request IDs
- [ ] `/healthz`
- [ ] Load-check `GET /events` against the seeded dataset
- [ ] Deployment (Railway / Render / Fly — all have usable free tiers)
- [ ] API documentation pass for the final report

## Notes on splitting the work

The workstreams are drawn so that **each one owns its own tables**. Two people editing
the same SQLAlchemy model file is where parallel work on a small team usually breaks
down, and the split above avoids it almost entirely.

- **Two backend members:** one takes A + C (events and querying), the other takes B + D
  (auth, profiles, signups). Then split E and F one each.
- **Three backend members:** A, B, and C+D. Then E, F, and Phase 3 + deployment.

Whoever owns Workstream B should land auth **first** — every other workstream's tests
need a logged-in user fixture, and that fixture comes from B.

## Frontend contract

The frontend team should not be blocked waiting on the database. As soon as the Pydantic
response schemas in Phase 0/1 exist:

1. `/docs` serves live OpenAPI — they can generate a typed client from it.
2. The in-memory repository lets the API serve fixture data before any DB exists.

Agree on the response shapes early and treat them as the interface. Changing
`distance_km` to `distance_miles` after the frontend has built three screens is the kind
of avoidable rework that shows up in week 10.
