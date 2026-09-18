"""Theater Program App - backend API.

A minimal starting point: events can be listed, searched, filtered, and created.
No database yet - events live in memory and reset when the server restarts.

Run it:
    pip install -r requirements.txt
    uvicorn main:app --reload

Then open http://127.0.0.1:8000/docs for interactive API documentation.
"""

from datetime import UTC, datetime, timedelta
from enum import StrEnum
from math import asin, cos, radians, sin, sqrt
from uuid import UUID, uuid4

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="Theater Program App API", version="0.1.0")

# The Expo dev server runs on a different origin, so the browser needs this.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # TODO: restrict before this is deployed anywhere real
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- types --------------------------------------------------------------------


class EventType(StrEnum):
    AUDITION = "audition"
    PERFORMANCE = "performance"
    WORKSHOP = "workshop"
    CLASS = "class"


class Genre(StrEnum):
    COMEDY = "comedy"
    DRAMA = "drama"
    MUSICAL = "musical"
    OTHER = "other"


class EventIn(BaseModel):
    """What a client sends to create an event."""

    title: str = Field(min_length=3, max_length=200)
    description: str | None = None
    event_type: EventType
    genre: Genre | None = None
    starts_at: datetime
    venue_name: str | None = None
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    is_paid: bool = False


class EventOut(EventIn):
    """What the API sends back: everything above, plus server-set fields."""

    id: UUID
    created_at: datetime
    # Only set when the request included lat/lon, so the app never has to do
    # its own distance math.
    distance_km: float | None = None


# --- storage ------------------------------------------------------------------

# Swap this for a real database later. Keeping reads and writes in one place
# means only this section changes when that happens.
EVENTS: dict[UUID, EventOut] = {}


def distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two points, in kilometres."""
    p1, p2 = radians(lat1), radians(lat2)
    a = (
        sin((p2 - p1) / 2) ** 2
        + cos(p1) * cos(p2) * sin(radians(lon2 - lon1) / 2) ** 2
    )
    return round(2 * 6371 * asin(sqrt(a)), 2)


def seed() -> None:
    """A few events so the app has something to show on first run."""
    samples = [
        ("Into the Woods - Open Call", EventType.AUDITION, Genre.MUSICAL,
         14, "Lyric Hall", 41.3083, -72.9279, True),
        ("Our Town - Auditions", EventType.AUDITION, Genre.DRAMA,
         21, "Hartford Stage Annex", 41.7658, -72.6734, False),
        ("Improv Jam - Drop In", EventType.WORKSHOP, Genre.COMEDY,
         3, "The Breakroom", 41.3120, -72.9250, False),
        ("Stage Combat Intensive", EventType.CLASS, Genre.OTHER,
         30, "Middletown Arts Center", 41.5500, -72.6500, False),
    ]
    for title, etype, genre, days, venue, lat, lon, paid in samples:
        event_id = uuid4()
        EVENTS[event_id] = EventOut(
            id=event_id,
            title=title,
            event_type=etype,
            genre=genre,
            starts_at=datetime.now(UTC) + timedelta(days=days),
            venue_name=venue,
            lat=lat,
            lon=lon,
            is_paid=paid,
            created_at=datetime.now(UTC),
        )


seed()


# --- endpoints ----------------------------------------------------------------


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/events", response_model=list[EventOut])
def list_events(
    q: str | None = Query(None, description="Search titles and venues"),
    genre: Genre | None = None,
    is_paid: bool | None = None,
    lat: float | None = Query(None, ge=-90, le=90),
    lon: float | None = Query(None, ge=-180, le=180),
    radius_km: float | None = Query(None, gt=0),
) -> list[EventOut]:
    """List events, with optional search, filters, and distance.

    Search, filter, and 'nearby' are one endpoint because they are one query
    with different parts filled in - keeping them together stops the three from
    drifting apart as the app grows.
    """
    results: list[EventOut] = []

    for event in EVENTS.values():
        if event.starts_at < datetime.now(UTC):
            continue  # hide events that have already happened
        if genre is not None and event.genre != genre:
            continue
        if is_paid is not None and event.is_paid != is_paid:
            continue
        if q:
            haystack = f"{event.title} {event.venue_name or ''}".casefold()
            if q.casefold() not in haystack:
                continue

        # Copy so the stored event never keeps a distance from someone's request.
        found = event.model_copy()
        if lat is not None and lon is not None:
            found.distance_km = distance_km(lat, lon, event.lat, event.lon)
            if radius_km is not None and found.distance_km > radius_km:
                continue
        results.append(found)

    # Nearest first when we know where the user is, soonest first otherwise.
    if lat is not None and lon is not None:
        results.sort(key=lambda e: e.distance_km or 0)
    else:
        results.sort(key=lambda e: e.starts_at)
    return results


@app.get("/events/{event_id}", response_model=EventOut)
def get_event(event_id: UUID) -> EventOut:
    event = EVENTS.get(event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="No event with that id.")
    return event


@app.post("/events", response_model=EventOut, status_code=201)
def create_event(payload: EventIn) -> EventOut:
    if payload.starts_at < datetime.now(UTC):
        raise HTTPException(status_code=400, detail="An event cannot start in the past.")

    event = EventOut(
        id=uuid4(),
        created_at=datetime.now(UTC),
        **payload.model_dump(),
    )
    EVENTS[event.id] = event
    return event
