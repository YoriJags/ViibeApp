"""
Your rhythm (R1) and the morning after (R3).

Built only from the person's own readings (db.ratings, which are kept; check-ins
expire). Times are Lagos time, and a "night" runs 6 AM to 6 AM, so 1 AM on
Saturday belongs to Friday night.

R1  GET /me/rhythm           when you usually go out, how long, which nights
R3  GET /me/night-tomorrow   last night's rooms: your reading against how the
                             room actually peaked (from vibe_snapshots)

Nothing is estimated here. If there are too few nights, the endpoint says so
and the app shows an invitation instead of a guess.
"""
from datetime import datetime, timedelta, timezone
from statistics import median

from fastapi import APIRouter, Depends

from app.config import db
from app.services.auth import require_auth

router = APIRouter(tags=["rhythm"])

LAGOS = timedelta(hours=1)          # WAT, no daylight saving
MIN_NIGHTS = 3                       # below this, no pattern is claimed
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _lagos(ts: datetime) -> datetime:
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(timezone.utc) + LAGOS


def _night_key(ts: datetime) -> str:
    return (_lagos(ts) - timedelta(hours=6)).date().isoformat()


def _night_hour(ts: datetime) -> float:
    """Hours after 6 PM Lagos, so 1:30 AM is 7.5."""
    t = _lagos(ts)
    return ((t.hour + t.minute / 60 - 18) % 24)


@router.get("/me/rhythm")
async def get_my_rhythm(user: dict = Depends(require_auth)):
    since = datetime.now(timezone.utc) - timedelta(days=120)
    rows = await db.ratings.find(
        {"user_id": user["id"], "timestamp": {"$gte": since}},
        {"_id": 0, "venue_id": 1, "timestamp": 1, "vibe_score": 1},
    ).to_list(5000)

    nights: dict[str, dict] = {}
    for r in rows:
        ts = r.get("timestamp")
        if not isinstance(ts, datetime):
            continue
        h = _night_hour(ts)
        if h > 12:          # daytime readings are not part of a night out
            continue
        k = _night_key(ts)
        n = nights.setdefault(k, {"night": k, "first": h, "last": h, "venues": set(), "readings": 0})
        n["first"] = min(n["first"], h)
        n["last"] = max(n["last"], h)
        n["venues"].add(r.get("venue_id"))
        n["readings"] += 1

    count = len(nights)
    venue_ids = {v for n in nights.values() for v in n["venues"] if v}
    types: dict[str, int] = {}
    if venue_ids:
        async for v in db.venues.find({"id": {"$in": list(venue_ids)}}, {"_id": 0, "venue_type": 1}):
            t = v.get("venue_type")
            if t:
                types[t] = types.get(t, 0) + 1

    weekdays: dict[str, int] = {}
    for k in nights:
        d = DAYS[datetime.fromisoformat(k).weekday()]
        weekdays[d] = weekdays.get(d, 0) + 1

    recent = sorted(nights.values(), key=lambda n: n["night"], reverse=True)[:8]
    out = {
        "ready": count >= MIN_NIGHTS,
        "nights": count,
        "nights_needed": max(0, MIN_NIGHTS - count),
        "recent": [
            {"night": n["night"], "first_hour": round(n["first"], 2), "last_hour": round(n["last"], 2),
             "rooms": len(n["venues"]), "readings": n["readings"]}
            for n in recent
        ],
        "usual_out_hour": None, "usual_home_hour": None, "top_night": None, "top_types": [],
    }
    if count >= MIN_NIGHTS:
        out["usual_out_hour"] = round(median(n["first"] for n in nights.values()), 2)
        out["usual_home_hour"] = round(median(n["last"] for n in nights.values()), 2)
        out["top_night"] = max(weekdays, key=weekdays.get)
        out["top_types"] = [t for t, _ in sorted(types.items(), key=lambda x: -x[1])[:3]]
    return out


