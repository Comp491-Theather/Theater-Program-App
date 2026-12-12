"""Tests for the AI audition recommendations (AUD-23).

Run from the backend folder:

    python -m Tests.recommendation_test          safety tests + AI scorecard (needs AI_API_KEY in .env)
    python -m Tests.recommendation_test --rules  safety tests + scorecard for the backup point system

Safety tests use fake AI answers (good and bad) and never call the internet.
The scorecard gives sample performers to the real AI and grades its picks.
If a scorecard check fails, improve the playbook or examples in AI/matching.py
and run this again. That's how we "teach" the AI.
"""

from __future__ import annotations

import sys
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import Services.recommendation_service as rs
from AI.matching import build_prompt

NOW = datetime(2026, 12, 11, 12, 0, tzinfo=UTC)


# --- sample data (fixed, so results don't depend on the real database) -----------

def _event(id, title, genre, days, km, event_type="audition"):
    return SimpleNamespace(id=id, title=title, genre=genre, event_type=event_type,
                           starts_at=NOW + timedelta(days=days), distance_km=km)


def _role(id, event_id, role, role_type, skills, deadline_days):
    return rs.Role(id, event_id, role, role_type, skills, (NOW + timedelta(days=deadline_days)).date().isoformat())


EVENTS = [
    _event(1, "The Lion King - Auditions", "musical", 20, 10),
    _event(2, "Hamlet - Auditions", "drama", 14, 5),
    _event(3, "Romeo and Juliet - Auditions", "drama", 18, 20),
    _event(4, "Chicago - Auditions", "musical", 25, 8),
    _event(5, "A Midsummer Night's Dream - Auditions", "comedy", 9, 12),
    _event(6, "Our Town - Auditions", "drama", 16, 7),
    _event(7, "Wicked - Auditions", "musical", 30, 25),
    _event(8, "Les Miserables - Auditions", "musical", 12, 6),   # deadline already passed
    _event(9, "Cats - Auditions", "musical", -1, 4),             # already happened
    _event(10, "Phantom of the Opera", "musical", 5, 3, event_type="performance"),  # not an audition
]
ROLES = {
    1: [_role(11, 1, "Simba", "Lead", ["acting", "singing", "dancing"], 15)],
    2: [_role(12, 2, "Hamlet", "Lead", ["acting", "dramatic acting"], 10)],
    3: [_role(13, 3, "Juliet", "Lead", ["acting", "classical theater"], 12)],
    4: [_role(14, 4, "Ensemble", "Ensemble", ["singing", "dancing"], 20)],
    5: [_role(15, 5, "Puck", "Supporting", ["acting", "comedy", "movement"], 6)],
    6: [_role(16, 6, "Stage Manager", "Supporting", ["acting", "public speaking"], 11)],
    7: [_role(17, 7, "Ensemble", "Ensemble", ["singing", "dancing", "acting"], 25)],
    8: [_role(18, 8, "Valjean", "Lead", ["singing", "acting"], -1)],
    9: [_role(19, 9, "Grizabella", "Lead", ["singing"], -3)],
}
MUSICALS = {1, 4, 7}
NEVER = {8, 9, 10}


def run(skills, interests, ask, limit=5):
    return rs.recommend(skills, interests, EVENTS, limit, roles_by_event=ROLES, ask=ask, now=NOW)


def ids(result):
    return [m.event.id for m in result["matches"]]


# --- safety tests (fake AI, no internet) -------------------------------------------

def fake(answer):
    """A pretend AI that always gives `answer`, and remembers the question."""
    def ask(prompt):
        ask.prompt = prompt
        return answer
    ask.prompt = None
    return ask


def no_ai(prompt):
    return None


