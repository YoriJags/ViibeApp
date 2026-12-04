"""The venue page's scene module reads only real, recent scene answers."""
from datetime import datetime, timedelta, timezone

import pytest

from app.services.scene_consensus import summarise

mongomock_motor = pytest.importorskip("mongomock_motor")


def test_the_leading_answer_and_its_share():
    s = summarise("club", ["killing_it", "killing_it", "good_set", "killing_it"])
    assert s == {"question": "set", "answer": "killing_it", "count": 3, "total": 4, "window_minutes": 90}


def test_a_tie_never_rounds_the_room_up():
    assert summarise("lounge", ["on_point", "slow_service"])["answer"] == "slow_service"


def test_answers_to_another_scene_question_are_ignored():
    s = summarise("concert", ["killing_it", "going_off"])
    assert s["question"] == "crowd_response" and s["answer"] == "going_off" and s["total"] == 1


def test_no_answers_yet_says_so_and_untyped_venues_have_no_module():
    assert summarise("rave", [])["answer"] is None
    assert summarise("restaurant", ["killing_it"]) is None


def test_only_real_recent_ratings_count():
    import asyncio
    from app.services.scene_consensus import scene_consensus
    db = mongomock_motor.AsyncMongoMockClient()["viibe_test"]
    now = datetime.now(timezone.utc)
    asyncio.run(db.ratings.insert_many([
        {"venue_id": "v1", "user_id": "ada", "venue_specific": "killing_it", "timestamp": now - timedelta(minutes=10)},
        {"venue_id": "v1", "user_id": "tunde", "venue_specific": "mellow", "timestamp": now - timedelta(minutes=20)},
        {"venue_id": "v1", "user_id": "demo-scout-1", "venue_specific": "killing_it", "timestamp": now},
        {"venue_id": "v1", "user_id": "old", "venue_specific": "killing_it", "timestamp": now - timedelta(hours=3)},
        {"venue_id": "v1", "user_id": "redo", "venue_specific": "killing_it", "timestamp": now, "superseded": True},
    ]))
    s = asyncio.run(scene_consensus(db, {"id": "v1", "venue_type": "club"}, now))
    assert s["total"] == 2 and s["answer"] == "mellow"   # 1 to 1: the lower answer
