"""
Vibe App - Rating Routes
Submit ratings, offline sync, and user-venue rating status.
"""
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, HTTPException, Request, Depends

import asyncio
from app.config import db, MAX_RATINGS_PER_VENUE_PER_DAY, RATING_COOLDOWN_MINUTES
from app.services.auth import require_auth
from app.services.signal_identity import get_or_create_signal_token
from app.models import Rating, RatingCreate, Coordinates
from app.services.vibe import (
    calculate_vibe_score,
    calculate_venue_aggregate,
    calculate_distance,
    is_within_geofence,
    update_user_clout,
)
from app.services.scout_integrity import get_sis_weight
from app.services.scout_weight import compute_reading_weight
from app.services import stake as stake_service
from app.services.transitions import announce_transition
from app.services.signal_extraction import extract_signal
from app.routes.coins import award_coins, COIN_EARN, VIBE_PLUS_MULTIPLIER

BURST_THRESHOLD = 4        # ratings triggering provisional hold
BURST_WINDOW_MINUTES = 10  # window to detect burst
BURST_HOLD_MINUTES = 15    # how long provisional ratings are held
from app.services.realtime import broadcast_venue_update, broadcast_leaderboard, broadcast_city_energy
from app.services.streaks import update_streak
from app.services.vibe import save_vibe_snapshot, generate_venue_narrative, check_and_emit_surge_alert
from app.services.timeutil import as_utc

router = APIRouter(tags=["ratings"])


async def _presence_inputs(user_id: str, venue: dict, coords) -> tuple:
    """
    (dwell_minutes, distance_m) for Scout Weight.

    Dwell comes from the scout's active check-in at this venue; distance from
    the venue centre uses the same maths as the geofence. Neither asks the user
    to do anything, which is the point: the phone already knows.

    Returns (None, None) rather than guessing when we cannot tell.
    """
    dwell_minutes = None
    distance_m = None
    try:
        checkin = await db.checkins.find_one(
            {"user_id": user_id, "venue_id": venue.get("id"), "status": "active"},
            sort=[("created_at", -1)],
        )
        if checkin and checkin.get("created_at"):
            started = checkin["created_at"]
            if started.tzinfo is None:
                started = started.replace(tzinfo=timezone.utc)
            dwell_minutes = max(0.0, (datetime.now(timezone.utc) - started).total_seconds() / 60)
    except Exception:
        pass
    try:
        vc = venue.get("coordinates") or {}
        if coords is not None and vc:
            distance_m = calculate_distance(coords.lat, coords.lng, vc["lat"], vc["lng"])
    except Exception:
        pass
    return dwell_minutes, distance_m


