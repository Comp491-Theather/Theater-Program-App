"""Audition recommendations (AUD-23).

The AI (Google Gemini) does the recommending: it reads the performer's profile
and every open audition, then picks, ranks, rates and explains the best ones.
How we teach it lives in AI/matching.py.

If there's no API key, or the AI fails or answers with nothing usable, a simple
point system (below) ranks the auditions instead, so the app never breaks.
"""

from __future__ import annotations

import hashlib
import json
import logging
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from datetime import UTC, date, datetime

from AI.matching import RESPONSE_SCHEMA, build_prompt, check_answer
from config import AI_API_KEY, AI_MODEL
from database import get_connection

log = logging.getLogger(__name__)

GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
AI_TIMEOUT_SECONDS = 8
CACHE_SECONDS = 30 * 60  # reuse AI reasons for 30 min to save free-tier quota

# Points. Skills matter most; interests and distance break ties.
POINTS_PER_SKILL = 10
POINTS_ALL_SKILLS = 5  # bonus when you have every skill the role asks for
POINTS_PER_INTEREST = 3
POINTS_NEARBY = 3  # within 15 km
POINTS_SAME_AREA = 1  # within 40 km


@dataclass
class Role:
    id: int
    event_id: int
    role: str
    role_type: str | None
    required_skills: list[str]
    application_deadline: str | None


@dataclass
class Match:
    event: object  # an EventOut from main.py
    role: Role | None
    score: int
    matched_skills: list[str] = field(default_factory=list)
    matched_interests: list[str] = field(default_factory=list)
    reason: str = ""
    ai_level: str | None = None  # the AI's rating, when the AI picked this

    @property
    def has_every_skill(self) -> bool:
        return bool(self.role and self.role.required_skills and len(self.matched_skills) == len(self.role.required_skills))

    @property
    def level(self) -> str:
        """strong = has every skill, partial = some skills, general = no skill overlap."""
        if self.ai_level:
            # Trust the AI's rating, except it can't call something "strong"
            # when the performer is missing a skill the role needs.
            if self.ai_level == "strong" and not self.has_every_skill:
                return "partial" if self.matched_skills else "general"
            return self.ai_level
        if self.has_every_skill:
            return "strong"
        return "partial" if self.matched_skills else "general"


# --- matching words -------------------------------------------------------------

def _stem(word: str) -> str:
    """'Dancing' -> 'danc', 'singers' -> 'sing', so close words still match."""
    w = word.strip().casefold()
    for ending in ("ing", "ers", "er", "s"):
        if len(w) > len(ending) + 3 and w.endswith(ending):
            return w[: -len(ending)]
    return w


def _has_skill(have: str, need: str) -> bool:
    """'Dancing' covers 'dance'; 'Dramatic acting' covers 'acting',
    but plain 'Acting' does NOT cover 'dramatic acting'."""
    sh, sn = _stem(have), _stem(need)
    return sh == sn or sn in have.casefold()


def _same(a: str, b: str) -> bool:
    """True for 'Acting' vs 'dramatic acting', 'dance' vs 'dancing', etc."""
    sa, sb = _stem(a), _stem(b)
    return sa == sb or sa in b.casefold() or sb in a.casefold()


# --- loading roles --------------------------------------------------------------

def load_roles() -> dict[int, list[Role]]:
    """Every audition role that belongs to an event, grouped by event id."""
    connection = get_connection()
    try:
        rows = connection.execute(
            """
            SELECT id, event_id, role, role_type, required_skills, application_deadline
            FROM auditions
            WHERE event_id IS NOT NULL
            """
        ).fetchall()
    finally:
        connection.close()

    roles: dict[int, list[Role]] = {}
    for r in rows:
        roles.setdefault(r["event_id"], []).append(
            Role(
                id=r["id"],
                event_id=r["event_id"],
                role=r["role"],
                role_type=r["role_type"],
                required_skills=json.loads(r["required_skills"] or "[]"),
                application_deadline=r["application_deadline"],
            )
        )
    return roles


