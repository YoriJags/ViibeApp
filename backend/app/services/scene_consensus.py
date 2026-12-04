"""
Scene consensus: what scouts in the room are saying about the thing that
makes this kind of venue (screen plan G5, the per-scene module).

Every rating carries one scene answer (RateVibeModal, VENUE_DIMENSION):
the set for clubs, raves and festivals; service for lounges; crowd response
for concerts; the crowd for block parties; atmosphere for bars. It already
feeds the score (services/vibe.calculate_vibe_score); this summarises it so
the venue page can say "The set: killing it, 5 of 7 scouts".

Only real scouts, only recent readings: a stale or demo answer would describe
a night nobody measured.
"""
from collections import Counter
from datetime import datetime, timedelta, timezone

WINDOW_MINUTES = 90

# The answers each scene question accepts, lowest to highest.
SCENE_ANSWERS = {
    "set": ["mellow", "good_set", "killing_it"],
    "service": ["slow_service", "decent_service", "on_point"],
    "crowd_response": ["flat_crowd", "building_crowd", "going_off"],
    "movement": ["standing_around", "mixed_movement", "packed_dancing"],
    "atmosphere": ["quiet_atm", "decent_atm", "loud_alive"],
}
QUESTION_FOR_TYPE = {
    "club": "set", "rave": "set", "festival": "set",
    "lounge": "service",
    "concert": "crowd_response", "event": "crowd_response",
    "block_party": "movement",
    "bar": "atmosphere",
}


def summarise(venue_type: str, answers: list[str]) -> dict | None:
    """
    The leading answer to this venue type's question, from a list of recent
    scene answers. None when the type has no question. A tie goes to the
    lower answer, so the summary never rounds a split room upward.
    """
    question = QUESTION_FOR_TYPE.get(venue_type)
    if not question:
        return None
    valid = SCENE_ANSWERS[question]
    counted = Counter(a for a in answers if a in valid)
    total = sum(counted.values())
    if not total:
        return {"question": question, "answer": None, "count": 0, "total": 0, "window_minutes": WINDOW_MINUTES}
    best = max(valid, key=lambda a: (counted[a], -valid.index(a)))
    return {"question": question, "answer": best, "count": counted[best], "total": total,
            "window_minutes": WINDOW_MINUTES}


async def scene_consensus(db, venue: dict, now: datetime | None = None) -> dict | None:
    """The summary for one venue, from real scouts' ratings in the last 90 minutes."""
    from app.services.synthetic import real_only_filter
    question = QUESTION_FOR_TYPE.get(venue.get("venue_type") or "")
    if not question:
        return None
    since = (now or datetime.now(timezone.utc)) - timedelta(minutes=WINDOW_MINUTES)
    rows = await db.ratings.find(
        {"venue_id": venue["id"], "timestamp": {"$gte": since}, "superseded": {"$ne": True},
         "venue_specific": {"$in": SCENE_ANSWERS[question]}, **real_only_filter()},
        {"venue_specific": 1},
    ).to_list(500)
    return summarise(venue.get("venue_type") or "", [r["venue_specific"] for r in rows])