@router.post("/ratings")
async def create_rating(rating_data: RatingCreate, user: dict = Depends(require_auth)):
    """Submit a vibe rating for a venue. Geofence-enforced."""
    # Enforce: authenticated user_id must match submitted user_id
    if rating_data.user_id != user["id"]:
        raise HTTPException(status_code=403, detail="Cannot submit ratings on behalf of another user")
    venue = await db.venues.find_one({"id": rating_data.venue_id})
    if not venue:
        raise HTTPException(status_code=404, detail="Venue not found")

    venue_coords = Coordinates(**venue["coordinates"])
    venue_radius = venue.get("geofence_radius_m", 100)
    if not is_within_geofence(rating_data.coordinates, venue_coords, radius_m=venue_radius):
        raise HTTPException(
            status_code=403,
            detail=f"You must be within {int(venue_radius)}m of the venue to rate. Please get closer.",
        )

    now = datetime.now(timezone.utc)
    day_ago = now - timedelta(hours=24)

    existing_ratings = await db.ratings.find({
        "user_id": rating_data.user_id,
        "venue_id": rating_data.venue_id,
        "timestamp": {"$gte": day_ago},
    }).sort("timestamp", -1).to_list(10)

    if len(existing_ratings) >= MAX_RATINGS_PER_VENUE_PER_DAY:
        raise HTTPException(
            status_code=429,
            detail="Rating limit reached. You can rate this venue again in 24 hours.",
        )

    # 5-minute cooldown between ratings (Vibe+ users are exempt)
    user_doc = await db.users.find_one({"id": rating_data.user_id})
    is_vibe_plus = user_doc and user_doc.get("is_vibe_plus") and (
        not user_doc.get("vibe_plus_expires_at")
        or (as_utc(user_doc["vibe_plus_expires_at"]) or now) > now
    )
    if not is_vibe_plus and existing_ratings:
        last_rating_time = existing_ratings[0].get("timestamp", now)
        if isinstance(last_rating_time, str):
            last_rating_time = datetime.fromisoformat(last_rating_time.replace("Z", "+00:00"))
        if last_rating_time.tzinfo is None:
            last_rating_time = last_rating_time.replace(tzinfo=timezone.utc)
        seconds_since = (now - last_rating_time).total_seconds()
        cooldown_seconds = RATING_COOLDOWN_MINUTES * 60
        if seconds_since < cooldown_seconds:
            remaining = int(cooldown_seconds - seconds_since)
            raise HTTPException(
                status_code=429,
                detail=f"Vibe is still fresh — wait {remaining}s or upgrade to Vibe+ for unlimited ratings.",
                headers={"X-Cooldown-Remaining": str(remaining)},
            )

    vibe_score = calculate_vibe_score(
        rating_data.energy,
        rating_data.capacity,
        rating_data.gate,
        rating_data.venue_specific,
    )

    # Burst detection: hold rating provisionally if 4+ same-energy ratings in 10 min
    is_provisional = await _check_burst(rating_data.venue_id, rating_data.energy, now)
    provisional_until = (now + timedelta(minutes=BURST_HOLD_MINUTES)) if is_provisional else None

    is_correction = len(existing_ratings) == 1
    rating = Rating(
        **rating_data.dict(exclude={"coordinates", "offline_id"}),
        vibe_score=vibe_score,
        is_correction=is_correction,
    )

    if is_correction and existing_ratings:
        await db.ratings.update_one(
            {"id": existing_ratings[0]["id"]},
            {"$set": {"superseded": True}},
        )

    # Scout Weight: how much this reading counts. Weighted by how much it tells
    # us that we did not already know, and how sure we are the scout was really
    # in the room. See app/services/scout_weight.py.
    dwell_minutes, distance_m = await _presence_inputs(
        rating_data.user_id, venue, rating_data.coordinates
    )
    # The Call: a scout may stake credibility on a reading, but only a few
    # times a night. Over budget silently degrades to an ordinary reading
    # rather than failing the whole submission, because losing someone's
    # reading is worse than losing their stake.
    staked = bool(getattr(rating_data, "staked", False))
    stake_budget = await stake_service.can_stake(rating_data.user_id)
    if staked and not stake_budget["allowed"]:
        staked = False

    weighting = await compute_reading_weight(
        rating_data.user_id, venue,
        dwell_minutes=dwell_minutes, distance_m=distance_m,
        staked=staked,
    )
    credibility = weighting["weight"]

    # Attach signal_token — behavioral signal is decoupled from Scout identity at ingestion
    signal_token = await get_or_create_signal_token(rating_data.user_id)

    rating_doc = rating.dict()
    rating_doc["provisional"] = is_provisional
    rating_doc["provisional_until"] = provisional_until
    rating_doc["credibility_weight"] = credibility
    # Stored so any weight can be explained after the fact. A weighting nobody
    # can audit is indistinguishable from one that is rigged.
    rating_doc["weight_factors"] = weighting["factors"]
    rating_doc["staked"] = staked
    if staked:
        # Snapshot what the room read when the call was made, so settlement can
        # tell a lone correct call apart from an echo of the crowd.
        rating_doc["consensus_at_time"] = venue.get("current_vibe_score")
    rating_doc["signal_token"] = signal_token
    await db.ratings.insert_one(rating_doc)

    # ── Async signal extraction (AI-02) ───────────────────────────────────────
    # Runs in background — zero latency impact on this response.
    vibe_note = getattr(rating_data, "vibe_note", None) or rating_doc.get("vibe_note")
    if vibe_note:
        asyncio.create_task(extract_signal(rating.id, vibe_note, vibe_score))

    aggregate = await calculate_venue_aggregate(rating_data.venue_id)
    await db.venues.update_one(
        {"id": rating_data.venue_id},
        {"$set": aggregate},
    )

    await update_user_clout(rating_data.user_id, rating_data.venue_id, vibe_score)

    # First Spark / Pioneer — first scout to call this venue tonight claims it
    # (fire-and-forget; no-op if already claimed). claim_score = venue score now.
    from app.routes.pioneer import claim_pioneer_if_first
    asyncio.create_task(claim_pioneer_if_first(
        rating_data.venue_id,
        rating_data.user_id,
        aggregate.get("current_vibe_score", vibe_score),
    ))

    # ── Award Vibe Coins ──────────────────────────────────────────────────────
    # PHASE 1 (now): pool-funded coins only — every coin backed by venue money.
    # PHASE 2 (post-funding): enable PLATFORM_BASE_COINS to award base coins
    #   from platform revenue on every rating, regardless of pool status.
    #   Flip the flag in economy_config when ready.
    PLATFORM_BASE_COINS = False  # set True when platform revenue can fund this

    _now_iso = datetime.now(timezone.utc).isoformat()
    _pool = await db.venue_reward_pools.find_one({
        "venue_id": rating_data.venue_id,
        "active": True,
        "coins_remaining": {"$gt": 0},
        "expires_at": {"$gt": _now_iso},
    })
    _coins = 0
    _pool_bonus = 0

    if _pool:
        _coins = _pool["coin_rate"]
        _pool_bonus = _coins
        await db.venue_reward_pools.update_one(
            {"id": _pool["id"]},
            {"$inc": {"coins_remaining": -_coins}},
        )
        await award_coins(rating_data.user_id, _coins, "pool_rating", rating_data.venue_id)

    elif PLATFORM_BASE_COINS:
        # Future: platform funds base coins from subscription/fee revenue
        rater = await db.users.find_one({"id": rating_data.user_id}, {"is_vibe_plus": 1, "vibe_plus_expires_at": 1})
        _is_vp = rater and rater.get("is_vibe_plus") and rater.get("vibe_plus_expires_at", "") > _now_iso
        _coins = COIN_EARN["rating"] * (VIBE_PLUS_MULTIPLIER if _is_vp else 1)
        await award_coins(rating_data.user_id, _coins, "rating", rating_data.venue_id)
    # ─────────────────────────────────────────────────────────────────────────

    # Update streak + apply multiplier
    streak_result = await update_streak(rating_data.user_id)
    if streak_result.get("multiplier", 1.0) > 1.0:
        bonus = int(vibe_score / 10 * (streak_result["multiplier"] - 1.0))
        if bonus > 0:
            await db.users.update_one(
                {"id": rating_data.user_id},
                {"$inc": {"clout_points": bonus}},
            )

    # Save vibe snapshot for timeline (also triggers Aura Shield check)
    await save_vibe_snapshot(rating_data.venue_id, aggregate)

    # Generate sports-broadcast narrative and patch venue document
    current_score = aggregate.get("current_vibe_score", 0)
    narrative, _ = await generate_venue_narrative(rating_data.venue_id, current_score)
    await db.venues.update_one(
        {"id": rating_data.venue_id},
        {"$set": {"venue_narrative": narrative}},
    )

    # Emit global_surge_alert to city room if score jumped > 15 pts in 15 mins
    await check_and_emit_surge_alert(
        rating_data.venue_id,
        venue.get("name", ""),
        venue.get("city", "lagos"),
        current_score,
    )

    # Energy transition: tell the room and the people watching it from outside.
    # `venue` still holds the state from before this reading landed.
    try:
        fresh = await db.venues.find_one(
            {"id": rating_data.venue_id},
            {"_id": 0, "id": 1, "name": 1, "city": 1, "vibe_state": 1, "total_ratings_24h": 1},
        )
        if fresh:
            asyncio.create_task(announce_transition(
                fresh, venue.get("vibe_state"), fresh.get("vibe_state"),
            ))
            # A real reading just took the room to Peak: tell the people who
            # saved it, and people who love this kind of room (both once a night).
            if (fresh.get("vibe_state") == "peak" and venue.get("vibe_state") != "peak"
                    and not str(rating_data.user_id).startswith("demo-scout-")):
                from app.services.notifications import notify_lobby_hot, notify_vibe_spike
                asyncio.create_task(notify_lobby_hot(rating_data.venue_id))
                asyncio.create_task(notify_vibe_spike(rating_data.venue_id, current_score, "peak"))
    except Exception:
        pass

    # Check for active energy campaign -> apply campaign clout multiplier
    campaign_multiplier = 1
    now = datetime.now(timezone.utc)
    active_campaign = await db.campaigns.find_one({
        "venue_id": rating_data.venue_id,
        "status": "active",
        "expires_at": {"$gt": now},
    })
    if active_campaign:
        campaign_multiplier = active_campaign.get("multiplier", 1)
        if campaign_multiplier > 1:
            campaign_bonus = int(vibe_score / 10 * (campaign_multiplier - 1))
            if campaign_bonus > 0:
                await db.users.update_one(
                    {"id": rating_data.user_id},
                    {"$inc": {"clout_points": campaign_bonus}},
                )
            # Track campaign attribution
            await db.campaigns.update_one(
                {"id": active_campaign["id"]},
                {"$inc": {"ratings_during": 1, "clout_distributed": campaign_bonus}},
            )

    # Check for squad bonus: 3+ crew members rated same venue within 1 hour
    squad_bonus = await _check_squad_bonus(rating_data.user_id, rating_data.venue_id)

    await broadcast_venue_update(rating_data.venue_id)
    await broadcast_leaderboard(venue.get("city", "lagos"))
    await broadcast_leaderboard("all")
    await broadcast_city_energy(venue.get("city", "lagos"))

    # ── Analytics event (server-side — most reliable signal) ─────────────────
    # signal_token is used here — analytics events never store user_id
    await db.events.insert_one({
        "event":        "rating_submitted",
        "signal_token": signal_token,
        "properties": {
            "venue_id":     rating_data.venue_id,
            "venue_name":   venue.get("name", ""),
            "venue_type":   venue.get("venue_type", "other"),
            "area":         venue.get("area", ""),
            "city":         venue.get("city", "lagos"),
            "energy":       rating_data.energy,
            "capacity":     rating_data.capacity,
            "gate":         rating_data.gate,
            "vibe_score":   vibe_score,
            "is_correction": is_correction,
            "has_photo":    bool(rating_data.photo_base64),
            "session_id":   None,
            "platform":     "mobile",
        },
        "session_id":   None,
        "platform":     "mobile",
        "city":         venue.get("city", "lagos"),
        "scout_status": user_doc.get("scout_status", "newbie") if user_doc else "newbie",
        "is_vibe_plus": bool(is_vibe_plus),
        "server_ts":    now,
        "client_ts":    now,
    })

    # ── Icon Spotted: if rater is a Verified/Icon/Legend, fire signal to venue followers ──
    import asyncio as _asyncio
    _asyncio.create_task(_emit_icon_spotted(user_doc, venue, rating_data.venue_id))

    return {
        "rating": rating.dict(),
        "is_correction": is_correction,
        "remaining_ratings": 1 if not is_correction else 0,
        "venue_vibe_score": aggregate.get("current_vibe_score", 0),
        "streak": streak_result,
        "squad_bonus": squad_bonus,
        "campaign_multiplier": campaign_multiplier,
        "coins_earned": _coins,
        "pool_bonus": _pool_bonus,
        "payback": await _payback(venue, rating_data.venue_id, aggregate),
    }


