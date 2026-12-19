"""
Afterglow: how an event felt to the people who were there, and what it meant
to the people who were not (PLAN.md section H).

  Verdicts   Only people VIIBE saw inside the event's grounds during it can
             give one (a reading, a manual check-in, or an automatic one with
             a verified position that outlasted a walk-past). One per person, open from
             the end of the event for 72 hours.
  Score      The verdicts against the live readings scouts took during the
             event: better in memory, held up, or didn't hold up. Shown only
             with enough verdicts and live readings behind it.
  Trending   The city's most loved events and the ones best in memory,
             verified verdicts only.
  Missed     The morning after, people who showed interest but were not
             inside see how the night really went, and when the next one is.

Truth first: nothing here counts a demo account, a walk-past, or anyone who
was not inside; a summary with too few verdicts says so instead of guessing.
"""
from datetime import datetime, timedelta, timezone

from app.services.events import KIND_EVENT, _aware, _has_contact, _bad_text, is_held
from app.services.presence import SOURCE_AUTO, PASS_THROUGH_MINUTES

OPEN_FOR = timedelta(hours=72)
EARLY_ARRIVAL = timedelta(hours=1)      # a check-in just before doors still counts
MIN_VERDICTS = 5                         # below this, no public score
DELTA_BAND = 8                           # points either side of the live score = "held up"
DEMO_PREFIX = "demo-scout-"

OVERALL = {"unforgettable": 100, "great": 80, "good": 60, "meh": 35, "bad": 10}
ASPECTS = ("sound", "crowd", "value", "entry")
TEXT_LIMIT = 280


# ── Who may give a verdict ──────────────────────────────────────────────────

def window(event: dict) -> tuple[datetime, datetime] | None:
    start, end = _aware(event.get("starts_at")), _aware(event.get("ends_at"))
    return (start, end) if start and end else None


def verdict_open(event: dict, now: datetime | None = None) -> bool:
    now = now or datetime.now(timezone.utc)
    w = window(event)
    return bool(w) and w[1] <= now <= w[1] + OPEN_FOR


def real_visit(checkin: dict, until: datetime | None = None) -> bool:
    """
    Someone was really there: not a walk-past, and an automatic visit had a
    verified position and outlasted a walk-past. A manual check-in passed the
    geofence when it was made. `until` stands in for a visit still open.
    """
    created = _aware(checkin.get("created_at"))
    if created is None or checkin.get("pass_through") is True:
        return False
    if str(checkin.get("user_id", "")).startswith(DEMO_PREFIX):
        return False
    if checkin.get("source") == SOURCE_AUTO:
        if checkin.get("verified") is not True:
            return False
        left = _aware(checkin.get("left_at")) or until or datetime.now(timezone.utc)
        return (left - created).total_seconds() / 60 >= PASS_THROUGH_MINUTES
    return True


def counts_as_inside(checkin: dict, start: datetime, end: datetime) -> bool:
    """A real visit during the event: not a walk-past, not before or after it."""
    created = _aware(checkin.get("created_at"))
    if created is None or not (start - EARLY_ARRIVAL <= created <= end):
        return False
    return real_visit(checkin, until=end)


def _readings_inside(event: dict, start: datetime, end: datetime) -> dict:
    """
    Readings taken at the event while it was on. A reading is only accepted
    from inside the geofence and is kept, while a check-in is deleted four
    hours after it is made, so by the next morning readings are the proof left.
    """
    return {"venue_id": event["id"], "synthetic": {"$ne": True},
            "timestamp": {"$gte": start - EARLY_ARRIVAL, "$lte": end}}


async def was_inside(db, user_id: str, event: dict) -> bool:
    w = window(event)
    if not w or not user_id or str(user_id).startswith(DEMO_PREFIX):
        return False
    rows = await db.checkins.find({"venue_id": event["id"], "user_id": user_id}).to_list(50)
    if any(counts_as_inside(c, *w) for c in rows):
        return True
    return await db.ratings.find_one({**_readings_inside(event, *w), "user_id": user_id}) is not None