@router.get("/me/night-tomorrow")
async def get_night_tomorrow(user: dict = Depends(require_auth)):
    """Last night's rooms, your reading next to how each room really peaked."""
    now = datetime.now(timezone.utc)
    rows = await db.ratings.find(
        {"user_id": user["id"], "timestamp": {"$gte": now - timedelta(hours=36)}},
        {"_id": 0, "venue_id": 1, "timestamp": 1, "vibe_score": 1},
    ).sort("timestamp", 1).to_list(500)
    rows = [r for r in rows if isinstance(r.get("timestamp"), datetime) and _night_hour(r["timestamp"]) <= 12]
    if not rows:
        return {"night": None, "rooms": []}

    last_night = _night_key(rows[-1]["timestamp"])
    rows = [r for r in rows if _night_key(r["timestamp"]) == last_night]

    start_local = datetime.fromisoformat(last_night).replace(hour=18, tzinfo=timezone.utc)
    win_start = start_local - LAGOS
    win_end = win_start + timedelta(hours=12)

    mine: dict[str, dict] = {}
    for r in rows:
        m = mine.setdefault(r["venue_id"], {"venue_id": r["venue_id"], "your_first_hour": _night_hour(r["timestamp"]),
                                            "your_score": r.get("vibe_score")})
        m["your_last_score"] = r.get("vibe_score")

    rooms = []
    for vid, m in mine.items():
        v = await db.venues.find_one({"id": vid}, {"_id": 0, "name": 1, "venue_type": 1, "area": 1})
        snaps = await db.vibe_snapshots.find(
            {"venue_id": vid, "timestamp": {"$gte": win_start, "$lt": win_end}},
            {"_id": 0, "vibe_score": 1, "timestamp": 1},
        ).sort("vibe_score", -1).to_list(1)
        peak = snaps[0] if snaps else None
        rooms.append({
            **m,
            "your_first_hour": round(m["your_first_hour"], 2),
            "name": (v or {}).get("name", ""),
            "venue_type": (v or {}).get("venue_type"),
            "area": (v or {}).get("area"),
            "peak_score": peak.get("vibe_score") if peak else None,
            "peak_hour": round(_night_hour(peak["timestamp"]), 2) if peak else None,
        })
    return {"night": last_night, "rooms": rooms}


# ── R2 Called it ─────────────────────────────────────────────────────────────
# A reading "called it" when the scout saw the room before the crowd did:
#   * the room read CALL_GAP or more below them at that moment (latest snapshot
#     in the 30 minutes before), and
#   * within CALL_HORIZON the room rose to within CALL_MATCH of their reading
#     (or past it), and that rise reached at least Lit.
# Graded from recorded snapshots only. A reading with no snapshot before or
# after is not graded, never counted as a hit.
CALL_GAP = 15
CALL_MATCH = 8
CALL_MIN_PEAK = 65
CALL_HORIZON = timedelta(hours=3)