def safety_tests():
    results = []

    def check(name, ok):
        results.append((name, bool(ok)))

    # The AI only ever sees open auditions.
    spy = fake([])
    run(["Singing"], [], spy)
    sent = spy.prompt.split("Now do the same")[1]
    check("AI never sees past, closed or non-audition events",
          all(f'"id": {i},' not in sent for i in NEVER) and all(f'"id": {i},' in sent for i in (1, 2, 4)))

    # A good AI answer is used, in the AI's order.
    r = run(["Singing", "Dancing"], ["Musical"], fake([
        {"event_id": 4, "role_id": 14, "level": "strong", "reason": "Your singing and dancing fit."},
        {"event_id": 1, "role_id": 11, "level": "partial", "reason": "Simba needs your singing."},
    ]))
    check("Uses the AI's picks in the AI's order", ids(r) == [4, 1] and r["ranked_by"] == "ai")
    check("Shows the AI's reasons", r["matches"][0].reason == "Your singing and dancing fit.")
    check("Shows the skills that matched", r["matches"][0].matched_skills == ["singing", "dancing"])

    # Made-up auditions and repeats are dropped.
    r = run(["Singing"], [], fake([
        {"event_id": 999, "role_id": 1, "level": "strong", "reason": "Made up."},
        {"event_id": 8, "role_id": 18, "level": "strong", "reason": "Closed one."},
        {"event_id": 4, "role_id": 14, "level": "partial", "reason": "Good."},
        {"event_id": 4, "role_id": 14, "level": "partial", "reason": "Again."},
    ]))
    check("Drops made-up, closed and repeated picks", ids(r) == [4])

    # The AI can't call something a great match when a skill is missing.
    r = run(["Singing"], [], fake([{"event_id": 1, "role_id": 11, "level": "strong", "reason": "Great fit."}]))
    check("'strong' is corrected when a skill is missing", r["matches"][0].level == "partial")

    # A role from a different audition is replaced with a real one.
    r = run(["Singing"], [], fake([{"event_id": 4, "role_id": 11, "level": "partial", "reason": "Ok."}]))
    check("Wrong role id is replaced with the audition's own role", r["matches"][0].role.id == 14)

    # Too-long or empty reasons are dropped.
    r = run(["Singing"], [], fake([
        {"event_id": 4, "role_id": 14, "level": "partial", "reason": "x" * 400},
        {"event_id": 1, "role_id": 11, "level": "partial", "reason": ""},
        {"event_id": 7, "role_id": 17, "level": "partial", "reason": "Fine."},
    ]))
    check("Drops picks with empty or overly long reasons", ids(r) == [7])

    # Never more than asked for.
    many = [{"event_id": i, "role_id": None, "level": "general", "reason": "Ok."} for i in (1, 2, 3, 4, 5, 6, 7)]
    check("Never returns more picks than asked for", len(ids(run([], [], fake(many), limit=3))) == 3)

    # When the AI fails, the backup takes over.
    for label, answer in [("no answer", None), ("nonsense", "not a list"), ("only bad picks", [{"event_id": 999}])]:
        r = run(["Singing", "Dancing"], ["Musical"], fake(answer))
        check(f"Backup ranks when the AI gives {label}",
              r["ranked_by"] == "rules" and ids(r) and not set(ids(r)) & NEVER)

    check("Profile without skills is flagged", run([], ["Musical"], no_ai)["profile_incomplete"])
    check("The question includes the playbook and examples",
          "casting advisor" in build_prompt([], [], [], 5) and "Good answer" in build_prompt([], [], [], 5))
    return results


# --- the scorecard (real AI, or the backup with --rules) ---------------------------

def top_reasons_mention_skills(result, skills, n=3):
    words = [s.lower() for s in skills]
    reasons = [m.reason.lower() for m in result["matches"][:n]]
    return sum(any(w[:5] in r for w in words) for r in reasons) >= 2