async def eligibility(db, user_id: str, event: dict, now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    if event.get("kind") != KIND_EVENT:
        return {"eligible": False, "reason": "Only events take verdicts."}
    w = window(event)
    if not w or now < w[1]:
        return {"eligible": False, "reason": "Verdicts open when the event ends."}
    if now > w[1] + OPEN_FOR:
        return {"eligible": False, "reason": "Verdicts for this event have closed."}
    # Before was_inside: the check-in behind a given verdict may be gone by now.
    if await db.event_verdicts.find_one({"event_id": event["id"], "user_id": user_id}):
        return {"eligible": False, "reason": "You already gave your verdict.", "given": True}
    if not await was_inside(db, user_id, event):
        return {"eligible": False, "reason": "Only people who were inside can give a verdict."}
    return {"eligible": True, "closes_at": (w[1] + OPEN_FOR).isoformat()}


def validate_verdict(payload: dict) -> list[str]:
    problems = []
    if payload.get("overall") not in OVERALL:
        problems.append(f"Overall must be one of: {', '.join(OVERALL)}.")
    if not isinstance(payload.get("again"), bool):
        problems.append("Say whether you would go again.")
    aspects = payload.get("aspects") or {}
    if not isinstance(aspects, dict) or any(k not in ASPECTS or v not in ("up", "down") for k, v in aspects.items()):
        problems.append(f"Aspects are {', '.join(ASPECTS)}, each up or down.")
    text = payload.get("text")
    if text is not None:
        if not isinstance(text, str) or len(text) > TEXT_LIMIT or _bad_text(text):
            problems.append(f"The line can be at most {TEXT_LIMIT} characters, without < or >.")
        elif _has_contact(text):
            problems.append("The line cannot contain links or phone numbers.")
    return problems


# ── What the verdicts say ───────────────────────────────────────────────────

async def live_reading(db, event: dict) -> dict | None:
    """The live energy real scouts reported during the event: average and peak."""
    from app.services.synthetic import real_only_filter
    w = window(event)
    if not w:
        return None
    rows = await db.ratings.find(
        {"venue_id": event["id"], "timestamp": {"$gte": w[0], "$lte": w[1]},
         "superseded": {"$ne": True}, **real_only_filter()},
        {"vibe_score": 1, "timestamp": 1},
    ).to_list(5000)
    scores = [r["vibe_score"] for r in rows if isinstance(r.get("vibe_score"), (int, float))]
    if not scores:
        return None
    peak_row = max(rows, key=lambda r: r.get("vibe_score") or 0)
    peak_at = _aware(peak_row.get("timestamp"))
    return {"average": round(sum(scores) / len(scores), 1), "peak": round(max(scores), 1),
            "peak_at": peak_at.isoformat() if peak_at else None, "readings": len(scores)}


TIMELINE_MINUTES = 15


async def energy_timeline(db, event: dict, now: datetime | None = None) -> list[dict]:
    """Real scouts' average every 15 minutes from start to end; None where nobody read."""
    from app.services.synthetic import real_only_filter
    w = window(event)
    if not w:
        return []
    start, end = w[0], min(w[1], now or datetime.now(timezone.utc))
    if end <= start:
        return []
    rows = await db.ratings.find(
        {"$and": [{"venue_id": event["id"], "timestamp": {"$gte": start, "$lte": w[1]}},
                  {"superseded": {"$ne": True}}, real_only_filter()]},
        {"vibe_score": 1, "timestamp": 1},
    ).to_list(20000)
    size = timedelta(minutes=TIMELINE_MINUTES)
    buckets = [[] for _ in range(int((end - start) / size) + 1)]
    for r in rows:
        t = _aware(r.get("timestamp"))
        if isinstance(r.get("vibe_score"), (int, float)) and t and start <= t <= end:
            buckets[min(int((t - start) / size), len(buckets) - 1)].append(r["vibe_score"])
    return [{"at": (start + i * size).isoformat(),
             "average": round(sum(b) / len(b), 1) if b else None, "readings": len(b)}
            for i, b in enumerate(buckets)]


async def stay(db, user_id: str, event: dict) -> dict:
    """
    When VIIBE first saw this person inside the event and when they left (the
    end if still in). With only readings left the departure is not known:
    stay_basis "readings" means first to last reading, so "at least", and
    inside_until is None when there was just one.
    """
    nothing = {"inside_since": None, "inside_until": None, "stay_basis": None}
    w = window(event)
    if not w:
        return nothing
    rows = await db.checkins.find({"venue_id": event["id"], "user_id": user_id}).to_list(50)
    inside = [c for c in rows if counts_as_inside(c, *w)]
    read = [_aware(r["timestamp"]) for r in await db.ratings.find(
        {**_readings_inside(event, *w), "user_id": user_id}, {"timestamp": 1}).to_list(500)]
    if inside:
        since = min([_aware(c["created_at"]) for c in inside] + read)
        until = max([min(_aware(c.get("left_at")) or w[1], w[1]) for c in inside] + read)
        return {"inside_since": since.isoformat(), "inside_until": until.isoformat(), "stay_basis": "visit"}
    if not read:
        return nothing
    since, until = min(read), max(read)
    return {"inside_since": since.isoformat(), "inside_until": until.isoformat() if until > since else None,
            "stay_basis": "readings"}


async def nights_for(db, user_id: str, now: datetime | None = None, limit: int = 30) -> list[dict]:
    """The ended events this person was inside, latest first, with their verdict if given."""
    now = now or datetime.now(timezone.utc)
    if not user_id or str(user_id).startswith(DEMO_PREFIX):
        return []
    given = {v["event_id"]: v for v in await db.event_verdicts.find(
        {"user_id": user_id}, {"_id": 0, "event_id": 1, "overall": 1}).to_list(2000)}
    ids = set(given) | set(await db.ratings.distinct("venue_id", {"user_id": user_id}))
    ids |= set(await db.checkins.distinct("venue_id", {"user_id": user_id}))
    events = await db.venues.find(
        {"id": {"$in": list(ids)}, "kind": KIND_EVENT, "ends_at": {"$lte": now}}, {"_id": 0},
    ).sort("ends_at", -1).to_list(500)
    out = []
    for e in events:
        if is_held(e) or not (e["id"] in given or await was_inside(db, user_id, e)):
            continue
        mine = given.get(e["id"])
        out.append({"event": e, "overall": mine["overall"] if mine else None,
                    "can_give_verdict": not mine and verdict_open(e, now)})
        if len(out) == limit:
            break
    return out


def summarise(verdicts: list[dict], live: dict | None) -> dict:
    """
    The public summary. With fewer than MIN_VERDICTS it carries the count and
    nothing else, so a handful of friends cannot set an event's reputation.
    """
    n = len(verdicts)
    out = {"verdicts": n, "enough": n >= MIN_VERDICTS, "live": live}
    if n < MIN_VERDICTS:
        return out
    score = round(sum(OVERALL[v["overall"]] for v in verdicts) / n, 1)
    again = round(100 * sum(1 for v in verdicts if v.get("again")) / n)
    aspects = {}
    for a in ASPECTS:
        votes = [v["aspects"][a] for v in verdicts if (v.get("aspects") or {}).get(a)]
        if votes:
            aspects[a] = {"up": round(100 * votes.count("up") / len(votes)), "votes": len(votes)}
    out.update({"score": score, "would_go_again": again, "aspects": aspects})
    if live:
        delta = round(score - live["average"], 1)
        out["afterglow"] = {
            "delta": delta,
            "label": ("better_in_memory" if delta > DELTA_BAND
                      else "didnt_hold_up" if delta < -DELTA_BAND else "held_up"),
        }
    return out


async def event_summary(db, event: dict) -> dict:
    verdicts = await db.event_verdicts.find({"event_id": event["id"]}, {"_id": 0}).to_list(10000)
    return summarise(verdicts, await live_reading(db, event))


# ── The city ────────────────────────────────────────────────────────────────

async def trending(db, city: str, days: int = 7, now: datetime | None = None) -> dict:
    """Most loved and best in memory among events that ended in the last `days`."""
    now = now or datetime.now(timezone.utc)
    events = await db.venues.find(
        {"kind": KIND_EVENT, "city": city.lower(), "ends_at": {"$gte": now - timedelta(days=days), "$lte": now}},
        {"_id": 0},
    ).to_list(500)
    rows = []
    for e in events:
        if is_held(e):
            continue
        s = await event_summary(db, e)
        if s["enough"]:
            rows.append({"id": e["id"], "name": e["name"], "venue_type": e.get("venue_type"),
                         "area": e.get("area"), "ends_at": _aware(e["ends_at"]).isoformat(), **s})
    loved = sorted(rows, key=lambda r: (r["score"], r["verdicts"]), reverse=True)[:10]
    memory = sorted([r for r in rows if r.get("afterglow")], key=lambda r: r["afterglow"]["delta"], reverse=True)
    return {"city": city, "days": days, "most_loved": loved,
            "best_in_memory": [r for r in memory if r["afterglow"]["delta"] > DELTA_BAND][:10]}


# ── What you missed ─────────────────────────────────────────────────────────

INTEREST_DAYS = 14


async def interested_in(db, user_id: str, event: dict, now: datetime | None = None) -> bool:
    """Viewed it, asked for directions, set an alert or saved it in the last two weeks."""
    now = now or datetime.now(timezone.utc)
    since = now - timedelta(days=INTEREST_DAYS)
    if await db.venue_intent_events.find_one({"venue_id": event["id"], "user_id": user_id, "ts": {"$gte": since}}):
        return True
    if await db.venue_alerts.find_one({"venue_id": event["id"], "user_id": user_id}):
        return True
    return bool(await db.lobby.find_one({"venue_id": event["id"], "user_id": user_id}))


def worth_telling(summary: dict) -> bool:
    """Only a night that really went off: a strong verdict, or a Peak live reading."""
    live = summary.get("live") or {}
    return (summary.get("enough") and summary.get("score", 0) >= 70) or live.get("peak", 0) >= 85


async def next_date(db, event: dict, now: datetime | None = None) -> dict | None:
    """The next listed event at the same place, or by the same host, if there is one."""
    now = now or datetime.now(timezone.utc)
    ors = [{"place_id": event["place_id"]}] if event.get("place_id") else []
    if event.get("organiser_name"):
        ors.append({"organiser_name": event["organiser_name"]})
    if not ors:
        return None
    nxt = await db.venues.find(
        {"kind": KIND_EVENT, "id": {"$ne": event["id"]}, "starts_at": {"$gt": now}, "$or": ors,
         "approved": {"$ne": False}, "hidden_for_review": {"$ne": True}},
        {"_id": 0, "id": 1, "name": 1, "starts_at": 1},
    ).sort("starts_at", 1).to_list(1)
    if not nxt:
        return None
    return {"id": nxt[0]["id"], "name": nxt[0]["name"], "starts_at": _aware(nxt[0]["starts_at"]).isoformat()}


async def missed_for(db, user_id: str, city: str, now: datetime | None = None) -> list[dict]:
    """Events from the last 36 hours this person cared about, was not inside, and that went off."""
    now = now or datetime.now(timezone.utc)
    events = await db.venues.find(
        {"kind": KIND_EVENT, "city": city.lower(), "ends_at": {"$gte": now - timedelta(hours=36), "$lte": now}},
        {"_id": 0},
    ).to_list(200)
    out = []
    for e in events:
        if is_held(e):
            continue
        if not await interested_in(db, user_id, e, now) or await was_inside(db, user_id, e):
            continue
        s = await event_summary(db, e)
        if not worth_telling(s):
            continue
        out.append({"id": e["id"], "name": e["name"], "venue_type": e.get("venue_type"), "area": e.get("area"),
                    "summary": s, "next": await next_date(db, e, now)})
    return out


# ── The morning after ───────────────────────────────────────────────────────

PROMPT_HOUR, MISSED_HOUR = 10, 11       # Lagos time


async def _attendees(db, event: dict) -> set[str]:
    rows = await db.checkins.find({"venue_id": event["id"]}, {"user_id": 1}).to_list(5000)
    ids = {r.get("user_id") for r in rows}
    w = window(event)
    if w:
        ids |= set(await db.ratings.distinct("user_id", _readings_inside(event, *w)))
    return {u for u in ids if u and not str(u).startswith(DEMO_PREFIX)}


async def _interested(db, event: dict, since: datetime) -> set[str]:
    ids = set()
    for coll, q in ((db.venue_intent_events, {"ts": {"$gte": since}}), (db.venue_alerts, {}), (db.lobby, {})):
        async for r in coll.find({"venue_id": event["id"], **q}, {"user_id": 1}):
            if r.get("user_id") and not str(r["user_id"]).startswith(DEMO_PREFIX):
                ids.add(r["user_id"])
    return ids


async def afterglow_prompt_pass(db, send, first_time, now: datetime | None = None) -> int:
    """Ask everyone verified inside last night's events for their verdict. Once per person per event."""
    now = now or datetime.now(timezone.utc)
    events = await db.venues.find(
        {"kind": KIND_EVENT, "ends_at": {"$gte": now - timedelta(hours=24), "$lte": now}}, {"_id": 0},
    ).to_list(500)
    sent = 0
    for e in events:
        if is_held(e):
            continue
        for uid in await _attendees(db, e):
            if not (await eligibility(db, uid, e, now))["eligible"]:
                continue
            if not await first_time(f"afterglow:{e['id']}:{uid}"):
                continue
            await send(uid, f"How was {e['name']}?",
                       "You were there. Give your verdict and see how everyone else felt.",
                       {"type": "afterglow_prompt", "event_id": e["id"]})
            sent += 1
    return sent


async def missed_pass(db, send, first_time, night: str, now: datetime | None = None) -> int:
    """
    Tell people who showed interest but were not inside how a night that went
    off really went. At most one push per person per morning: their best one.
    """
    now = now or datetime.now(timezone.utc)
    events = await db.venues.find(
        {"kind": KIND_EVENT, "ends_at": {"$gte": now - timedelta(hours=36), "$lte": now}}, {"_id": 0},
    ).to_list(500)
    best: dict[str, tuple[float, dict, dict]] = {}
    for e in events:
        if is_held(e):
            continue
        s = await event_summary(db, e)
        if not worth_telling(s):
            continue
        rank = s.get("score") or (s.get("live") or {}).get("peak", 0)
        for uid in await _interested(db, e, now - timedelta(days=INTEREST_DAYS)):
            if await was_inside(db, uid, e):
                continue
            if uid not in best or rank > best[uid][0]:
                best[uid] = (rank, e, s)
    sent = 0
    for uid, (_, e, s) in best.items():
        if not await first_time(f"missed:{night}:{uid}"):
            continue
        await send(uid, f"{e['name']} went off last night", _missed_line(s),
                   {"type": "afterglow_missed", "event_id": e["id"]})
        sent += 1
    return sent


def _missed_line(s: dict) -> str:
    """Only what the record says: verdict figures if there are enough, else the live peak."""
    if s.get("enough"):
        return f"{s['verdicts']} people who were inside gave it {round(s['score'])}. {s['would_go_again']}% would go again."
    return f"Scouts inside had it at {round(s['live']['peak'])} at its peak. See what you missed."


async def afterglow_loop():
    """Every 10 minutes: the verdict prompt in the 10am Lagos hour, what-you-missed at 11am."""
    import asyncio
    from app.config import db, logger
    from app.services.notifications import send_push_notification, first_time, night_key
    while True:
        try:
            now = datetime.now(timezone.utc)
            hour = (now + timedelta(hours=1)).hour
            if hour == PROMPT_HOUR:
                await afterglow_prompt_pass(db, send_push_notification, first_time, now)
            elif hour == MISSED_HOUR:
                await missed_pass(db, send_push_notification, first_time, night_key(now), now)
        except Exception as e:
            logger.warning(f"afterglow pass failed: {e}")
        await asyncio.sleep(600)