@router.get("/me/called-it")
async def get_called_it(user: dict = Depends(require_auth)):
    now = datetime.now(timezone.utc)
    rows = await db.ratings.find(
        {"user_id": user["id"], "timestamp": {"$gte": now - timedelta(days=60)},
         "vibe_score": {"$gte": CALL_MIN_PEAK - CALL_MATCH}},
        {"_id": 0, "venue_id": 1, "timestamp": 1, "vibe_score": 1},
    ).sort("timestamp", -1).to_list(300)

    hits, graded = [], 0
    for r in rows:
        ts, mine = r.get("timestamp"), r.get("vibe_score")
        if not isinstance(ts, datetime) or mine is None:
            continue
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        if now - ts < CALL_HORIZON:
            continue  # too soon to judge
        before = await db.vibe_snapshots.find_one(
            {"venue_id": r["venue_id"], "timestamp": {"$gte": ts - timedelta(minutes=30), "$lte": ts}},
            {"_id": 0, "vibe_score": 1}, sort=[("timestamp", -1)])
        after = await db.vibe_snapshots.find_one(
            {"venue_id": r["venue_id"], "timestamp": {"$gt": ts, "$lte": ts + CALL_HORIZON}},
            {"_id": 0, "vibe_score": 1, "timestamp": 1}, sort=[("vibe_score", -1)])
        if not before or not after:
            continue
        graded += 1
        room_then, room_peak = before["vibe_score"], after["vibe_score"]
        if (mine - room_then >= CALL_GAP and room_peak >= CALL_MIN_PEAK
                and room_peak >= mine - CALL_MATCH):
            lead = after["timestamp"]
            if lead.tzinfo is None:
                lead = lead.replace(tzinfo=timezone.utc)
            hits.append({"venue_id": r["venue_id"], "night": _night_key(ts),
                         "your_score": round(mine), "room_then": round(room_then),
                         "room_peak": round(room_peak),
                         "minutes_ahead": int((lead - ts).total_seconds() // 60)})

    names = {}
    ids = list({h["venue_id"] for h in hits})
    if ids:
        async for v in db.venues.find({"id": {"$in": ids}}, {"_id": 0, "id": 1, "name": 1}):
            names[v["id"]] = v.get("name", "")
    for h in hits:
        h["name"] = names.get(h["venue_id"], "")
    return {"count": len(hits), "graded": graded, "recent": hits[:5]}


# ── R4 Crew memory ───────────────────────────────────────────────────────────
# One shared recap of the crew's last night, made only from members' readings.
# Visible only to members (the crew is found by the caller's own id). Shown
# only when at least two members were out the same night; a solo night is not
# a crew memory.

@router.get("/crews/me/last-night")
async def get_crew_last_night(user: dict = Depends(require_auth)):
    crew = await db.crews.find_one({"members": user["id"]}, {"_id": 0, "id": 1, "name": 1, "members": 1})
    if not crew:
        return {"crew": None, "night": None}
    members = crew.get("members", [])
    now = datetime.now(timezone.utc)
    rows = await db.ratings.find(
        {"user_id": {"$in": members}, "timestamp": {"$gte": now - timedelta(hours=36)}},
        {"_id": 0, "user_id": 1, "venue_id": 1, "timestamp": 1, "vibe_score": 1},
    ).sort("timestamp", 1).to_list(2000)
    rows = [r for r in rows if isinstance(r.get("timestamp"), datetime) and _night_hour(r["timestamp"]) <= 12]
    if not rows:
        return {"crew": crew["name"], "night": None}

    night = _night_key(rows[-1]["timestamp"])
    rows = [r for r in rows if _night_key(r["timestamp"]) == night]
    out_ids = {r["user_id"] for r in rows}
    if len(out_ids) < 2:
        return {"crew": crew["name"], "night": None}

    names = {}
    async for u in db.users.find({"id": {"$in": list(out_ids)}}, {"_id": 0, "id": 1, "username": 1}):
        names[u["id"]] = u.get("username") or "A member"

    win_start = datetime.fromisoformat(night).replace(hour=18, tzinfo=timezone.utc) - LAGOS
    win_end = win_start + timedelta(hours=12)

    by_room: dict[str, dict] = {}
    for r in rows:
        room = by_room.setdefault(r["venue_id"], {"venue_id": r["venue_id"], "who": set(), "scores": [], "first": None})
        room["who"].add(r["user_id"])
        if r.get("vibe_score") is not None:
            room["scores"].append(r["vibe_score"])
        h = _night_hour(r["timestamp"])
        room["first"] = h if room["first"] is None else min(room["first"], h)

    rooms = []
    for vid, room in by_room.items():
        v = await db.venues.find_one({"id": vid}, {"_id": 0, "name": 1})
        peak = await db.vibe_snapshots.find_one(
            {"venue_id": vid, "timestamp": {"$gte": win_start, "$lt": win_end}},
            {"_id": 0, "vibe_score": 1}, sort=[("vibe_score", -1)])
        rooms.append({
            "venue_id": vid, "name": (v or {}).get("name", ""),
            "who": sorted(names.get(u, "A member") for u in room["who"]),
            "together": len(room["who"]) >= 2,
            "crew_avg": round(sum(room["scores"]) / len(room["scores"])) if room["scores"] else None,
            "peak_score": round(peak["vibe_score"]) if peak else None,
            "first_hour": round(room["first"], 2),
        })
    rooms.sort(key=lambda x: x["first_hour"])
    first = min(_night_hour(r["timestamp"]) for r in rows)
    last = max(_night_hour(r["timestamp"]) for r in rows)
    return {
        "crew": crew["name"], "night": night,
        "out": sorted(names.values()), "members": len(members),
        "first_hour": round(first, 2), "last_hour": round(last, 2),
        "readings": len(rows), "rooms": rooms,
    }


# ── R5 Your city's rhythm (monthly) ──────────────────────────────────────────
# A month of the person's own nights, as a few plain sentences' worth of facts.
# Every field is counted from their readings; anything without data is null and
# the app leaves that line out. Under two nights, nothing is claimed.

@router.get("/me/month")
async def get_my_month(month: str | None = None, user: dict = Depends(require_auth)):
    now_l = datetime.now(timezone.utc) + LAGOS
    try:
        y, m = (int(x) for x in month.split("-")) if month else (now_l.year, now_l.month)
        start_l = datetime(y, m, 1, 6, tzinfo=timezone.utc)
    except (ValueError, AttributeError):
        start_l = datetime(now_l.year, now_l.month, 1, 6, tzinfo=timezone.utc)
    end_l = (start_l.replace(day=28) + timedelta(days=4)).replace(day=1, hour=6)
    start, end = start_l - LAGOS, end_l - LAGOS

    rows = await db.ratings.find(
        {"user_id": user["id"], "timestamp": {"$gte": start, "$lt": end}},
        {"_id": 0, "venue_id": 1, "timestamp": 1, "vibe_score": 1},
    ).to_list(5000)
    rows = [r for r in rows if isinstance(r.get("timestamp"), datetime) and _night_hour(r["timestamp"]) <= 12]

    nights: dict[str, list] = {}
    for r in rows:
        nights.setdefault(_night_key(r["timestamp"]), []).append(r)
    label = start_l.strftime("%B %Y")
    if len(nights) < 2:
        return {"month": label, "ready": False, "nights": len(nights)}

    ids = list({r["venue_id"] for r in rows})
    venues = {}
    async for v in db.venues.find({"id": {"$in": ids}}, {"_id": 0, "id": 1, "name": 1, "area": 1, "venue_type": 1}):
        venues[v["id"]] = v

    def top(counter: dict):
        return max(counter, key=counter.get) if counter else None

    areas, kinds, rooms, days = {}, {}, {}, {}
    for k, rs in nights.items():
        d = DAYS[datetime.fromisoformat(k).weekday()]
        days[d] = days.get(d, 0) + 1
        for vid in {r["venue_id"] for r in rs}:
            v = venues.get(vid, {})
            if v.get("area"):
                areas[v["area"]] = areas.get(v["area"], 0) + 1
            if v.get("venue_type"):
                kinds[v["venue_type"]] = kinds.get(v["venue_type"], 0) + 1
            rooms[vid] = rooms.get(vid, 0) + 1

    best = max((r for r in rows if r.get("vibe_score") is not None), key=lambda r: r["vibe_score"], default=None)
    latest = max(rows, key=lambda r: _night_hour(r["timestamp"]))
    fav = top(rooms)
    return {
        "month": label, "ready": True, "nights": len(nights), "rooms": len(rooms), "readings": len(rows),
        "top_night": top(days), "top_area": top(areas), "top_kind": top(kinds),
        "favourite": {"venue_id": fav, "name": venues.get(fav, {}).get("name", ""), "nights": rooms[fav]} if fav else None,
        "usual_out_hour": round(median(min(_night_hour(r["timestamp"]) for r in rs) for rs in nights.values()), 2),
        "latest": {"hour": round(_night_hour(latest["timestamp"]), 2), "night": _night_key(latest["timestamp"])},
        "highest": {"name": venues.get(best["venue_id"], {}).get("name", ""), "score": round(best["vibe_score"])} if best else None,
    }
