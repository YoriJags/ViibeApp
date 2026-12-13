"""
Wrapped: a night, a year, an event or a city, told from the record (PLAN.md H7).

  Attendee   per night or per year: nights out, places, scenes, areas, the
             biggest night they were inside for, the latest they arrived,
             what they scouted, verdicts given, best streak.
  Organiser  per event: who came and when (arrival curve), the gate, the live
             energy across the night and its peak, the verdict and afterglow.
  City       per week or per year: the events, the busiest night, the areas,
             the hottest moment, the most loved events.

Every figure comes from real visits (afterglow.real_visit: no walk-pasts, no
unverified automatic visits, no demo accounts) and real scouts' readings
(synthetic.real_only_filter). An empty period says so; nothing is padded.
"""
from collections import Counter
from datetime import datetime, timedelta, timezone

from app.services.afterglow import (
    DEMO_PREFIX, counts_as_inside, energy_timeline, event_summary, live_reading, real_visit, trending, window,
)
from app.services.crowd_flow import bucketize
from app.services.events import KIND_EVENT, _aware, is_held
from app.services.leave_timing import gate_consensus

LAGOS = timedelta(hours=1)          # WAT, no daylight saving
VISIT_HOURS = 4                     # an open visit's readings count for this long
BUCKET_MINUTES = 15


def night_of(ts: datetime) -> str:
    """The Lagos night a moment belongs to, noon to noon (notifications.night_key)."""
    return (_aware(ts) + LAGOS - timedelta(hours=12)).strftime("%Y-%m-%d")


def night_bounds(night: str) -> tuple[datetime, datetime]:
    """Noon Lagos on that date to noon the next day, in UTC."""
    start = datetime.strptime(night, "%Y-%m-%d").replace(tzinfo=timezone.utc) + timedelta(hours=12) - LAGOS
    return start, start + timedelta(days=1)


def year_bounds(year: int) -> tuple[datetime, datetime]:
    """1 January to 1 January, Lagos time."""
    start = datetime(year, 1, 1, tzinfo=timezone.utc) - LAGOS
    return start, datetime(year + 1, 1, 1, tzinfo=timezone.utc) - LAGOS


def _real_ratings(**q) -> dict:
    """Real scouts' live readings matching q. $and, not a merge: the real-only
    clause has its own user_id key and would overwrite a query by user."""
    from app.services.synthetic import real_only_filter
    return {"$and": [q, {"superseded": {"$ne": True}}, real_only_filter()]}


def _clock(ts: datetime) -> str:
    return (_aware(ts) + LAGOS).strftime("%I:%M %p").lstrip("0")


def _late_minutes(ts: datetime) -> int:
    """Minutes past 6pm Lagos, so 2am ranks later than 11pm."""
    local = _aware(ts) + LAGOS
    return ((local.hour - 18) % 24) * 60 + local.minute


# ── Attendee ────────────────────────────────────────────────────────────────

async def _visits(db, user_id: str, start: datetime, end: datetime) -> list[dict]:
    """
    Every place this person was inside, one per place per night.

    Check-ins are deleted four hours after they are made (TTL on expires_at),
    so on their own they can only ever describe tonight. A reading is kept, and
    a reading is only accepted from inside the venue, so it is proof of a visit
    too. Both are merged: first seen is the arrival, last seen the departure.
    """
    rows = await db.checkins.find(
        {"user_id": user_id, "created_at": {"$gte": start, "$lt": end}}, {"_id": 0},
    ).to_list(5000)
    seen: dict[tuple[str, str], dict] = {}

    def add(venue_id, came, left):
        came = _aware(came)
        key = (night_of(came), venue_id)
        v = seen.get(key)
        if v is None:
            seen[key] = {"venue_id": venue_id, "created_at": came, "left_at": _aware(left) if left else None}
            return
        v["created_at"] = min(v["created_at"], came)
        if left:
            left = _aware(left)
            v["left_at"] = left if v["left_at"] is None else max(v["left_at"], left)

    for c in rows:
        if real_visit(c):
            add(c["venue_id"], c["created_at"], c.get("left_at"))
    readings = await db.ratings.find(
        _real_ratings(user_id=user_id, timestamp={"$gte": start, "$lt": end}),
        {"_id": 0, "venue_id": 1, "timestamp": 1},
    ).to_list(20000)
    for r in readings:
        if r.get("venue_id") and r.get("timestamp"):
            add(r["venue_id"], r["timestamp"], None)  # open: the 4-hour visit window applies
    return list(seen.values())



