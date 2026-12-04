"""
Vibe App - Configuration & Database Connection
Centralizes all environment variables, constants, and database setup.
"""
import os
import logging
from pathlib import Path
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
import socketio

ROOT_DIR = Path(__file__).parent.parent
load_dotenv(ROOT_DIR / '.env')

# ===== Database =====
MONGO_URL = os.environ.get('MONGO_URL', '')
DB_NAME = os.environ.get('DB_NAME', 'vibe_app')

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# ===== Paystack =====
PAYSTACK_SECRET_KEY = os.environ.get('PAYSTACK_SECRET_KEY', '')
PAYSTACK_PUBLIC_KEY = os.environ.get('PAYSTACK_PUBLIC_KEY', '')

# ===== Socket.IO =====
sio = socketio.AsyncServer(
    async_mode='asgi',
    cors_allowed_origins='*',
    logger=False,
    engineio_logger=False,
)

# ===== Logging =====
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger('vibe_app')

# ===== Constants =====
GEOFENCE_RADIUS_METERS = 100  # Default fallback; venues override via geofence_radius_m
MAX_RATINGS_PER_VENUE_PER_DAY = 2
RATING_COOLDOWN_MINUTES = 5       # Scouts can re-rate same venue every 5 minutes
SESSION_EXPIRY_DAYS = 7
VIBE_SCORE_WINDOW_HOURS = 1

PULSE_DROP_TIERS = {
    "spark": {
        "name": "Spark",
        "price": 5000,
        "radius_km": 2,
        "glow_boost": 20,
        "chart_placement": None,
        "duration_hours": 2,
        "description": "2km radius push + 20% glow increase",
    },
    "flare": {
        "name": "Flare",
        "price": 15000,
        "radius_km": 5,
        "glow_boost": 40,
        "chart_placement": 3,
        "duration_hours": 4,
        "description": "5km radius push + Top 3 chart placement",
    },
    "supernova": {
        "name": "Supernova",
        "price": 50000,
        "radius_km": 50,
        "glow_boost": 100,
        "chart_placement": 1,
        "duration_hours": 8,
        "custom_icon": True,
        "description": "City-wide push + #1 Trending + Custom Map Icon",
    },
}

