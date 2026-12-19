"""
Afterglow routes (services/afterglow.py, PLAN.md section H).

  GET  /events/{id}/verdict/me             may I give a verdict, and did I already
  POST /events/{id}/verdict                give one (verified-inside only, once)
  GET  /events/{id}/afterglow              the public summary (counts only, no lines)
  GET  /afterglow/trending?city=           most loved and best in memory, last 7 days
  GET  /me/nights                          the events you were inside, latest first
  GET  /me/missed?city=                    nights you cared about, missed, that went off
  GET  /organiser/events/{id}/afterglow    the organiser's report, with attendees' lines

Wrapped (services/wrapped.py, PLAN.md H7):
  GET  /me/wrapped?night=YYYY-MM-DD | ?year=  your night or your year
  GET  /organiser/events/{id}/wrapped?key=    the organiser's event, start to finish
  GET  /wrapped/city?city=&period=week|year   the city's week or year
"""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo.errors import DuplicateKeyError

from app.config import db
from app.services.afterglow import (
    OVERALL,
    energy_timeline,
    event_summary,
    eligibility,
    stay,
    next_date,
    nights_for,
    missed_for,
    trending,
    validate_verdict,
)
from app.services.auth import require_auth
from app.services import wrapped as wr
from app.services.events import KIND_EVENT, is_held

router = APIRouter(tags=["afterglow"])


async def _event(event_id: str) -> dict:
    event = await db.venues.find_one({"id": event_id, "kind": KIND_EVENT}, {"_id": 0})
    if not event or is_held(event):   # not is_listed: verdicts open after it leaves the map
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.get("/events/{event_id}/verdict/me")
async def my_verdict(event_id: str, user: dict = Depends(require_auth)):
    event = await _event(event_id)
    mine = await db.event_verdicts.find_one({"event_id": event_id, "user_id": user["id"]},
                                            {"_id": 0, "user_id": 0})
    if mine and isinstance(mine.get("created_at"), datetime):
        mine["created_at"] = mine["created_at"].isoformat()
    return {**await eligibility(db, user["id"], event), "verdict": mine, "options": list(OVERALL),
            **await stay(db, user["id"], event), "event": _brief(event)}


@router.post("/events/{event_id}/verdict")
async def give_verdict(event_id: str, payload: dict, user: dict = Depends(require_auth)):
    event = await _event(event_id)
    ok = await eligibility(db, user["id"], event)
    if not ok["eligible"]:
        raise HTTPException(status_code=403, detail=ok["reason"])
    problems = validate_verdict(payload)
    if problems:
        raise HTTPException(status_code=422, detail={"problems": problems})
    doc = {
        "event_id": event_id, "user_id": user["id"], "overall": payload["overall"],
        "again": payload["again"], "aspects": payload.get("aspects") or {},
        "text": (payload.get("text") or "").strip() or None,
        "basis": "inside", "created_at": datetime.now(timezone.utc),
    }
    # One per person: the unique index on (event_id, user_id) catches a double tap.
    try:
        await db.event_verdicts.insert_one(dict(doc))
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="You already gave your verdict.")
    return {"saved": True, "summary": await event_summary(db, event)}


@router.get("/events/{event_id}/afterglow")
async def public_afterglow(event_id: str):
    """Counts and shares only: attendees' own words go to the organiser, not the public."""
    event = await _event(event_id)
    return {**await event_summary(db, event), "event": _brief(event),
            "timeline": await energy_timeline(db, event), "next": await next_date(db, event)}


def _brief(event: dict) -> dict:
    """What the afterglow screens show about the event itself."""
    def iso(v):
        return v.isoformat() if isinstance(v, datetime) else v
    return {"id": event["id"], "name": event.get("name"), "venue_type": event.get("venue_type"),
            "area": event.get("area"), "city": event.get("city"),
            "starts_at": iso(event.get("starts_at")), "ends_at": iso(event.get("ends_at")),
            "cover_url": event.get("cover_url"), "organiser_name": event.get("organiser_name")}


@router.get("/afterglow/trending")
async def afterglow_trending(city: str = Query("lagos"), days: int = Query(7, ge=1, le=31)):
    return await trending(db, city, days)


@router.get("/me/nights")
async def my_nights(user: dict = Depends(require_auth)):
    return {"nights": [{**n, "event": _brief(n["event"])} for n in await nights_for(db, user["id"])]}


@router.get("/me/missed")
async def what_you_missed(city: str = Query("lagos"), user: dict = Depends(require_auth)):
    return {"city": city, "missed": await missed_for(db, user["id"], city)}


@router.get("/organiser/events/{event_id}/afterglow")
async def organiser_afterglow(event_id: str, key: str = Query(...)):
    """The organiser's report: the summary plus attendees' lines, never who wrote them."""
    from app.routes.events import _event_for_key
    event = await _event_for_key(event_id, key)
    lines = await db.event_verdicts.find(
        {"event_id": event_id, "text": {"$ne": None}}, {"_id": 0, "text": 1, "overall": 1},
    ).sort("created_at", -1).to_list(200)
    return {"summary": await event_summary(db, event), "lines": lines}


@router.get("/me/wrapped")
async def my_wrapped(night: str | None = Query(None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
                     year: int | None = Query(None, ge=2024, le=2100),
                     user: dict = Depends(require_auth)):
    if night:
        start, end = wr.night_bounds(night)
    else:
        start, end = wr.year_bounds(year or datetime.now(timezone.utc).year)
    return await wr.attendee_wrapped(db, user["id"], start, end)


@router.get("/organiser/events/{event_id}/wrapped")
async def organiser_wrapped(event_id: str, key: str = Query(...)):
    from app.routes.events import _event_for_key
    return await wr.event_wrapped(db, await _event_for_key(event_id, key))


@router.get("/wrapped/city")
async def city_wrapped(city: str = Query("lagos"), period: str = Query("week", pattern="^(week|year)$")):
    now = datetime.now(timezone.utc)
    if period == "year":
        start, end = wr.year_bounds(now.year)
    else:
        start, end = now - timedelta(days=7), now
    return await wr.city_wrapped(db, city, start, end)