async def attendee_wrapped(db, user_id: str, start: datetime, end: datetime) -> dict:
    if not user_id or str(user_id).startswith(DEMO_PREFIX):
        return {"empty": True}
    visits = await _visits(db, user_id, start, end)
    if not visits:
        return {"empty": True, "from": start.isoformat(), "to": end.isoformat()}

    ids = list({c["venue_id"] for c in visits})
    venues = {v["id"]: v for v in await db.venues.find(
        {"id": {"$in": ids}}, {"_id": 0, "id": 1, "name": 1, "venue_type": 1, "area": 1, "kind": 1},
    ).to_list(len(ids))}

    # One count per place per night, however many times they checked in.
    nights_at = {(night_of(c["created_at"]), c["venue_id"]) for c in visits}
    spot_nights = Counter(v for _, v in nights_at)
    scenes = Counter((venues.get(v) or {}).get("venue_type") for _, v in nights_at)
    areas = Counter((venues.get(v) or {}).get("area") for _, v in nights_at)

    biggest = None
    for c in visits:
        came = _aware(c["created_at"])
        left = _aware(c.get("left_at")) or came + timedelta(hours=VISIT_HOURS)
        top = await db.ratings.find(_real_ratings(venue_id=c["venue_id"], timestamp={"$gte": came, "$lte": left}),
                                    {"vibe_score": 1, "timestamp": 1}).sort("vibe_score", -1).to_list(1)
        if top and (biggest is None or top[0]["vibe_score"] > biggest["peak"]):
            v = venues.get(c["venue_id"]) or {}
            biggest = {"venue_id": c["venue_id"], "name": v.get("name"), "peak": round(top[0]["vibe_score"]),
                       "night": night_of(c["created_at"]), "at": _clock(top[0]["timestamp"])}

    latest = max(visits, key=lambda c: _late_minutes(c["created_at"]))
    rated = await db.ratings.find(_real_ratings(user_id=user_id, timestamp={"$gte": start, "$lt": end}),
                                  {"venue_id": 1}).to_list(20000)
    streak = await db.streaks.find_one({"user_id": user_id}, {"longest_streak": 1})

    def name(vid):
        return (venues.get(vid) or {}).get("name")

    return {
        "empty": False, "from": start.isoformat(), "to": end.isoformat(),
        "nights_out": len({n for n, _ in nights_at}),
        "places": len(spot_nights),
        "events": sum(1 for v in spot_nights if (venues.get(v) or {}).get("kind") == KIND_EVENT),
        "top_spots": [{"venue_id": v, "name": name(v), "nights": n} for v, n in spot_nights.most_common(3)],
        "scenes": [{"scene": s, "nights": n} for s, n in scenes.most_common() if s],
        "areas": [{"area": a, "nights": n} for a, n in areas.most_common(3) if a],
        "biggest_night": biggest,
        "latest_arrival": {"name": name(latest["venue_id"]), "at": _clock(latest["created_at"]),
                           "night": night_of(latest["created_at"])},
        "scouting": {"readings": len(rated), "places": len({r["venue_id"] for r in rated})},
        "verdicts_given": await db.event_verdicts.count_documents(
            {"user_id": user_id, "created_at": {"$gte": start, "$lt": end}}),
        "best_streak": (streak or {}).get("longest_streak", 0),
    }


# ── Organiser ───────────────────────────────────────────────────────────────