async def ensure_indexes():
    """Create MongoDB indexes for optimal query performance."""
    # ratings: most queried collection - time-windowed lookups per user/venue
    await db.ratings.create_index([("user_id", 1), ("venue_id", 1), ("timestamp", -1)])
    await db.ratings.create_index([("venue_id", 1), ("timestamp", -1)])
    await db.ratings.create_index([("timestamp", -1), ("superseded", 1)])
    # taxonomy_id: sparse index for future multi-market queries (null = default Lagos template)
    await db.ratings.create_index("taxonomy_id", sparse=True)

    # venues: city+score for leaderboard, city+area for district ranking
    await db.venues.create_index([("city", 1), ("current_vibe_score", -1)])
    await db.venues.create_index([("city", 1), ("area", 1)])
    await db.venues.create_index("id", unique=True)
    # grid history: one row per cell per ten-minute bucket (services/grid_history.py)
    await db.grid_history.create_index([("cell", 1), ("bucket", 1)], unique=True)
    await db.grid_history.create_index([("city", 1), ("res", 1), ("bucket", 1)])
    # the city grid reads venues by bounding box (routes/grid.py)
    await db.venues.create_index([("coordinates.lat", 1), ("coordinates.lng", 1)])
    # push_log: one row per push that must not repeat (services/notifications.first_time).
    # Unique so two simultaneous events cannot both send; kept 14 days.
    await db.push_log.create_index("key", unique=True)
    await db.push_log.create_index("at", expireAfterSeconds=14 * 24 * 3600)
    # afterglow verdicts: one per person per event (routes/afterglow.py)
    await db.event_verdicts.create_index([("event_id", 1), ("user_id", 1)], unique=True)

    # users: login/signup lookups + leaderboard sorting
    await db.users.create_index("id", unique=True)
    await db.users.create_index("phone", unique=True)
    await db.users.create_index("username", unique=True)
    await db.users.create_index([("clout_points", -1)])

    # user_sessions: auth lookups on every request
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)

    # pulse_drops: venue history + admin ledger
    await db.pulse_drops.create_index([("venue_id", 1), ("created_at", -1)])
    await db.pulse_drops.create_index([("created_at", -1)])

    # merchant_wallets + transactions
    await db.merchant_wallets.create_index("venue_id", unique=True)
    await db.wallet_transactions.create_index([("wallet_id", 1), ("timestamp", -1)])

    # platform_revenue: time-range analytics
    await db.platform_revenue.create_index([("timestamp", -1)])
    await db.platform_revenue.create_index("city")
    await db.platform_revenue.create_index("tier")

    # pending_topups: payment reference lookup + idempotency
    await db.pending_topups.create_index("reference", unique=True)
    await db.pending_topups.create_index("idempotency_key", sparse=True)

    # pending_subscriptions: Vibe+ payment reference + user lookup
    await db.pending_subscriptions.create_index("reference", unique=True)
    await db.pending_subscriptions.create_index("user_id")

    # lobby: user shortlist lookups
    await db.lobby.create_index([("user_id", 1), ("venue_id", 1)], unique=True)
    await db.lobby.create_index([("user_id", 1), ("added_at", -1)])

    # config: key lookups
    await db.config.create_index("key", unique=True)

    # ghost check-ins: TTL auto-expiry + venue/user lookups
    await db.checkins.create_index("expires_at", expireAfterSeconds=0)
    await db.checkins.create_index([("venue_id", 1), ("status", 1)])
    await db.checkins.create_index([("user_id", 1), ("status", 1)])
    # Auto presence: durable arrivals and departures, which outlive the
    # check-in documents the TTL index deletes.
    await db.presence_events.create_index([("venue_id", 1), ("at", -1)])
    await db.presence_events.create_index([("user_id", 1), ("at", -1)])
    # Events: venue documents with kind="event". Organiser keys live apart from
    # them on purpose, so no endpoint that returns venues can ever leak one.
    await db.venues.create_index([("kind", 1), ("city", 1), ("starts_at", 1)])
    await db.event_keys.create_index("event_id", unique=True)
    # Ticketing partners: keys looked up by hash; events keyed by the partner's own id.
    await db.partners.create_index("key_hash", unique=True)
    await db.venues.create_index([("partner_id", 1), ("external_id", 1)], sparse=True)
    await db.event_scans.create_index([("event_id", 1), ("window_start", 1)], unique=True)

    # vibe streaks: per-user unique + leaderboard
    await db.streaks.create_index("user_id", unique=True)
    await db.streaks.create_index([("current_streak", -1)])

    # venue stories: TTL auto-expiry + venue/user lookups
    await db.stories.create_index("expires_at", expireAfterSeconds=0)
    await db.stories.create_index([("venue_id", 1), ("created_at", -1)])
    await db.stories.create_index([("user_id", 1), ("created_at", -1)])

    # vibe snapshots: permanent audit-grade records — no TTL
    # Snapshots carry full score provenance (sample_size, confidence_band, signal_weights)
    # and must be retained indefinitely for data licensing due diligence.
    # MIGRATION: if upgrading from the 72h TTL version, drop the old index:
    #   db.vibe_snapshots.drop_index("timestamp_1")
    await db.vibe_snapshots.create_index([("venue_id", 1), ("timestamp", -1)])
    await db.vibe_snapshots.create_index([("timestamp", -1)])

    # crews: invite code lookup + member lookup
    await db.crews.create_index("invite_code", unique=True)
    await db.crews.create_index("members")
    await db.crew_votes.create_index([("crew_id", 1), ("status", 1)])

    # alert preferences: per-user unique
    await db.alert_preferences.create_index("user_id", unique=True)

    # aura shields: per-venue unique
    # Score Alerts config. Collection name predates the rename.
    await db.aura_shields.create_index("venue_id", unique=True)

    # campaigns: venue+status, city+status+expiry, TTL auto-cleanup
    # Partial unique index prevents two active campaigns per venue (race condition fix)
    await db.campaigns.create_index(
        [("venue_id", 1)],
        unique=True,
        partialFilterExpression={"status": "active"},
        name="unique_active_campaign_per_venue",
    )
    await db.campaigns.create_index([("city", 1), ("status", 1), ("expires_at", 1)])
    await db.campaigns.create_index("expires_at", expireAfterSeconds=0)

    # certifications: certified venues sorted by score
    await db.venues.create_index([("vibe_certified", 1), ("current_vibe_score", -1)])

    # rolling deep sessions: TTL 2h, one session per crew
    await db.rolling_deep_sessions.create_index("expires_at", expireAfterSeconds=0)
    await db.rolling_deep_sessions.create_index("crew_id", unique=True)

    # emoji pulse: TTL 2h, query by venue + time window
    await db.venue_emoji_pulses.create_index("expires_at", expireAfterSeconds=0)
    await db.venue_emoji_pulses.create_index([("venue_id", 1), ("ts", -1)])
    await db.venue_emoji_pulses.create_index(
        [("venue_id", 1), ("user_id", 1)], unique=True
    )

    # api_keys: external partner key lookups (public read API)
    await db.api_keys.create_index("key", unique=True)
    await db.api_keys.create_index([("active", 1)])
    # intelligence API keys (hashed) and their daily usage (services/api_access.py)
    await db.intel_keys.create_index("key_hash", unique=True)
    await db.intel_keys.create_index("id", unique=True)
    await db.api_usage.create_index([("key_id", 1), ("day", 1)], unique=True)

    # NDPR compliance collections
    await db.consent_records.create_index("user_id", unique=True)
    await db.consent_audit_log.create_index([("user_id", 1), ("timestamp", -1)])
    await db.deletion_requests.create_index([("user_id", 1), ("status", 1)])
    await db.deletion_requests.create_index([("status", 1), ("deletion_due_by", 1)])

    logger.info("MongoDB indexes ensured")


CITIES = {
    "lagos": {
        "name": "Lagos",
        "code": "lagos",
        "center": {"lat": 6.4281, "lng": 3.4219},
        "radius_km": 30,
        "vibe_weights": {"club": 1.2, "lounge": 0.9, "restaurant": 0.8},
    },
    "abuja": {
        "name": "Abuja",
        "code": "abuja",
        "center": {"lat": 9.0579, "lng": 7.4951},
        "radius_km": 25,
        "vibe_weights": {"club": 0.9, "lounge": 1.3, "restaurant": 1.0},
    },
    "port_harcourt": {
        "name": "Port Harcourt",
        "code": "port_harcourt",
        "center": {"lat": 4.8156, "lng": 7.0498},
        "radius_km": 20,
        "vibe_weights": {"club": 1.1, "lounge": 1.0, "restaurant": 0.9},
    },
    "ibadan": {
        "name": "Ibadan",
        "code": "ibadan",
        "center": {"lat": 7.3775, "lng": 3.9470},
        "radius_km": 20,
        "vibe_weights": {"club": 0.8, "lounge": 1.1, "restaurant": 1.2},
    },
}
