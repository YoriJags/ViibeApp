"""
Viibe App API - Main Entry Point
Assembles FastAPI app from modular route, service, and config modules.
"""
import os
from fastapi import FastAPI, APIRouter
from starlette.middleware.cors import CORSMiddleware
import asyncio
import socketio

from app.config import sio, logger, ensure_indexes
from app.middleware.rate_limit import RateLimitMiddleware

# Import realtime handlers to register Socket.IO events
import app.services.realtime  # noqa: F401

# Import all route modules
from app.routes.dashboard import router as dashboard_router
from app.routes.auth import router as auth_router
from app.routes.users import router as users_router
from app.routes.venues import router as venues_router
from app.routes.ratings import router as ratings_router
from app.routes.leaderboard import router as leaderboard_router
from app.routes.merchant import router as merchant_router
from app.routes.pulse_drops import router as pulse_drops_router
from app.routes.admin import router as admin_router
from app.routes.webhooks import router as webhooks_router
from app.routes.seed import router as seed_router
from app.routes.lobby import router as lobby_router
from app.routes.checkins import router as checkins_router
from app.routes.streaks import router as streaks_router
from app.routes.stories import router as stories_router
from app.routes.timeline import router as timeline_router
from app.routes.crews import router as crews_router
from app.routes.alerts import router as alerts_router
from app.routes.vibe_intel import router as vibe_intel_router
from app.routes.forecast import router as forecast_router
from app.routes.campaigns import router as campaigns_router
from app.routes.certifications import router as certifications_router
from app.routes.planner import router as planner_router
from app.routes.oracle import router as oracle_router
from app.routes.ai_features import router as ai_features_router
from app.routes.cosmic import router as cosmic_router
from app.routes.analytics import router as analytics_router
from app.routes.feature_flags import router as feature_flags_router
from app.routes.platform_settings import router as platform_settings_router
from app.routes.subscriptions import router as subscriptions_router
from app.routes.dwell import router as dwell_router
from app.routes.ambient import router as ambient_router
from app.routes.kinetic import router as kinetic_router
from app.routes.waitlist import router as waitlist_router
from app.routes.reactions import router as reactions_router
from app.routes.city_energy import router as city_energy_router
from app.routes.presence import router as presence_router
from app.routes.events import router as events_router
from app.routes.afterglow import router as afterglow_router
from app.routes.rhythm import router as rhythm_router
from app.routes.places import router as places_router
from app.routes.certification import router as business_certification_router
from app.routes.partners import router as partners_router
from app.routes.quick_pulse import router as quick_pulse_router
from app.routes.venue_live import router as venue_live_router
from app.routes.coins import router as coins_router
from app.routes.reward_pools import router as reward_pools_router
from app.routes.momentum import router as momentum_router
from app.routes.intelligence import router as intelligence_router
from app.routes.claims import router as claims_router
from app.routes.bookings import router as bookings_router
from app.routes.surge import router as surge_router
from app.routes.orbit import router as orbit_router
from app.routes.scout_heat import router as scout_heat_router
from app.routes.tap_history import router as tap_history_router
from app.routes.dna import router as dna_router
from app.routes.battles import router as battles_router
from app.routes.crew_battles import router as crew_battles_router
from app.routes.heat_map import router as heat_map_router
from app.routes.grid import router as grid_router
from app.routes.api_keys_admin import router as api_keys_admin_router
from app.routes.after_party import router as after_party_router
from app.routes.resonance import router as resonance_router
from app.routes.emoji_pulse import router as emoji_pulse_router
from app.routes.rolling_deep import router as rolling_deep_router
from app.routes.quests import router as quests_router
from app.routes.vibe_quest import router as vibe_quest_router
from app.routes.quest_timeline import router as quest_timeline_router
from app.routes.insider import router as insider_router
from app.routes.agent_api import router as agent_api_router
from app.routes.shares import router as shares_router
from app.routes.scene_report import router as scene_report_router
from app.routes.moments import router as moments_router
from app.routes.public_api import router as public_api_router
from app.routes.venue_seeder import router as venue_seeder_router
from app.routes.privacy import router as privacy_router
from app.routes.pioneer import router as pioneer_router
from app.routes.prediction import router as prediction_router
from app.routes.solo import router as solo_router