async def _payback(venue: dict, venue_id: str, aggregate: dict) -> dict:
    """
    R6: what this reading changed, for the person who gave it. Real counts only:
    the room's score before and after, whether it crossed a level, and how many
    people have saved the room or set an alert on it (they see the change).
    """
    try:
        alerts = await db.venue_alerts.distinct("user_id", {"venue_id": venue_id})
        saved = await db.lobby.distinct("user_id", {"venue_id": venue_id})
        watching = len(set(alerts) | set(saved))
    except Exception:
        watching = None
    return {
        "score_before": venue.get("current_vibe_score"),
        "score_after": aggregate.get("current_vibe_score"),
        "level_before": venue.get("energy_level"),
        "level_after": aggregate.get("energy_level"),
        "watching": watching,
    }


@router.post("/ratings/sync")
async def sync_offline_ratings(request: Request, user: dict = Depends(require_auth)):
    """Sync ratings that were created offline. All ratings must belong to the authenticated user."""
    body = await request.json()
    ratings = body.get("ratings", [])
    if not isinstance(ratings, list) or len(ratings) > 50:
        raise HTTPException(status_code=400, detail="ratings must be a list of at most 50 items")
    synced = []

    for rating_data in ratings:
        # Force user_id to the authenticated user — ignore any client-supplied value
        rating_data["user_id"] = user["id"]
        try:
            result = await create_rating(RatingCreate(**rating_data), user=user)
            synced.append({"offline_id": rating_data.get("offline_id"), "success": True})
        except Exception as e:
            synced.append({"offline_id": rating_data.get("offline_id"), "success": False, "error": str(e)})

    return {"synced": synced}