def _deadline_passed(role: Role, today: date) -> bool:
    if not role.application_deadline:
        return False
    try:
        return date.fromisoformat(role.application_deadline[:10]) < today
    except ValueError:
        return False


# --- step 1: scoring ------------------------------------------------------------

def score_auditions(
    skills: list[str],
    interests: list[str],
    events: list,
    roles_by_event: dict[int, list[Role]],
    now: datetime | None = None,
) -> list[Match]:
    """Best role per upcoming audition, highest score first.

    `events` should already have distance_km filled in when the user's location
    is known.
    """
    now = now or datetime.now(UTC)
    matches: list[Match] = []

    for event, open_roles in open_auditions(events, roles_by_event, now):
        candidates = open_roles or [None]  # an audition with no roles listed can still match on interests

        best: Match | None = None
        for role in candidates:
            needed = role.required_skills if role else []
            matched_skills = [need for need in needed if any(_has_skill(have, need) for have in skills)]

            targets = [event.genre or "", event.title]
            if role:
                targets += [role.role, role.role_type or ""]
            matched_interests = [i for i in interests if any(t and _same(i, t) for t in targets)]

            score = POINTS_PER_SKILL * len(matched_skills) + POINTS_PER_INTEREST * len(matched_interests)
            if needed and len(matched_skills) == len(needed):
                score += POINTS_ALL_SKILLS

            match = Match(event, role, score, matched_skills, matched_interests)
            if best is None or match.score > best.score:
                best = match

        if best is None or best.score == 0:
            continue

        km = getattr(event, "distance_km", None)
        if km is not None:
            best.score += POINTS_NEARBY if km <= 15 else POINTS_SAME_AREA if km <= 40 else 0
        matches.append(best)

    # Highest score first; ties go to the sooner audition.
    matches.sort(key=lambda m: (-m.score, m.event.starts_at))
    return matches


def soonest_auditions(events: list, roles_by_event: dict[int, list[Role]], now: datetime | None = None) -> list[Match]:
    """Fallback when the profile is too thin to match: just the next open auditions."""
    now = now or datetime.now(UTC)
    return [Match(event, roles[0] if roles else None, 0) for event, roles in open_auditions(events, roles_by_event, now)]


# --- the backup reasons ---------------------------------------------------------

def basic_reason(m: Match) -> str:
    """A plain reason, used when the AI isn't available."""
    if m.role and m.matched_skills:
        skills = " and ".join(s.lower() for s in m.matched_skills[:3])
        if m.has_every_skill:
            return f"You have every skill {m.role.role} needs: {skills}."
        return f"{m.role.role} needs {skills}, which you listed."
    if m.matched_interests:
        return f"Fits your interest in {m.matched_interests[0].lower()}."
    return "An open audition coming up soon."


# --- the AI -----------------------------------------------------------------------

def open_auditions(events: list, roles_by_event: dict[int, list[Role]], now: datetime) -> list[tuple[object, list[Role]]]:
    """Upcoming auditions with their roles that are still taking applications."""
    today = now.date()
    found = []
    for event in sorted(events, key=lambda e: e.starts_at):
        if event.event_type != "audition" or event.starts_at < now:
            continue
        all_roles = roles_by_event.get(event.id, [])
        open_roles = [r for r in all_roles if not _deadline_passed(r, today)]
        if all_roles and not open_roles:
            continue  # every role's deadline has passed
        found.append((event, open_roles))
    return found


def describe_for_ai(found: list[tuple[object, list[Role]]]) -> list[dict]:
    """The auditions, in the short form the AI reads."""
    return [
        {
            "id": event.id,
            "title": event.title,
            "genre": event.genre,
            "date": event.starts_at.date().isoformat(),
            "distance_km": round(event.distance_km) if getattr(event, "distance_km", None) is not None else None,
            "roles": [
                {
                    "id": r.id,
                    "role": r.role,
                    "role_type": r.role_type,
                    "skills_needed": r.required_skills,
                    "apply_by": r.application_deadline,
                }
                for r in roles
            ],
        }
        for event, roles in found
    ]


