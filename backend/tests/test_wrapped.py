"""Wrapped tells a night, a year, an event or a city from real visits and real readings only."""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest

from app.services import wrapped as wr

mongomock_motor = pytest.importorskip("mongomock_motor")

# Friday 4 Dec 2026, 11pm Lagos = 22:00 UTC; Saturday 5 Dec, 11pm Lagos.
FRI = datetime(2026, 12, 4, 22, 0, tzinfo=timezone.utc)
SAT = FRI + timedelta(days=1)


def run(coro):
    return asyncio.run(coro)


def fresh_db():
    return mongomock_motor.AsyncMongoMockClient()["viibe_wrapped_test"]


def seed_venues(db):
    run(db.venues.insert_many([
        {"id": "club", "name": "Escape", "venue_type": "club", "area": "VI", "city": "lagos", "kind": "venue"},
        {"id": "rave", "name": "Night Shift", "venue_type": "rave", "area": "Lekki", "city": "lagos", "kind": "event",
         "starts_at": SAT - timedelta(hours=1), "ends_at": SAT + timedelta(hours=5), "approved": True},
        {"id": "abj", "name": "Abuja Room", "venue_type": "lounge", "area": "Wuse", "city": "abuja", "kind": "venue"},
    ]))


def test_night_and_year_bounds_follow_lagos_time():
    start, end = wr.night_bounds("2026-12-04")
    assert start == datetime(2026, 12, 4, 11, 0, tzinfo=timezone.utc) and end - start == timedelta(days=1)
    assert wr.night_of(datetime(2026, 12, 5, 2, 0, tzinfo=timezone.utc)) == "2026-12-04"   # 3am is still Friday
    assert wr.year_bounds(2026)[0] == datetime(2025, 12, 31, 23, 0, tzinfo=timezone.utc)


def test_attendee_year_counts_real_visits_once_per_place_per_night():
    db = fresh_db()
    seed_venues(db)
    run(db.checkins.insert_many([
        {"venue_id": "club", "user_id": "ada", "source": "manual", "created_at": FRI},
        {"venue_id": "club", "user_id": "ada", "source": "manual", "created_at": FRI + timedelta(hours=2)},  # same night
        {"venue_id": "rave", "user_id": "ada", "source": "manual", "created_at": SAT + timedelta(hours=3)},   # 2am Lagos
        {"venue_id": "club", "user_id": "ada", "source": "manual", "created_at": SAT, "pass_through": True},
        {"venue_id": "club", "user_id": "ada", "source": "auto", "verified": False, "created_at": SAT},
    ]))
    run(db.ratings.insert_many([
        {"venue_id": "rave", "user_id": "tunde", "vibe_score": 91, "timestamp": SAT + timedelta(hours=4)},
        {"venue_id": "rave", "user_id": "demo-scout-1", "vibe_score": 99, "timestamp": SAT + timedelta(hours=4)},
        {"venue_id": "club", "user_id": "ada", "vibe_score": 70, "timestamp": FRI + timedelta(minutes=30)},
    ]))
    w = run(wr.attendee_wrapped(db, "ada", *wr.year_bounds(2026)))
    assert w["nights_out"] == 2 and w["places"] == 2 and w["events"] == 1
    assert w["top_spots"][0]["name"] in ("Escape", "Night Shift")
    assert w["biggest_night"]["name"] == "Night Shift" and w["biggest_night"]["peak"] == 91   # demo 99 ignored
    assert w["latest_arrival"]["at"] == "2:00 AM"
    assert w["scouting"] == {"readings": 1, "places": 1}


def test_attendee_year_survives_expired_checkins_through_readings():
    # Check-ins are deleted after four hours. A year with none left must still
    # count the nights this person rated from inside, once per place per night.
    db = fresh_db()
    seed_venues(db)
    run(db.ratings.insert_many([
        {"venue_id": "club", "user_id": "ada", "vibe_score": 70, "timestamp": FRI},
        {"venue_id": "club", "user_id": "ada", "vibe_score": 80, "timestamp": FRI + timedelta(hours=2)},  # same night
        {"venue_id": "rave", "user_id": "ada", "vibe_score": 88, "timestamp": SAT + timedelta(hours=3)},
        {"venue_id": "rave", "user_id": "tunde", "vibe_score": 93, "timestamp": SAT + timedelta(hours=4)},
    ]))
    w = run(wr.attendee_wrapped(db, "ada", *wr.year_bounds(2026)))
    assert w["empty"] is False
    assert w["nights_out"] == 2 and w["places"] == 2
    assert w["biggest_night"]["name"] == "Night Shift" and w["biggest_night"]["peak"] == 93
    assert w["latest_arrival"]["at"] == "2:00 AM"