@router.get("/ratings/user/{user_id}/venue/{venue_id}")
async def get_user_venue_ratings(user_id: str, venue_id: str, user: dict = Depends(require_auth)):
    """Get a user's ratings for a specific venue in the last 24 hours. Own data only."""
    if user_id != user["id"] and not user.get("is_super_admin"):
        raise HTTPException(status_code=403, detail="Cannot access another user's rating history")
    now = datetime.now(timezone.utc)
    day_ago = now - timedelta(hours=24)

    ratings = await db.ratings.find({
        "user_id": user_id,
        "venue_id": venue_id,
        "timestamp": {"$gte": day_ago},
    }, {"_id": 0}).to_list(10)

    return {
        "ratings_count": len(ratings),
        "can_rate": len(ratings) < MAX_RATINGS_PER_VENUE_PER_DAY,
        "is_correction_available": len(ratings) == 1,
        "ratings": ratings,
    }


async def _check_burst(venue_id: str, energy: str, now: datetime) -> bool:
    """Returns True if this rating is part of a coordinated burst.

    Detects 4+ identical energy ratings arriving within 10 minutes for the same venue.
    Burst ratings are held in a provisional queue for 15 minutes before being applied.
    Legitimate flash-mobs pass through after the hold; coordinated gaming is diluted.
    """
    window_start = now - timedelta(minutes=BURST_WINDOW_MINUTES)
    count = await db.ratings.count_documents({
        "venue_id": venue_id,
        "energy": energy,
        "timestamp": {"$gte": window_start},
        "provisional": {"$ne": True},
    })
    return count >= BURST_THRESHOLD