# ===== Create FastAPI App =====
app = FastAPI(title="Viibe App API", version="3.0.0")

# ===== Create API Router with /api prefix =====
api_router = APIRouter(prefix="/api")

# Register all route modules
api_router.include_router(dashboard_router)
api_router.include_router(auth_router)
api_router.include_router(users_router)
api_router.include_router(venues_router)
api_router.include_router(ratings_router)
api_router.include_router(leaderboard_router)
api_router.include_router(merchant_router)
api_router.include_router(pulse_drops_router)
api_router.include_router(admin_router)
api_router.include_router(webhooks_router)
# Seed routes only in development
if os.environ.get("ENVIRONMENT", "development") != "production":
    api_router.include_router(seed_router)
api_router.include_router(lobby_router)
api_router.include_router(pioneer_router)
api_router.include_router(prediction_router)
api_router.include_router(solo_router)
api_router.include_router(checkins_router)
api_router.include_router(streaks_router)
api_router.include_router(stories_router)
api_router.include_router(timeline_router)
api_router.include_router(crews_router)
api_router.include_router(alerts_router)
api_router.include_router(vibe_intel_router)
api_router.include_router(forecast_router)
api_router.include_router(campaigns_router)
api_router.include_router(certifications_router)
api_router.include_router(planner_router)
api_router.include_router(oracle_router)
api_router.include_router(ai_features_router)
api_router.include_router(cosmic_router)
api_router.include_router(analytics_router)
api_router.include_router(feature_flags_router)
api_router.include_router(platform_settings_router)
api_router.include_router(subscriptions_router)
api_router.include_router(reactions_router)
api_router.include_router(city_energy_router)
api_router.include_router(presence_router)
api_router.include_router(events_router)
api_router.include_router(places_router)
api_router.include_router(business_certification_router)
api_router.include_router(partners_router)
api_router.include_router(quick_pulse_router)
api_router.include_router(venue_live_router)
api_router.include_router(coins_router)
api_router.include_router(reward_pools_router)
api_router.include_router(momentum_router)
api_router.include_router(intelligence_router)
api_router.include_router(claims_router)
# Table booking is off for now (12 Dec 2026): route unmounted, code kept.
# api_router.include_router(bookings_router)
api_router.include_router(surge_router)
api_router.include_router(orbit_router)
api_router.include_router(scout_heat_router)
api_router.include_router(tap_history_router)
api_router.include_router(dna_router)
api_router.include_router(battles_router)
api_router.include_router(crew_battles_router)
api_router.include_router(heat_map_router)
api_router.include_router(grid_router)
api_router.include_router(api_keys_admin_router)
api_router.include_router(after_party_router)
api_router.include_router(resonance_router)
api_router.include_router(emoji_pulse_router)
api_router.include_router(rolling_deep_router)
api_router.include_router(quests_router)
api_router.include_router(vibe_quest_router)
api_router.include_router(quest_timeline_router)
api_router.include_router(insider_router)
api_router.include_router(dwell_router)
api_router.include_router(ambient_router)
api_router.include_router(kinetic_router)
api_router.include_router(waitlist_router)
api_router.include_router(agent_api_router)
api_router.include_router(shares_router)
api_router.include_router(scene_report_router)
api_router.include_router(moments_router)
# ── External Read API (versioned, API-key authenticated) ─────────────────────
api_router.include_router(public_api_router)
# ── Passive venue onboarding pipeline ────────────────────────────────────────
api_router.include_router(venue_seeder_router)
# ── NDPR compliance (consent, data export, right to erasure) ─────────────────
api_router.include_router(privacy_router)
api_router.include_router(afterglow_router)
api_router.include_router(rhythm_router)

