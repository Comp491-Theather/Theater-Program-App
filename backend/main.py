"""Theater Program App - backend API.

A minimal starting point: events can be listed, searched, filtered, and created.
No database yet - events live in memory and reset when the server restarts.

Run it:
    pip install -r requirements.txt
    uvicorn main:app --reload

Then open http://127.0.0.1:8000/docs for interactive API documentation.
"""

import json
from Services.audition_service import seed_auditions
from fastapi import Depends
from auth import Signup, initialize_auth, owner, register, router as auth_router
from asyncio import events
from datetime import UTC, datetime, timedelta
from enum import StrEnum
from math import asin, cos, radians, sin, sqrt
from uuid import UUID, uuid4

from fastapi import FastAPI, HTTPException, Query, UploadFile, File
from Services.image_service import upload_image
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from database import get_connection, initialize_database
from Models.user import UserProfile, UserProfileUpdate, CreateUserProfile
from Models.application import CreateApplication, ApplicationStatusUpdate
from Services.user_service import get_user_profile, update_user_profile, create_user_profile
from Services.application_service import submit_application, get_user_applications, update_application_status
from Services.recommendation_service import recommend

app = FastAPI(title="Theater Program App API", version="0.1.0")
initialize_database()  # ensure the database is ready before any requests are handled

initialize_auth()
app.include_router(auth_router)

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
    image_url: str | None = None

class AuditionRole(BaseModel):
    id: int  # send this as audition_id to POST /applications
    role: str
    role_type: str | None = None
    required_skills: list[str] = Field(default_factory=list)
    application_deadline: str | None = None

class EventOut(EventIn):
    """What the API sends back: everything above, plus server-set fields."""

    id: int | None = None
    created_at: datetime
    # Only set when the request included lat/lon, so the app never has to do
    # its own distance math.
    distance_km: float | None = None


class EventDetailOut(EventOut):
    """Individual event details, including audition roles."""

    roles: list[AuditionRole] | None = None


class Recommendation(BaseModel):
    event: EventOut
    role: AuditionRole | None = None  # the role you match best, if the audition lists roles
    match_level: str  # "strong" (every skill), "partial" (some skills), "general"
    matched_skills: list[str]
    reason: str  # one sentence on why it fits you


class RecommendationsOut(BaseModel):
    recommendations: list[Recommendation]
    reason_source: str  # "ai" when Gemini picked and explained these, "basic" otherwise
    ranked_by: str  # "ai" or "rules" (the backup point system)
    profile_incomplete: bool  # true when the profile has no skills yet

# --- storage ------------------------------------------------------------------