_cache: dict[str, tuple[float, list | None]] = {}


def ask_gemini(prompt: str) -> list | None:
    """Send the question to Gemini. Returns its parsed answer, or None on any problem."""
    if not AI_API_KEY:
        return None

    key = hashlib.sha256((AI_MODEL + prompt).encode()).hexdigest()
    cached = _cache.get(key)
    if cached and time.time() - cached[0] < CACHE_SECONDS:
        return cached[1]

    body = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,  # low = more consistent answers
            "responseMimeType": "application/json",
            "responseSchema": RESPONSE_SCHEMA,
        },
    }
    request = urllib.request.Request(
        GEMINI_URL.format(model=AI_MODEL),
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": AI_API_KEY},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=AI_TIMEOUT_SECONDS) as response:
            data = json.load(response)
        answer = json.loads(data["candidates"][0]["content"]["parts"][0]["text"])
    except urllib.error.HTTPError as err:
        # 400/404 usually means a bad model name, 403 a bad key, 429 the free-tier limit.
        log.warning("AI recommendations failed: HTTP %s %s", err.code, err.read()[:300])
        return None
    except Exception as err:  # timeout, no internet, unexpected reply
        log.warning("AI recommendations failed: %s", err)
        return None

    _cache[key] = (time.time(), answer)
    return answer


def ai_picks(
    skills: list[str],
    interests: list[str],
    found: list[tuple[object, list[Role]]],
    limit: int,
    ask=ask_gemini,
) -> list[Match] | None:
    """Let the AI choose and rank. None if it can't, so the backup takes over."""
    if not found:
        return None
    auditions = describe_for_ai(found)
    answer = ask(build_prompt(skills, interests, auditions, limit))
    if answer is None:
        return None
    picks = check_answer(answer, auditions, limit)
    if not picks:
        log.warning("AI recommendations failed: no usable picks in %s", str(answer)[:300])
        return None

    by_id = {event.id: (event, roles) for event, roles in found}
    matches = []
    for pick in picks:
        event, roles = by_id[pick["event_id"]]
        # Score the role the AI chose so we can show the skills that matched.
        # If it didn't choose one, use the role our points like best.
        scored = score_auditions(skills, interests, [event], {event.id: roles}) if roles else []
        role = next((r for r in roles if r.id == pick["role_id"]), None)
        if role is None and roles:
            role = scored[0].role if scored else roles[0]
        detail = score_auditions(skills, interests, [event], {event.id: [role]}) if role else []
        m = detail[0] if detail else Match(event, role, 0)
        m.ai_level = pick["level"]
        m.reason = pick["reason"]
        matches.append(m)
    return matches


# --- putting it together --------------------------------------------------------

def recommend(
    skills: list[str],
    interests: list[str],
    events: list,
    limit: int = 5,
    roles_by_event: dict[int, list[Role]] | None = None,
    ask=ask_gemini,
    now: datetime | None = None,
) -> dict:
    """What the /recommendations endpoint returns (before the events are serialized)."""
    now = now or datetime.now(UTC)
    roles_by_event = load_roles() if roles_by_event is None else roles_by_event
    found = open_auditions(events, roles_by_event, now)

    matches = ai_picks(skills, interests, found, limit, ask)
    ranked_by = "ai"
    if matches is None:
        ranked_by = "rules"
        matches = score_auditions(skills, interests, events, roles_by_event, now)[:limit]
        if not matches:
            matches = soonest_auditions(events, roles_by_event, now)[:limit]
        for m in matches:
            m.reason = basic_reason(m)

    return {
        "matches": matches,
        "reason_source": "ai" if ranked_by == "ai" else "basic",
        "ranked_by": ranked_by,
        "profile_incomplete": not skills,
    }