SQUAD_BONUS_CLOUT = 10


async def _check_squad_bonus(user_id: str, venue_id: str) -> int:
    """Check if 3+ crew members rated the same venue within 1 hour. Awards squad bonus."""
    crew = await db.crews.find_one({"members": user_id})
    if not crew:
        return 0

    now = datetime.now(timezone.utc)
    hour_ago = now - timedelta(hours=1)
    members = crew.get("members", [])

    # Count how many crew members rated this venue in the last hour
    crew_ratings = await db.ratings.count_documents({
        "user_id": {"$in": members},
        "venue_id": venue_id,
        "timestamp": {"$gte": hour_ago},
    })

    if crew_ratings >= 3:
        # Award bonus to this user
        await db.users.update_one(
            {"id": user_id},
            {"$inc": {"clout_points": SQUAD_BONUS_CLOUT}},
        )
        return SQUAD_BONUS_CLOUT

    return 0


# ── ICON TIER LABELS ─────────────────────────────────────────────────────────
_ICON_TIER_LABELS = {
    "verified": "Verified",
    "icon": "Icon",
    "legend": "Legend",
}

_ICON_TIER_EMOJI = {
    "verified": "✓",
    "icon": "👑",
    "legend": "🔥",
}


async def _emit_icon_spotted(user_doc: dict | None, venue: dict, venue_id: str) -> None:
    """Fire an 'Icon Spotted' signal to venue followers when an Icon rates a venue.

    - Writes a record to `icon_spotted` collection (3-hour TTL index)
    - Emits a Socket.IO event to the venue room so live clients see it instantly
    - Rate-limited: one signal per (icon_user_id, venue_id) per 3 hours
    """
    if not user_doc:
        return
    icon_tier = user_doc.get("icon_tier")
    if not icon_tier:
        return  # regular scout — skip

    now = datetime.now(timezone.utc)
    three_hours_ago = now - timedelta(hours=3)

    # Rate limit: already fired for this icon at this venue in last 3h?
    existing = await db.icon_spotted.find_one({
        "user_id": user_doc["id"],
        "venue_id": venue_id,
        "spotted_at": {"$gte": three_hours_ago},
    })
    if existing:
        return

    label = user_doc.get("icon_label") or icon_tier.capitalize()
    emoji = _ICON_TIER_EMOJI.get(icon_tier, "👑")

    spotted_doc = {
        "user_id": user_doc["id"],
        "username": user_doc.get("username", "Someone"),
        "icon_tier": icon_tier,
        "icon_label": label,
        "venue_id": venue_id,
        "venue_name": venue.get("name", ""),
        "spotted_at": now,
        "expires_at": now + timedelta(hours=3),
    }
    await db.icon_spotted.insert_one(spotted_doc)

    # Socket.IO broadcast to venue room
    try:
        from app.config import sio
        await sio.emit("icon_spotted", {
            "venue_id": venue_id,
            "username": user_doc.get("username", "Someone"),
            "icon_tier": icon_tier,
            "icon_label": label,
            "emoji": emoji,
            "message": f"{emoji} {label} spotted at {venue.get('name', 'this venue')}",
        }, room=f"venue_{venue_id}")
    except Exception:
        pass  # non-critical