SCORECARD = [
    ("Singer-dancer who loves musicals", ["Singing", "Dancing"], ["Musical"], [
        ("Top pick is a musical", lambda r: ids(r)[:1] and ids(r)[0] in MUSICALS),
        ("Top 3 are all musicals", lambda r: set(ids(r)[:3]) <= MUSICALS),
        ("Chicago ensemble rated a great match",
         lambda r: any(m.event.id == 4 and m.level == "strong" for m in r["matches"])),
        ("Reasons mention their skills", lambda r: top_reasons_mention_skills(r, ["singing", "dancing"])),
    ]),
    ("Shakespeare actor", ["Acting", "Classical theater", "Dramatic acting"], ["Drama", "Lead"], [
        ("Hamlet or Romeo and Juliet in the top 2", lambda r: {2, 3} & set(ids(r)[:2])),
        ("At least one great match", lambda r: any(m.level == "strong" for m in r["matches"])),
        ("Reasons mention their skills", lambda r: top_reasons_mention_skills(r, ["acting", "classical", "dramatic"])),
    ]),
    ("Physical comedian", ["Acting", "Comedy", "Movement"], ["Comedy"], [
        ("A Midsummer Night's Dream is the top pick", lambda r: ids(r)[:1] == [5]),
        ("Puck rated a great match", lambda r: r["matches"] and r["matches"][0].level == "strong"),
    ]),
    ("New user: no skills, likes musicals", [], ["Musical"], [
        ("Asks them to add skills", lambda r: r["profile_incomplete"]),
        ("Top pick is a musical", lambda r: ids(r)[:1] and ids(r)[0] in MUSICALS),
        ("Nothing rated a great match", lambda r: all(m.level != "strong" for m in r["matches"])),
    ]),
    ("Empty profile", [], [], [
        ("Still recommends something", lambda r: len(ids(r)) >= 1),
        ("Nothing rated a great match", lambda r: all(m.level != "strong" for m in r["matches"])),
    ]),
]

OVERSELLING = ("great fit", "perfect", "perfectly", "ideal", "exactly what")


def strong_first(r):
    """Every great match comes before any weaker match."""
    levels = [m.level for m in r["matches"]]
    return all(levels[i] == "strong" for i in range(levels.count("strong")))


def no_overselling(r):
    """Only great matches may be called a great or perfect fit."""
    return all(not any(w in m.reason.lower() for w in OVERSELLING) for m in r["matches"] if m.level != "strong")


EVERY_CASE = [
    ("Great matches are listed before weaker ones", strong_first),
    ("Doesn't oversell partial matches", no_overselling),
    ("Never picks past, closed or non-audition events", lambda r: not set(ids(r)) & NEVER),
    ("No more than 5 picks, no repeats", lambda r: len(ids(r)) <= 5 and len(ids(r)) == len(set(ids(r)))),
    ("Reasons are short and don't invent prices", lambda r: all(len(m.reason) <= 180 and "$" not in m.reason
                                                              for m in r["matches"])),
]


def scorecard(use_ai: bool):
    ask = rs.ask_gemini if use_ai else no_ai
    passed = total = 0
    for name, skills, interests, checks in SCORECARD:
        r = run(skills, interests, ask)
        print(f"\n{name}  (skills: {', '.join(skills) or 'none'}; interests: {', '.join(interests) or 'none'})")
        print(f"  ranked by: {r['ranked_by']}")
        for m in r["matches"]:
            role = m.role.role if m.role else "-"
            print(f"    {m.event.title[:34]:34} {role:13} {m.level:8} {m.reason}")
        for label, test in checks + EVERY_CASE:
            ok = bool(test(r))
            passed += ok
            total += 1
            print(f"  {'PASS' if ok else 'FAIL'}  {label}")
        if use_ai and r["ranked_by"] != "ai":
            print("  NOTE: the AI didn't answer, so this was ranked by the backup. Check AI_API_KEY and AI_MODEL.")
    return passed, total


def main():
    use_ai = "--rules" not in sys.argv

    print("=== Safety tests (fake AI answers, no internet) ===")
    safety = safety_tests()
    for name, ok in safety:
        print(f"  {'PASS' if ok else 'FAIL'}  {name}")
    safety_ok = all(ok for _, ok in safety)

    if use_ai and not rs.AI_API_KEY:
        print("\nNo AI_API_KEY in backend/.env, so the AI scorecard can't run.")
        print("Add your key, or run with --rules to grade the backup point system.")
        sys.exit(0 if safety_ok else 1)

    print(f"\n=== Scorecard: {'AI (' + rs.AI_MODEL + ')' if use_ai else 'backup point system'} ===")
    passed, total = scorecard(use_ai)
    print(f"\nSafety: {sum(ok for _, ok in safety)}/{len(safety)} passed")
    print(f"Scorecard: {passed}/{total} passed ({round(100 * passed / total)}%)")
    sys.exit(0 if safety_ok else 1)


if __name__ == "__main__":
    main()
