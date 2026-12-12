"""How we teach the AI to recommend auditions (AUD-23).

We don't train a model from scratch. We use Google's Gemini and teach it with:
  1. PLAYBOOK  - the rules a good casting advisor follows.
  2. EXAMPLES  - worked examples of good recommendations.
Then Tests/recommendation_test.py checks its answers. When a test fails, we
improve the playbook or add an example here, and run the tests again.

This file only builds the question and checks the answer. Sending it to
Gemini happens in Services/recommendation_service.py.
"""

from __future__ import annotations

import json

LEVELS = ("strong", "partial", "general")
MAX_REASON_LENGTH = 180

PLAYBOOK = """\
You are a casting advisor in a theater app. You recommend auditions to one performer.

Rules, most important first:
1. Only recommend auditions from the list you are given. Use their exact ids.
2. Skills matter most. Prefer roles where the performer has the skills the role needs.
   A role needing 3 skills they have beats a role needing 1 skill they have.
3. Then their interests: a genre they like (e.g. Musical), or a role type (Lead, Ensemble, Supporting).
4. Then practical things: closer auditions and sooner deadlines win ties.
5. For each audition, pick the ONE role that fits the performer best.
6. Order your picks: every "strong" pick comes before every "partial" pick, and every
   "partial" pick before every "general" pick. Within a level, use rules 2 to 4.
7. Rate each pick:
   - "strong":  they have EVERY skill that role needs.
   - "partial": they have SOME of the skills.
   - "general": no skill overlap; it only fits their interests or is simply a good opening.
8. Write one friendly sentence (under 20 words) per pick, speaking to them as "you".
   Name their matching skills or interests. Never invent dates, pay, people, or details.
9. Be honest about fit. Only "strong" picks may be called a great, perfect or ideal fit.
   For "partial" picks, say which skill they have AND name one skill the role also wants.
   For "general" picks, say why it might still interest them.
10. If the performer has no skills listed, still recommend auditions that fit their interests,
   or the soonest auditions if they have no interests either.
11. Return at most the number of picks asked for, best first. Never repeat an audition.
"""

# Worked examples. Each one shows a performer, a few auditions, and a good answer.
EXAMPLES = [
    {
        "performer": {"skills": ["Singing", "Dancing"], "interests": ["Musical"]},
        "auditions": [
            {"id": 101, "title": "Chicago - Auditions", "genre": "musical", "distance_km": 5,
             "roles": [{"id": 1, "role": "Ensemble", "role_type": "Ensemble", "skills_needed": ["singing", "dancing"]}]},
            {"id": 102, "title": "Hamlet - Auditions", "genre": "drama", "distance_km": 3,
             "roles": [{"id": 2, "role": "Hamlet", "role_type": "Lead", "skills_needed": ["acting", "dramatic acting"]}]},
            {"id": 103, "title": "Annie - Auditions", "genre": "musical", "distance_km": 30,
             "roles": [{"id": 3, "role": "Annie", "role_type": "Lead", "skills_needed": ["singing", "acting"]}]},
        ],
        "answer": [
            {"event_id": 101, "role_id": 1, "level": "strong",
             "reason": "Your singing and dancing are exactly what the Chicago ensemble needs."},
            {"event_id": 103, "role_id": 3, "level": "partial",
             "reason": "Your singing suits Annie, though the role also asks for acting."},
            {"event_id": 102, "role_id": 2, "level": "general",
             "reason": "A close-by drama if you want to try something new."},
        ],
    },
    {
        "performer": {"skills": [], "interests": ["Comedy"]},
        "auditions": [
            {"id": 201, "title": "Noises Off - Auditions", "genre": "comedy", "distance_km": 12,
             "roles": [{"id": 4, "role": "Dotty", "role_type": "Lead", "skills_needed": ["acting", "comedy"]}]},
            {"id": 202, "title": "Macbeth - Auditions", "genre": "drama", "distance_km": 4,
             "roles": [{"id": 5, "role": "Witch", "role_type": "Supporting", "skills_needed": ["acting"]}]},
        ],
        "answer": [
            {"event_id": 201, "role_id": 4, "level": "general",
             "reason": "A comedy, which you said you love. Add your skills for sharper picks."},
            {"event_id": 202, "role_id": 5, "level": "general",
             "reason": "A nearby show with a supporting role, a good way to get on stage."},
        ],
    },
]


def build_prompt(skills: list[str], interests: list[str], auditions: list[dict], limit: int) -> str:
    """The full question we send: playbook, examples, then this performer."""
    examples = "\n\n".join(
        "Performer: " + json.dumps(ex["performer"]) + "\n"
        "Auditions: " + json.dumps(ex["auditions"]) + "\n"
        "Good answer: " + json.dumps(ex["answer"])
        for ex in EXAMPLES
    )
    return (
        PLAYBOOK
        + "\nExamples of good recommendations:\n\n"
        + examples
        + "\n\nNow do the same for this performer. Recommend up to "
        + str(limit)
        + " auditions.\n"
        + "Performer: " + json.dumps({"skills": skills, "interests": interests}) + "\n"
        + "Auditions: " + json.dumps(auditions)
    )


# The shape Gemini must answer in. Gemini enforces this for us.
RESPONSE_SCHEMA = {
    "type": "ARRAY",
    "items": {
        "type": "OBJECT",
        "properties": {
            "event_id": {"type": "INTEGER"},
            "role_id": {"type": "INTEGER", "nullable": True},
            "level": {"type": "STRING", "enum": list(LEVELS)},
            "reason": {"type": "STRING"},
        },
        "required": ["event_id", "level", "reason"],
    },
}


def check_answer(items: object, auditions: list[dict], limit: int) -> list[dict]:
    """Keep only valid picks: real ids, a role from that audition, no repeats.

    We never trust the AI blindly. Anything made up is dropped here.
    """
    if not isinstance(items, list):
        return []
    roles_of = {a["id"]: {r["id"] for r in a["roles"]} for a in auditions}
    picks: list[dict] = []
    seen: set[int] = set()
    for item in items:
        if not isinstance(item, dict):
            continue
        try:
            event_id = int(item["event_id"])
        except (KeyError, TypeError, ValueError):
            continue
        if event_id not in roles_of or event_id in seen:
            continue  # made-up audition, or a repeat
        role_id = item.get("role_id")
        role_id = int(role_id) if isinstance(role_id, (int, float)) and int(role_id) in roles_of[event_id] else None
        level = item.get("level") if item.get("level") in LEVELS else "general"
        reason = str(item.get("reason") or "").strip()
        if not reason or len(reason) > MAX_REASON_LENGTH:
            continue
        seen.add(event_id)
        picks.append({"event_id": event_id, "role_id": role_id, "level": level, "reason": reason})
        if len(picks) == limit:
            break
    return picks