# ─── Pulse check: the one-tap decay refresh ──────────────────────────────────
# A full vibe check is three questions, right once per visit and far too much
# to repeat every fifteen minutes. Without repetition the reading goes stale
# and the map quietly starts lying. So a present scout can answer one thing
# instead of three, against what the room currently reads.
#
# This deliberately does NOT go through create_rating: that route caps at two
# ratings per venue per day, which is correct for considered opinions and
# wrong for refreshes. A pulse check is the same visit being confirmed, not a
# second opinion, so it gets its own, time-based limits.

MAX_PULSE_CHECKS_PER_VENUE_PER_DAY = 12   # a long night at ~15 min intervals
PULSE_CHECK_COOLDOWN_MINUTES = 5          # no point refreshing faster than decay


@router.post("/venues/{venue_id}/pulse-check")
async def pulse_check(
    venue_id: str,
    payload: dict,
    user: dict = Depends(require_auth),
):
    """
    One-tap refresh of a venue's reading: same / hotter / cooling.
    Presence-verified, like every other reading we accept.
    """
    from app.services.pulse_check import shift_energy, carry_forward, DELTAS

    delta = str(payload.get("delta", "")).lower()
    if delta not in DELTAS:
        raise HTTPException(status_code=400, detail="delta must be same, hotter or cooling")

    coords_raw = payload.get("coordinates")
    if not coords_raw:
        raise HTTPException(status_code=400, detail="coordinates required")

    venue = await db.venues.find_one({"id": venue_id})
    if not venue:
        raise HTTPException(status_code=404, detail="Venue not found")

    coords = Coordinates(**coords_raw)
    venue_radius = venue.get("geofence_radius_m", 100)
    if not is_within_geofence(coords, Coordinates(**venue["coordinates"]), radius_m=venue_radius):
        raise HTTPException(
            status_code=403,
            detail=f"You must be within {int(venue_radius)}m of the venue to confirm the vibe.",
        )

    now = datetime.now(timezone.utc)
    recent = await db.ratings.find({
        "user_id": user["id"],
        "venue_id": venue_id,
        "source": "pulse_check",
        "timestamp": {"$gte": now - timedelta(hours=24)},
    }).sort("timestamp", -1).to_list(50)

    if len(recent) >= MAX_PULSE_CHECKS_PER_VENUE_PER_DAY:
        raise HTTPException(status_code=429, detail="Enough refreshes on this venue for today.")

    if recent:
        last = recent[0]["timestamp"]
        if last.tzinfo is None:
            last = last.replace(tzinfo=timezone.utc)
        wait = PULSE_CHECK_COOLDOWN_MINUTES * 60 - (now - last).total_seconds()
        if wait > 0:
            raise HTTPException(status_code=429, detail=f"Still fresh, try again in {int(wait)}s.")

    energy = shift_energy(venue.get("energy_level"), delta)
    rest = carry_forward(venue)
    vibe_score = calculate_vibe_score(energy, rest["capacity"], rest["gate"])

    # A Pulse Check is a reading like any other, so it is weighted like one.
    # Coordinates are not resubmitted on a refresh, so proximity reads unknown
    # while dwell, which is the stronger signal here, still counts.
    _dwell, _dist = await _presence_inputs(user["id"], venue, None)
    _pulse_weighting = await compute_reading_weight(
        user["id"], venue, dwell_minutes=_dwell, distance_m=_dist,
    )

    await db.ratings.insert_one({
        "id": __import__("uuid").uuid4().hex,
        "user_id": user["id"],
        "venue_id": venue_id,
        "energy": energy,
        "capacity": rest["capacity"],
        "gate": rest["gate"],
        "venue_specific": None,
        "photo_base64": None,
        "timestamp": now,
        "is_correction": False,
        "vibe_score": vibe_score,
        "synced": True,
        "taxonomy_id": None,
        "vibe_note": None,
        "provisional": False,
        "provisional_until": None,
        "credibility_weight": _pulse_weighting["weight"],
        "weight_factors": _pulse_weighting["factors"],
        "signal_token": await get_or_create_signal_token(user["id"]),
        "source": "pulse_check",
        "delta": delta,
    })

    aggregate = await calculate_venue_aggregate(venue_id)
    if aggregate:
        await db.venues.update_one({"id": venue_id}, {"$set": aggregate})

        # A refresh is a real tick on the venue's timeline. Without this the
        # score moves while the chart stays blind to it, and a reading that
        # never lands on the history cannot be audited or sold later.
        await save_vibe_snapshot(venue_id, aggregate)

        # A refresh can cross a surge threshold in either direction, so the
        # same gate that guards a full rating has to run here too.
        try:
            await check_and_emit_surge_alert(
                venue_id,
                venue.get("name", ""),
                venue.get("city", "lagos"),
                aggregate.get("current_vibe_score", 0),
            )
        except Exception:
            pass

        # A refresh can move a venue across a state boundary too, and that is
        # exactly the moment both audiences are waiting for.
        try:
            asyncio.create_task(announce_transition(
                {**venue, **aggregate},
                venue.get("vibe_state"),
                aggregate.get("vibe_state"),
            ))
        except Exception:
            pass

        # Live clients are watching this number; push it.
        for push in (
            broadcast_venue_update(venue_id),
            broadcast_leaderboard(venue.get("city", "lagos")),
            broadcast_city_energy(venue.get("city", "lagos")),
        ):
            asyncio.create_task(push)

    return {
        "ok": True,
        "delta": delta,
        "energy": energy,
        "venue_vibe_score": aggregate.get("current_vibe_score") if aggregate else None,
        "energy_level": aggregate.get("energy_level") if aggregate else None,
        "refreshes_left_today": MAX_PULSE_CHECKS_PER_VENUE_PER_DAY - len(recent) - 1,
    }