def test_a_night_with_nothing_real_says_empty():
    db = fresh_db()
    seed_venues(db)
    run(db.checkins.insert_one({"venue_id": "club", "user_id": "ada", "source": "manual", "created_at": FRI,
                                "pass_through": True}))
    assert run(wr.attendee_wrapped(db, "ada", *wr.night_bounds("2026-12-04")))["empty"] is True
    assert run(wr.attendee_wrapped(db, "demo-scout-4", *wr.year_bounds(2026)))["empty"] is True


def test_event_wrapped_curve_gate_and_energy_from_people_inside():
    db = fresh_db()
    seed_venues(db)
    ev = run(db.venues.find_one({"id": "rave"}, {"_id": 0}))
    doors = SAT - timedelta(hours=1)
    run(db.checkins.insert_many([
        {"venue_id": "rave", "user_id": "a", "source": "manual", "created_at": doors + timedelta(minutes=20)},
        {"venue_id": "rave", "user_id": "a", "source": "manual", "created_at": doors + timedelta(hours=2)},  # re-entry
        {"venue_id": "rave", "user_id": "b", "source": "manual", "created_at": doors + timedelta(minutes=25)},
        {"venue_id": "rave", "user_id": "walker", "source": "manual", "created_at": doors, "pass_through": True},
    ]))
    run(db.ratings.insert_many([
        {"venue_id": "rave", "user_id": "a", "vibe_score": 60, "gate": "slow", "timestamp": doors + timedelta(minutes=30)},
        {"venue_id": "rave", "user_id": "b", "vibe_score": 80, "gate": "slow", "timestamp": doors + timedelta(minutes=35)},
        {"venue_id": "rave", "user_id": "demo-scout-2", "vibe_score": 99, "gate": "clear", "timestamp": doors + timedelta(minutes=35)},
    ]))
    w = run(wr.event_wrapped(db, ev, now=SAT + timedelta(days=1)))
    assert w["inside"] == 2
    assert sum(b["count"] for b in w["arrivals"]) == 2
    assert w["gate"]["consensus"] == "slow" and w["gate"]["readings"] == 2
    assert w["live"]["peak"] == 80
    filled = [b for b in w["energy"] if b["readings"]]
    assert len(filled) == 1 and filled[0]["average"] == 70


def test_city_wrapped_stays_in_its_city_and_counts_real_visits():
    db = fresh_db()
    seed_venues(db)
    run(db.checkins.insert_many([
        {"venue_id": "club", "user_id": "ada", "source": "manual", "created_at": FRI},
        {"venue_id": "club", "user_id": "kemi", "source": "manual", "created_at": FRI},
        {"venue_id": "rave", "user_id": "ada", "source": "manual", "created_at": SAT},
        {"venue_id": "abj", "user_id": "musa", "source": "manual", "created_at": FRI},
        {"venue_id": "club", "user_id": "demo-scout-1", "source": "manual", "created_at": SAT},
    ]))
    run(db.ratings.insert_many([
        {"venue_id": "abj", "user_id": "musa", "vibe_score": 97, "timestamp": FRI},
        {"venue_id": "club", "user_id": "ada", "vibe_score": 88, "timestamp": FRI},
    ]))
    w = run(wr.city_wrapped(db, "lagos", FRI - timedelta(days=1), SAT + timedelta(days=1)))
    assert w["visits"] == 3 and w["people_out"] == 2 and w["scouts"] == 1
    assert w["busiest_night"] == {"night": "2026-12-04", "visits": 2}
    assert w["hottest_moment"]["name"] == "Escape" and w["hottest_moment"]["peak"] == 88   # Abuja's 97 is not Lagos
    assert w["events"] == 1
