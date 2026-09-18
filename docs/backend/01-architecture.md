# 01 — Architecture

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Language | Python 3.12 | Team decision. |
| Web framework | FastAPI | Async by default (matters for the LLM calls in UC6), Pydantic validation for free, and auto-generated OpenAPI — the frontend team can read the live API docs at `/docs` instead of asking us. |
| Validation / serialization | Pydantic v2 | Request and response schemas are the contract. |
| ORM | SQLAlchemy 2.0 (async) | Works against Postgres or MySQL without a rewrite, which matters while the DB is undecided. |
| Migrations | Alembic | Schema changes are reviewable in git instead of applied by hand. |
| Server | Uvicorn | Standard ASGI server for FastAPI. |
| Tests | pytest + pytest-asyncio + httpx | `httpx.AsyncClient` hits the app in-process, no live server needed. |
| Lint / format | ruff + black | One command, no style arguments in code review. |
| Types | mypy (non-blocking at first) | Turn on `strict` per-module as things stabilize. |

### Why FastAPI over Django / Flask

- **vs. Django** — Django REST Framework is heavier than this project needs, and its
  sync-by-default request model fights the streaming LLM responses UC6 wants. We would
  use maybe 20% of Django and pay for all of it.
- **vs. Flask** — Flask needs three extra libraries to reach what FastAPI has built in
  (validation, serialization, OpenAPI). More glue code for the same result.
- **The real win** is the generated OpenAPI spec. With five people split across
  frontend and backend, a machine-readable contract that cannot drift from the code is
  worth more than any framework feature.

## Database (undecided)

The team has not picked a database. **Recommendation: PostgreSQL, with PostGIS if we
can get it.** Reasoning, so the team can argue with it:

- **UC1 (ViewNearbyEvents)** is a radius query. PostGIS `ST_DWithin` does this on a
  GiST index. Without PostGIS, the fallback below is fine at our scale.
- **UC3 (SearchEvent)** wants relevance ranking. Postgres `tsvector` + `ts_rank` gives
  us that with no extra service. The use case doc lists a "Search index service" as a
  secondary actor — Postgres full-text search *is* that service for v1, and we can swap
  in OpenSearch later without touching the route handlers.
- **UC4 (FilterEvents)** is multi-column filtering on structured fields. Relational
  wins outright.

### Not blocking on the decision

The data layer goes behind a **repository interface** so the choice can be deferred
without stalling anyone:

```python
# app/repositories/events.py
class EventRepository(Protocol):
    async def get(self, event_id: UUID) -> Event | None: ...
    async def search(self, query: EventQuery) -> Page[Event]: ...
    async def create(self, event: EventCreate, author_id: UUID) -> Event: ...
```

`EventQuery` carries location, radius, text query, and filters together, so UC1, UC3,
and UC4 all resolve to one method with different fields populated. Two implementations
are plausible:

- `PostgresEventRepository` — the intended one.
- `InMemoryEventRepository` — used by unit tests, and it unblocks the frontend team on
  day one because the API can serve fixture data before the DB exists.

**Distance without PostGIS.** If we end up on plain Postgres, filter by a bounding box
first (cheap, uses a regular B-tree index on `lat`/`lon`), then compute exact haversine
distance on the survivors and sort:

```sql
WHERE lat BETWEEN :min_lat AND :max_lat
  AND lon BETWEEN :min_lon AND :max_lon
```

At a few thousand events this is indistinguishable from PostGIS in speed. It is a real
option, not a consolation prize — see [open question 1](05-open-questions.md#1-which-database).

## Service boundaries

One deployable FastAPI app, with the AI work isolated behind internal service classes
rather than split into a separate process. Splitting is easy later if the ML members
want their own deploy; splitting now costs us a second deploy target and cross-service
auth for no benefit during a semester project.

```
                  ┌──────────────────────┐
  Expo app ──────▶│  FastAPI (one app)   │
                  ├──────────────────────┤
                  │ api/v1/routers       │  HTTP, auth, validation
                  │ services             │  business logic
                  │ repositories         │  data access (swappable)
                  │ integrations         │  LLM, object storage, geocoding
                  └───────┬──────────────┘
                          │
              ┌───────────┼─────────────┬──────────────┐
              ▼           ▼             ▼              ▼
          Database   Object store   LLM provider   Geocoding API
                     (images,                      (address → lat/lon)
                      resumes)
```

**Rule: routers never touch repositories directly.** A router validates input, calls a
service, and shapes the response. This is what lets the recommendation and resume work
(increment 2) proceed against stable seams while increment 1 is still being built.

## Repo layout

```
backend/
├── app/
│   ├── main.py                  # app factory, middleware, router registration
│   ├── core/
│   │   ├── config.py            # pydantic-settings, reads .env
│   │   ├── security.py          # password hashing, JWT encode/decode
│   │   ├── errors.py            # exception types + handlers
│   │   └── pagination.py        # cursor helpers
│   ├── api/
│   │   ├── deps.py              # get_current_user, get_db, etc.
│   │   └── v1/
│   │       ├── auth.py          ├── events.py        ├── profiles.py
│   │       ├── signups.py       ├── recommendations.py
│   │       ├── resumes.py       └── chat.py
│   ├── schemas/                 # Pydantic request/response models
│   ├── models/                  # SQLAlchemy ORM models
│   ├── repositories/            # Protocol + concrete implementations
│   ├── services/
│   │   ├── event_service.py     ├── geo.py
│   │   ├── recommendation_service.py
│   │   └── resume_service.py
│   ├── integrations/
│   │   ├── llm.py               # provider-agnostic chat client
│   │   ├── storage.py           # presigned upload URLs
│   │   └── geocoding.py
│   └── db/
│       ├── session.py
│       └── migrations/          # Alembic
├── tests/
│   ├── conftest.py              # fixtures: client, db, seeded users
│   ├── test_events.py  test_auth.py  test_search.py  ...
├── .env.example
├── pyproject.toml
└── README.md                    # how to run it locally
```

## Cross-cutting decisions

**API versioning.** Everything under `/api/v1`. Costs nothing now, saves a scramble if
we need a breaking change mid-semester.

**Error envelope.** Every 4xx/5xx returns the same shape, so the frontend writes one
error handler:

```json
{ "error": { "code": "EVENT_NOT_FOUND", "message": "No event with that id.", "details": {} } }
```

The `code` is a stable machine-readable string; `message` is safe to show a user;
`details` carries per-field validation errors. Codes are listed in
[03-api-spec.md](03-api-spec.md#error-codes).

**Pagination.** Cursor-based, not offset. Events are sorted by distance or relevance and
new ones get posted while a user scrolls — offset pagination duplicates and skips rows
under exactly those conditions. Every list response:

```json
{ "items": [...], "next_cursor": "opaque-string-or-null" }
```

**Auth.** JWT access token (30 min) + refresh token (30 days, rotated on use). Passwords
hashed with bcrypt via `passlib`. Access token in the `Authorization: Bearer` header.

**Config.** `pydantic-settings` reads from environment variables with an `.env.example`
checked in. No secrets in git — the LLM API key especially.

**Timestamps.** All datetimes stored and returned as UTC, ISO-8601 with a `Z` suffix.
The client localizes. This prevents an entire category of bug around event start times.

**Moderation.** `PostEvent` lists a "Content moderation system" as a secondary actor.
Modeled as an event `status` field (`draft` → `pending` → `published` | `rejected`)
rather than a separate service. Whether `pending` is actually enforced for v1 is
[open question 3](05-open-questions.md#3-does-posting-require-moderator-approval).