def save_event(event: EventOut) -> None:
    """Save an event to the SQLite database."""

    connection = get_connection()

    try:
        connection.execute(
            """
            INSERT INTO events (
                title, description, event_type, genre,
                starts_at, venue_name, lat, lon, is_paid, image_url, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                event.title,
                event.description,
                event.event_type.value,
                event.genre.value if event.genre else None,
                event.starts_at.isoformat(),
                event.venue_name,
                event.lat,
                event.lon,
                int(event.is_paid),
                event.image_url,
                event.created_at.isoformat(),
            ),
        )

        connection.commit()

        event.id = connection.execute(
            "SELECT last_insert_rowid()"
        ).fetchone()[0]

    finally:
        connection.close()



def get_all_events() -> list[EventOut]:
    """Retrieve all events from SQLite database."""

    connection = get_connection()

    try:
        rows = connection.execute(
            "SELECT * FROM events"
        ).fetchall()

        events = []

        for row in rows:
            events.append(
                EventOut(
                    id=(row["id"]),
                    title=row["title"],
                    description=row["description"],
                    event_type=EventType(row["event_type"]),
                    genre=Genre(row["genre"]) if row["genre"] else None,
                    starts_at=datetime.fromisoformat(row["starts_at"]),
                    venue_name=row["venue_name"],
                    lat=row["lat"],
                    lon=row["lon"],
                    is_paid=bool(row["is_paid"]),
                    image_url=row["image_url"],
                    created_at=datetime.fromisoformat(row["created_at"]),
                    distance_km=None,
                )
            )

        return events

    finally:
        connection.close()


def distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two points, in kilometres."""
    p1, p2 = radians(lat1), radians(lat2)
    a = (
        sin((p2 - p1) / 2) ** 2
        + cos(p1) * cos(p2) * sin(radians(lon2 - lon1) / 2) ** 2
    )
    return round(2 * 6371 * asin(sqrt(a)), 2)



def seed() -> None:
    """Refresh sample events with future dates in Los Angeles."""

    connection = get_connection()

    try:
        connection.execute("BEGIN IMMEDIATE")

        samples = [
            ("Into the Woods - Open Call", EventType.AUDITION,
             Genre.MUSICAL, 14, "Hollywood Theater", 34.1016, -118.3267, True),

            ("Our Town - Auditions", EventType.AUDITION,
             Genre.DRAMA, 21, "Downtown LA Theater", 34.0407, -118.2468, False),

            ("Improv Jam - Drop In", EventType.WORKSHOP,
             Genre.COMEDY, 3, "Hollywood Comedy Studio", 34.0980, -118.3295, False),

            ("Stage Combat Intensive", EventType.CLASS,
             Genre.OTHER, 30, "Burbank Arts Studio", 34.1808, -118.3090, False),
        ]

        # Identify legacy Connecticut sample events.
        legacy_samples = [
            ("Into the Woods - Open Call", "Lyric Hall", 41.3083, -72.9279),
            ("Our Town - Auditions", "Hartford Stage Annex", 41.7658, -72.6734),
            ("Improv Jam - Drop In", "The Breakroom", 41.3120, -72.9250),
            ("Stage Combat Intensive", "Middletown Arts Center", 41.5500, -72.6500),
        ]

        connection.executemany(
            """
            UPDATE events
            SET is_sample = 1
            WHERE title = ? AND venue_name = ?
            AND lat = ? AND lon = ?
            """,
            legacy_samples,
        )

        now = datetime.now(UTC)

        for title, etype, genre, days, venue, lat, lon, paid in samples:
            starts_at = (now + timedelta(days=days)).isoformat()

            existing = connection.execute(
                """
                SELECT id FROM events
                WHERE title = ? AND is_sample = 1
                """,
                (title,),
            ).fetchone()

            if existing:
                connection.execute(
                    """
                    UPDATE events
                    SET event_type = ?, genre = ?,
                        starts_at = ?, venue_name = ?,
                        lat = ?, lon = ?, is_paid = ?
                    WHERE id = ?
                    """,
                    (
                        etype.value,
                        genre.value,
                        starts_at,
                        venue,
                        lat,
                        lon,
                        int(paid),
                        existing["id"],
                    ),
                )
            else:
                connection.execute(
                    """
                    INSERT INTO events (
                        title, description, event_type, genre,
                        starts_at, venue_name, lat, lon,
                        is_paid, created_at, is_sample
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        title,
                        "Sample event for demonstration.",
                        etype.value,
                        genre.value,
                        starts_at,
                        venue,
                        lat,
                        lon,
                        int(paid),
                        now.isoformat(),
                        1,
                    ),
                )

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()

seed()
seed_auditions()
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

    for event in get_all_events():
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


@app.get(
    "/events/{event_id}",
    response_model=EventDetailOut,
    response_model_exclude_unset=True
)
def get_event(event_id: int) -> EventDetailOut:
    connection = get_connection()

    try:
        row = connection.execute(
            "SELECT * FROM events WHERE id = ?", (event_id,)
        ).fetchone()

        if row is None:
            raise HTTPException(status_code=404, detail="No event with that id.")

        event = EventDetailOut(
            id=row["id"],
            title=row["title"],
            description=row["description"],
            event_type=EventType(row["event_type"]),
            genre=Genre(row["genre"]) if row["genre"] else None,
            starts_at=datetime.fromisoformat(row["starts_at"]),
            venue_name=row["venue_name"],
            lat=row["lat"],
            lon=row["lon"],
            is_paid=bool(row["is_paid"]),
            image_url=row["image_url"],
            created_at=datetime.fromisoformat(row["created_at"]),
            distance_km=None,
        )

        if row["event_type"] == "audition":
            role_rows = connection.execute(
                """
                SELECT id, role, role_type, required_skills,
                       application_deadline
                FROM auditions
                WHERE event_id = ?
                """,
                (event_id,)
            ).fetchall()

            event.roles = [
                AuditionRole(
                    id=r["id"],
                    role=r["role"],
                    role_type=r["role_type"],
                    required_skills=json.loads(
                        r["required_skills"] or "[]"
                    ),
                    application_deadline=r["application_deadline"],
                )
                for r in role_rows
            ]

        return event

    finally:
        connection.close()


@app.post("/events", response_model=EventOut, status_code=201)
def create_event(payload: EventIn) -> EventOut:
    if payload.starts_at < datetime.now(UTC):
        raise HTTPException(status_code=400, detail="An event cannot start in the past.")

    event = EventOut(
        created_at=datetime.now(UTC),
        **payload.model_dump(),
    )
    save_event(event)
    return event

@app.post("/users/profile", response_model=UserProfile, status_code=201)
def create_profile(payload: Signup):
    user_id = register(payload)
    return get_user_profile(user_id)

@app.get("/users/{user_id}/profile", response_model=UserProfile)
def read_user_profile(user_id: int):
    profile = get_user_profile(user_id)

    if profile is None:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    return profile

@app.patch("/users/{user_id}/profile", response_model=UserProfile, dependencies=[Depends(owner)])
def edit_user_profile(user_id: int, updates: UserProfileUpdate):
    profile = update_user_profile(user_id, updates)

    if profile is None:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    return profile

MAX_UPLOAD_SIZE = 10 * 1024 * 1024  # 10 MB

@app.post("/upload/image")
def upload_event_image(file: UploadFile = File(...)):
    # Phones label photos many ways (image/heic, image/jpg, or a generic
    # application/octet-stream), so accept anything that might be a picture.
    # Cloudinary checks it really is one below.
    content_type = (file.content_type or "").lower()
    if not (content_type.startswith("image/") or content_type in ("", "application/octet-stream")):
        raise HTTPException(
            status_code=400,
            detail="That file isn't a picture. Choose a photo."
        )

    image_data = file.file.read(MAX_UPLOAD_SIZE + 1)

    if len(image_data) > MAX_UPLOAD_SIZE:
        raise HTTPException(
            status_code=413,
            detail="That photo is too big. Choose one under 10 MB."
        )

    try:
        file.file.seek(0)
        image_url = upload_image(file.file)
        return {"url": image_url}
    except Exception as err:
        # Cloudinary says "Invalid image file" when it isn't really a picture.
        if "invalid image" in str(err).lower():
            raise HTTPException(status_code=400, detail="That file isn't a picture we can use. Try another photo.")
        # Print the real reason in the backend terminal (bad keys, no internet, ...).
        print(f"UPLOAD FAILED: {type(err).__name__}: {err}", flush=True)
        raise HTTPException(
            status_code=500,
            detail=f"Image upload failed: {str(err)[:150] or type(err).__name__}"
        )
        
@app.post("/applications", status_code=201)
def create_application(payload: CreateApplication):
    application_id, error = submit_application(
        payload.user_id,
        payload.audition_id
    )

    if error == "User not found":
        raise HTTPException( 
            status_code=404,
            detail= error
        )
        
    if error == "Audition not found":
        raise HTTPException(
            status_code=404,
            detail= error
        )
        
    if error:
            raise HTTPException(
                status_code=400,
                detail= error
            )
    return { "message": "Application submitted successfully", "application_id": application_id, "status": "pending" }
      
@app.get("/users/{user_id}/applications")
def read_user_applications(user_id: int):
        return get_user_applications(user_id)
    
@app.patch("/applications/{application_id}/status")
def update_application(application_id: int, payload: ApplicationStatusUpdate):
        update_successful = update_application_status(application_id, payload.status)
        if not update_successful:
            raise HTTPException(
                status_code=404,
                detail="Application not found"
            )
        return {"message": "Application status updated successfully",
                "application_id": application_id,
                "new_status": payload.status
        }


@app.get("/users/{user_id}/recommendations", response_model=RecommendationsOut)
def read_recommendations(
    user_id: int,
    lat: float | None = Query(None, ge=-90, le=90),
    lon: float | None = Query(None, ge=-180, le=180),
    limit: int = Query(5, ge=1, le=20),
) -> RecommendationsOut:
    """Auditions picked for this user, best match first (AUD-23)."""
    profile = get_user_profile(user_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="User not found")

    events = []
    for event in get_all_events():
        found = event.model_copy()
        if lat is not None and lon is not None:
            found.distance_km = distance_km(lat, lon, event.lat, event.lon)
        events.append(found)

    result = recommend(profile.skills, profile.interests, events, limit)
    return RecommendationsOut(
        recommendations=[
            Recommendation(
                event=m.event,
                role=AuditionRole(
                    id=m.role.id,
                    role=m.role.role,
                    role_type=m.role.role_type,
                    required_skills=m.role.required_skills,
                    application_deadline=m.role.application_deadline,
                )
                if m.role
                else None,
                match_level=m.level,
                matched_skills=m.matched_skills,
                reason=m.reason,
            )
            for m in result["matches"]
        ],
        reason_source=result["reason_source"],
        ranked_by=result["ranked_by"],
        profile_incomplete=result["profile_incomplete"],
    )