# Include the API router in the main app
app.include_router(api_router)

# ── Agent API distribution (discovery manifest + tight OpenAPI, app-root paths)
from app.routes.agent_dist import router as agent_dist_router
app.include_router(agent_dist_router)


# ── Liveness / health (no DB — safe for Railway health checks & uptime pings) ──
@app.get("/health", tags=["health"])
async def health():
    return {"status": "ok", "service": "viibe-api", "version": app.version}


@app.get("/", tags=["health"])
async def root():
    return {"service": "VIIBE Scene Intelligence API", "status": "ok", "docs": "/docs"}


# ── Venue Big Screen (projection mode) — clean root URL for venue walls ──
@app.get("/screen/{venue_id}", tags=["screen"])
async def venue_big_screen(venue_id: str):
    from pathlib import Path as _Path
    from fastapi.responses import HTMLResponse as _HTMLResponse
    screen_path = _Path(__file__).parent / "static" / "screen.html"
    if screen_path.exists():
        return _HTMLResponse(content=screen_path.read_text(encoding="utf-8"), status_code=200)
    return _HTMLResponse(content="<h1>Big Screen not found</h1>", status_code=404)


# ── Organiser screen: a promoter's live gate and crowd view for their event ──
# The page itself is public; its data is behind the private key in the link,
# checked by /api/organiser/events/{id}. See app/routes/events.py.
@app.get("/organiser/{event_id}", tags=["screen"])
async def organiser_screen(event_id: str):
    from pathlib import Path as _Path
    from fastapi.responses import HTMLResponse as _HTMLResponse
    page = _Path(__file__).parent / "static" / "organiser.html"
    if page.exists():
        return _HTMLResponse(
            content=page.read_text(encoding="utf-8"),
            status_code=200,
            # The private key is in the URL; never send it on as a referrer.
            headers={"Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow"},
        )
    return _HTMLResponse(content="<h1>Organiser screen not found</h1>", status_code=404)

# ===== Middleware =====
app.add_middleware(RateLimitMiddleware)
import os as _os
_ALLOWED_ORIGINS = [o.strip() for o in _os.environ.get(
    "CORS_ALLOWED_ORIGINS",
    "http://localhost:8081,http://localhost:3000"
).split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Agent-Key", "X-Dev-Secret"],
)

# ===== Startup Events =====
@app.on_event("startup")
async def startup():
    await ensure_indexes()
    logger.info("Viibe App API started - indexes ensured")
    # Cold-start liveliness: ambient demo energy, organic-deferring (DEMO_AMBIENT=1)
    from app.services.ambient_demo import ambient_enabled, ambient_loop
    if ambient_enabled():
        asyncio.create_task(ambient_loop())
    # Monday merchant reports: the only moment money can enter
    from app.services.merchant_report import weekly_reports_enabled, weekly_report_loop
    if weekly_reports_enabled():
        asyncio.create_task(weekly_report_loop())
    # Relabel every venue's energy_source so no stale, unlabelled score survives
    # a deploy. Unlabelled venues are never trusted, but they would still render.
    from app.services.synthetic import relabel_all_venues
    asyncio.create_task(relabel_all_venues())
    # The Call: settle staked readings against what the room actually did
    from app.services.stake import settle_loop
    asyncio.create_task(settle_loop())
    # Streak reminders at 8pm Lagos, once per person per night
    from app.services.notifications import streak_reminder_loop
    asyncio.create_task(streak_reminder_loop())
    from app.services.afterglow import afterglow_loop
    asyncio.create_task(afterglow_loop())
    # Grid history: keep the city grid every ten minutes (GRID_HISTORY=0 turns it off)
    from app.services.grid_history import recording_enabled, record_loop
    if recording_enabled():
        asyncio.create_task(record_loop())

# ===== Socket.IO ASGI App =====
socket_app = socketio.ASGIApp(sio, app)

logger.info("Viibe App API initialized - modular architecture loaded")