@router.get("/me/calls")
async def get_my_calls(user: dict = Depends(require_auth)):
    """
    How many Calls this scout has left tonight, and how their settled ones went.

    Calls reset on the same 5PM to 7AM night window as Tonight's Heat, so
    "tonight" means one thing everywhere in the product.
    """
    budget = await stake_service.can_stake(user["id"])

    settled = await db.ratings.find(
        {
            "user_id": user["id"],
            "staked": True,
            "stake_verdict": {"$exists": True},
        },
        {"_id": 0, "venue_id": 1, "stake_verdict": 1, "stake_clout_delta": 1,
         "stake_outcome": 1, "vibe_score": 1, "timestamp": 1},
    ).sort("timestamp", -1).to_list(20)

    record = {"right": 0, "wrong": 0, "void": 0}
    for row in settled:
        verdict = row.get("stake_verdict")
        if verdict in record:
            record[verdict] += 1

    graded = record["right"] + record["wrong"]
    return {
        **budget,
        "record": record,
        "hit_rate": round(record["right"] / graded, 3) if graded else None,
        "recent": settled[:10],
    }


@router.get("/me/prompt-cadence")
async def get_prompt_cadence(user: dict = Depends(require_auth)):
    """The scout's chosen rhythm, and the menu of options."""
    from app.services.prompt_cadence import CADENCE_OPTIONS, get_cadence
    cadence = await get_cadence(user["id"])
    return {
        "cadence": cadence,
        "options": [
            {"key": "often",  "minutes": CADENCE_OPTIONS["often"],  "label": "Often",  "sub": "Every 20 min, for a room that is moving"},
            {"key": "normal", "minutes": CADENCE_OPTIONS["normal"], "label": "Normal", "sub": "Every 35 min"},
            {"key": "rare",   "minutes": CADENCE_OPTIONS["rare"],   "label": "Rarely", "sub": "Every hour"},
            {"key": "off",    "minutes": None,                      "label": "Off",    "sub": "Never ask me"},
        ],
    }


@router.put("/me/prompt-cadence")
async def put_prompt_cadence(body: dict, user: dict = Depends(require_auth)):
    """Set how often VIIBE asks while the scout is inside a venue."""
    from app.services.prompt_cadence import set_cadence
    try:
        cadence = await set_cadence(user["id"], body.get("cadence"))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"cadence": cadence}


@router.get("/venues/{venue_id}/prompt-plan")
async def get_prompt_plan(venue_id: str, user: dict = Depends(require_auth)):
    """
    Whether this scout is due a prompt at this venue, and when the next one is.

    The client runs the rhythm from this rather than reimplementing the rules,
    so the guards live in exactly one place.
    """
    from app.services.prompt_cadence import build_plan
    return await build_plan(user["id"], venue_id)


@router.post("/venues/{venue_id}/prompt-shown")
async def post_prompt_shown(venue_id: str, user: dict = Depends(require_auth)):
    """Record that we asked, so the nightly cap is real rather than advisory."""
    from app.services.prompt_cadence import record_prompt
    await record_prompt(user["id"], venue_id)
    return {"recorded": True}