async def event_wrapped(db, event: dict, now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    w = window(event)
    if not w:
        return {"empty": True}
    start, end = w
    span_end = min(end, now)
    rows = await db.checkins.find({"venue_id": event["id"]}, {"_id": 0}).to_list(20000)
    first_in: dict[str, datetime] = {}
    for c in rows:
        if counts_as_inside(c, start, end):
            t = _aware(c["created_at"])
            if c["user_id"] not in first_in or t < first_in[c["user_id"]]:
                first_in[c["user_id"]] = t
    curve_from = start - timedelta(hours=1)
    arrivals = bucketize(list(first_in.values()), curve_from, span_end, BUCKET_MINUTES)
    busiest = max(arrivals, key=lambda b: b["count"]) if arrivals and first_in else None

    ratings = await db.ratings.find(
        _real_ratings(venue_id=event["id"], timestamp={"$gte": start, "$lte": end}),
        {"vibe_score": 1, "gate": 1, "timestamp": 1},
    ).to_list(20000)
    gates = [r["gate"] for r in ratings if r.get("gate")]

    return {
        "empty": not first_in and not ratings,
        "event": {"id": event["id"], "name": event.get("name"), "starts_at": start.isoformat(), "ends_at": end.isoformat()},
        "inside": len(first_in),
        "arrivals": arrivals,
        "busiest_arrival": busiest,
        "gate": {"consensus": gate_consensus(gates), "readings": len(gates),
                 "breakdown": {g: gates.count(g) for g in ("clear", "slow", "blocked")}},
        "energy": await energy_timeline(db, event, now),
        "live": await live_reading(db, event),
        "verdict": await event_summary(db, event),
    }


# ── City ────────────────────────────────────────────────────────────────────

async def city_wrapped(db, city: str, start: datetime, end: datetime) -> dict:
    city = city.lower()
    venues = {v["id"]: v for v in await db.venues.find(
        {"city": city}, {"_id": 0, "id": 1, "name": 1, "area": 1, "kind": 1, "ends_at": 1,
                         "approved": 1, "hidden_for_review": 1, "source": 1, "partner_id": 1},
    ).to_list(50000)}
    ids = list(venues)
    rows = await db.checkins.find({"venue_id": {"$in": ids}, "created_at": {"$gte": start, "$lt": end}},
                                  {"_id": 0}).to_list(200000)
    seen = {(c["user_id"], c["venue_id"], night_of(c["created_at"])) for c in rows if real_visit(c)}
    nights = Counter(n for _, _, n in seen)
    areas = Counter((venues.get(v) or {}).get("area") for _, v, _ in seen)

    hottest = await db.ratings.find(
        _real_ratings(venue_id={"$in": ids}, timestamp={"$gte": start, "$lt": end}),
        {"venue_id": 1, "vibe_score": 1, "timestamp": 1},
    ).sort("vibe_score", -1).to_list(1)
    scouts = await db.ratings.distinct(
        "user_id", _real_ratings(venue_id={"$in": ids}, timestamp={"$gte": start, "$lt": end}))
    events = [v for v in venues.values() if v.get("kind") == KIND_EVENT and not is_held(v)
              and v.get("ends_at") and start <= _aware(v["ends_at"]) < end]
    now = min(end, datetime.now(timezone.utc))
    days = max(1, (now - start).days + 1)
    loved = (await trending(db, city, days, now))["most_loved"]

    busiest = nights.most_common(1)
    hot = hottest[0] if hottest else None
    return {
        "empty": not seen and not hottest,
        "city": city, "from": start.isoformat(), "to": end.isoformat(),
        "visits": len(seen),
        "people_out": len({u for u, _, _ in seen}),
        "scouts": len(scouts),
        "events": len(events),
        "busiest_night": {"night": busiest[0][0], "visits": busiest[0][1]} if busiest else None,
        "areas": [{"area": a, "visits": n} for a, n in areas.most_common(5) if a],
        "hottest_moment": {"venue_id": hot["venue_id"], "name": (venues.get(hot["venue_id"]) or {}).get("name"),
                           "peak": round(hot["vibe_score"]), "night": night_of(hot["timestamp"]),
                           "at": _clock(hot["timestamp"])} if hot else None,
        "most_loved": [r for r in loved if start <= datetime.fromisoformat(r["ends_at"]) < end][:5],
    }
