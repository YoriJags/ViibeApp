"""Afterglow: verdicts only from people verified inside, honest summaries, and the morning after."""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest

from app.services import afterglow as ag

mongomock_motor = pytest.importorskip("mongomock_motor")

NOW = datetime(2026, 12, 6, 10, 0, tzinfo=timezone.utc)
START = NOW - timedelta(hours=10)
END = NOW - timedelta(hours=4)


def run(coro):
    return asyncio.run(coro)


def fresh_db():
    return mongomock_motor.AsyncMongoMockClient()["viibe_afterglow_test"]


def event(eid="e1", **kw):
    base = {"id": eid, "kind": "event", "name": "Night Shift", "city": "lagos", "venue_type": "rave",
            "starts_at": START, "ends_at": END, "approved": True, "organiser_name": "Shift Co"}
    return {**base, **kw}


def checkin(user, at=None, **kw):
    return {"venue_id": "e1", "user_id": user, "created_at": at or START + timedelta(hours=1), **kw}


def verdicts(*overalls, again=True):
    return [{"overall": o, "again": again, "aspects": {"sound": "up"}} for o in overalls]


class Pushes:
    def __init__(self):
        self.sent, self.seen = [], set()

    async def send(self, uid, title, body, data):
        self.sent.append((uid, title, body, data))

    async def first_time(self, key):
        if key in self.seen:
            return False
        self.seen.add(key)
        return True


# ── Who counts as inside ────────────────────────────────────────────────────

@pytest.mark.parametrize("row,inside", [
    (checkin("a", source="manual"), True),
    (checkin("a", at=START - timedelta(minutes=40), source="manual"), True),      # just before doors
    (checkin("a", at=START - timedelta(hours=3), source="manual"), False),       # hours early
    (checkin("a", at=END + timedelta(minutes=5), source="manual"), False),       # after it ended
    (checkin("a", source="manual", pass_through=True), False),                   # walk-past
    (checkin("a", source="auto", verified=False), False),                        # unverified position
    (checkin("a", source="auto", verified=True,
             left_at=START + timedelta(hours=1, minutes=2)), False),             # two minutes: walk-past
    (checkin("a", source="auto", verified=True,
             left_at=START + timedelta(hours=3)), True),
])
def test_only_a_real_visit_during_the_event_counts(row, inside):
    assert ag.counts_as_inside(row, START, END) is inside


def test_eligibility_follows_the_window_and_one_verdict_each():
    db = fresh_db()
    run(db.checkins.insert_many([checkin("ada", source="manual"), checkin("demo-scout-3", source="manual")]))
    e = event()
    assert run(ag.eligibility(db, "ada", e, END - timedelta(minutes=1)))["eligible"] is False   # not over yet
    assert run(ag.eligibility(db, "ada", e, NOW))["eligible"] is True
    assert run(ag.eligibility(db, "ada", e, END + ag.OPEN_FOR + timedelta(minutes=1)))["eligible"] is False
    assert run(ag.eligibility(db, "demo-scout-3", e, NOW))["eligible"] is False                  # demo account
    assert run(ag.eligibility(db, "tunde", e, NOW))["eligible"] is False                         # never inside
    run(db.event_verdicts.insert_one({"event_id": "e1", "user_id": "ada", "overall": "great"}))
    assert run(ag.eligibility(db, "ada", e, NOW))["given"] is True


def test_a_verdict_line_cannot_carry_contacts_or_markup():
    good = {"overall": "great", "again": True, "aspects": {"sound": "up"}, "text": "The closing set was unreal"}
    assert ag.validate_verdict(good) == []
    assert ag.validate_verdict({**good, "text": "tickets at www.example.com"})
    assert ag.validate_verdict({**good, "text": "call 08031234567"})
    assert ag.validate_verdict({**good, "text": "<b>hi</b>"})
    assert ag.validate_verdict({**good, "overall": "amazing"})
    assert ag.validate_verdict({**good, "aspects": {"bar": "up"}})
    assert ag.validate_verdict({**good, "again": "yes"})


# ── What the verdicts say ───────────────────────────────────────────────────

def test_too_few_verdicts_show_the_count_and_nothing_else():
    s = ag.summarise(verdicts("unforgettable", "unforgettable", "great", "great"), {"average": 50})
    assert s == {"verdicts": 4, "enough": False, "live": {"average": 50}}


@pytest.mark.parametrize("live_avg,label", [(60, "better_in_memory"), (82, "held_up"), (95, "didnt_hold_up")])
def test_the_afterglow_label_compares_memory_with_the_live_reading(live_avg, label):
    s = ag.summarise(verdicts("great", "great", "great", "great", "great"), {"average": live_avg})
    assert s["score"] == 80 and s["afterglow"]["label"] == label


def test_live_reading_counts_real_scouts_during_the_event_only():
    db = fresh_db()
    run(db.ratings.insert_many([
        {"venue_id": "e1", "user_id": "ada", "vibe_score": 70, "timestamp": START + timedelta(hours=1)},
        {"venue_id": "e1", "user_id": "tunde", "vibe_score": 90, "timestamp": START + timedelta(hours=2)},
        {"venue_id": "e1", "user_id": "demo-scout-1", "vibe_score": 99, "timestamp": START + timedelta(hours=2)},
        {"venue_id": "e1", "user_id": "bot", "vibe_score": 99, "synthetic": True, "timestamp": START + timedelta(hours=2)},
        {"venue_id": "e1", "user_id": "late", "vibe_score": 10, "timestamp": END + timedelta(hours=1)},
    ]))
    live = run(ag.live_reading(db, event()))
    assert live["average"] == 80 and live["peak"] == 90 and live["readings"] == 2


# ── The city ────────────────────────────────────────────────────────────────

def test_trending_ranks_by_verdict_and_skips_thin_or_held_events():
    db = fresh_db()
    run(db.venues.insert_many([
        event("loved"), event("fine", name="Fine Night"), event("thin", name="Thin"),
        event("held", name="Held", approved=False, source="community"),
    ]))
    rows = []
    for eid, overall, n in (("loved", "unforgettable", 6), ("fine", "good", 6), ("thin", "unforgettable", 3),
                            ("held", "unforgettable", 6)):
        rows += [{"event_id": eid, "user_id": f"{eid}{i}", "overall": overall, "again": True, "aspects": {}}
                 for i in range(n)]
    run(db.event_verdicts.insert_many(rows))
    t = run(ag.trending(db, "lagos", 7, NOW))
    assert [r["id"] for r in t["most_loved"]] == ["loved", "fine"]


# ── The morning after ───────────────────────────────────────────────────────

def _night_that_went_off(db, eid="e1", name="Night Shift"):
    run(db.venues.insert_one(event(eid, name=name)))
    run(db.event_verdicts.insert_many([
        {"event_id": eid, "user_id": f"v{eid}{i}", "overall": "unforgettable", "again": True, "aspects": {}}
        for i in range(6)]))


def test_missed_reaches_interested_people_who_were_not_inside_once():
    db = fresh_db()
    _night_that_went_off(db)
    run(db.venue_intent_events.insert_many([
        {"venue_id": "e1", "user_id": "kemi", "ts": NOW - timedelta(days=2)},   # cared, stayed home
        {"venue_id": "e1", "user_id": "ada", "ts": NOW - timedelta(days=2)},    # cared, went
        {"venue_id": "e1", "user_id": "old", "ts": NOW - timedelta(days=30)},   # interest long gone
    ]))
    run(db.checkins.insert_one(checkin("ada", source="manual")))
    p = Pushes()
    assert run(ag.missed_pass(db, p.send, p.first_time, "2026-12-05", NOW)) == 1
    assert p.sent[0][0] == "kemi" and "6 people who were inside" in p.sent[0][2]
    assert run(ag.missed_pass(db, p.send, p.first_time, "2026-12-05", NOW)) == 0     # never twice


def test_missed_stays_quiet_about_a_night_that_did_not_go_off():
    db = fresh_db()
    run(db.venues.insert_one(event()))
    run(db.event_verdicts.insert_many([
        {"event_id": "e1", "user_id": f"v{i}", "overall": "meh", "again": False, "aspects": {}} for i in range(6)]))
    run(db.venue_alerts.insert_one({"venue_id": "e1", "user_id": "kemi"}))
    p = Pushes()
    assert run(ag.missed_pass(db, p.send, p.first_time, "2026-12-05", NOW)) == 0


def test_missed_sends_one_push_per_person_for_their_best_night():
    db = fresh_db()
    _night_that_went_off(db, "e1", "Night Shift")
    _night_that_went_off(db, "e2", "Block Party")
    run(db.event_verdicts.update_many({"event_id": "e2"}, {"$set": {"overall": "great"}}))
    run(db.lobby.insert_many([{"venue_id": "e1", "user_id": "kemi"}, {"venue_id": "e2", "user_id": "kemi"}]))
    p = Pushes()
    assert run(ag.missed_pass(db, p.send, p.first_time, "2026-12-05", NOW)) == 1
    assert p.sent[0][3]["event_id"] == "e1"


def test_the_prompt_asks_only_people_verified_inside_and_only_once():
    db = fresh_db()
    run(db.venues.insert_one(event()))
    run(db.checkins.insert_many([
        checkin("ada", source="manual"),
        checkin("walker", source="manual", pass_through=True),
        checkin("demo-scout-2", source="manual"),
    ]))
    p = Pushes()
    assert run(ag.afterglow_prompt_pass(db, p.send, p.first_time, NOW)) == 1
    assert p.sent[0][0] == "ada" and p.sent[0][1] == "How was Night Shift?"
    assert run(ag.afterglow_prompt_pass(db, p.send, p.first_time, NOW)) == 0


# ── Routes ──────────────────────────────────────────────────────────────────

def test_the_route_still_finds_an_event_after_it_leaves_the_map(monkeypatch):
    """Disproving test: verdicts open when the event ends, after is_listed has dropped it."""
    from app.routes import afterglow as routes
    from app.services.events import is_listed
    db = fresh_db()
    ended = event(starts_at=datetime.now(timezone.utc) - timedelta(days=1, hours=6),
                  ends_at=datetime.now(timezone.utc) - timedelta(days=1))
    run(db.venues.insert_one(dict(ended)))
    monkeypatch.setattr(routes, "db", db)
    assert is_listed(ended) is False
    assert run(routes._event("e1"))["id"] == "e1"
    run(db.venues.update_one({"id": "e1"}, {"$set": {"approved": False, "source": "community"}}))
    with pytest.raises(Exception):
        run(routes._event("e1"))


def test_stay_runs_from_first_arrival_to_last_departure_inside_the_event():
    db = fresh_db()
    run(db.checkins.insert_many([
        checkin("ada", at=START + timedelta(minutes=40), source="manual", left_at=START + timedelta(hours=2)),
        checkin("ada", at=START + timedelta(hours=3), source="manual"),                 # back in, never left
        checkin("ada", at=START - timedelta(hours=5), source="manual"),                 # hours before: not this event
    ]))
    s = run(ag.stay(db, "ada", event()))
    assert s["inside_since"] == (START + timedelta(minutes=40)).isoformat()
    assert s["inside_until"] == END.isoformat()
    assert run(ag.stay(db, "tunde", event()))["inside_since"] is None


# ── The morning after, once check-ins have expired ──────────────────────────

def reading(user, at, **kw):
    return {"venue_id": "e1", "user_id": user, "vibe_score": 80, "timestamp": at, **kw}


def test_a_reading_from_inside_still_proves_the_visit_after_checkins_are_deleted():
    """Check-ins go after 4 hours; the prompt is sent at 10am. Readings must carry the proof."""
    db = fresh_db()
    run(db.venues.insert_one(event()))
    run(db.ratings.insert_many([
        reading("ada", START + timedelta(hours=1)), reading("ada", START + timedelta(hours=3)),
        reading("bisi", START + timedelta(hours=2)),
        reading("late", END + timedelta(hours=1)),                        # after it ended
        reading("bot", START + timedelta(hours=1), synthetic=True),
        reading("demo-scout-1", START + timedelta(hours=1)),
    ]))
    p = Pushes()
    assert run(ag.afterglow_prompt_pass(db, p.send, p.first_time, NOW)) == 2
    assert {s[0] for s in p.sent} == {"ada", "bisi"}
    s = run(ag.stay(db, "ada", event()))
    assert s["stay_basis"] == "readings" and s["inside_until"] == (START + timedelta(hours=3)).isoformat()
    assert run(ag.stay(db, "bisi", event()))["inside_until"] is None     # one reading: departure unknown


def test_someone_who_took_a_reading_inside_is_not_told_they_missed_it():
    db = fresh_db()
    _night_that_went_off(db)
    run(db.lobby.insert_one({"venue_id": "e1", "user_id": "ada"}))
    run(db.ratings.insert_one(reading("ada", START + timedelta(hours=1))))
    p = Pushes()
    assert run(ag.missed_pass(db, p.send, p.first_time, "2026-12-05", NOW)) == 0


def test_nights_lists_only_ended_events_you_were_inside_latest_first():
    db = fresh_db()
    old = {"starts_at": START - timedelta(days=30), "ends_at": END - timedelta(days=30)}
    run(db.venues.insert_many([
        event(), event("old", name="Old", **old), event("elsewhere"),
        event("on", starts_at=NOW - timedelta(hours=1), ends_at=NOW + timedelta(hours=3)),
        {"id": "club", "kind": "venue", "name": "Escape"},
    ]))
    run(db.ratings.insert_many([
        reading("ada", START + timedelta(hours=1)),
        {**reading("ada", NOW), "venue_id": "on"}, {**reading("ada", START), "venue_id": "club"},
        {**reading("tunde", START + timedelta(hours=1)), "venue_id": "elsewhere"},
    ]))
    run(db.event_verdicts.insert_one({"event_id": "old", "user_id": "ada", "overall": "great"}))
    nights = run(ag.nights_for(db, "ada", NOW))
    assert [n["event"]["id"] for n in nights] == ["e1", "old"]
    assert nights[0]["can_give_verdict"] is True and nights[0]["overall"] is None
    assert nights[1]["can_give_verdict"] is False and nights[1]["overall"] == "great"
    assert run(ag.nights_for(db, "demo-scout-1", NOW)) == []


def test_an_ended_event_keeps_its_page_but_a_held_or_undated_one_does_not():
    from app.services.events import has_page, is_listed
    e = event(ends_at=NOW - timedelta(days=3), starts_at=NOW - timedelta(days=3, hours=6))
    assert is_listed(e, NOW) is False and has_page(e, NOW) is True
    assert has_page({**e, "approved": False, "source": "community"}, NOW) is False
    assert has_page({"kind": "event"}, NOW) is False
    soon = event(starts_at=NOW + timedelta(days=20), ends_at=NOW + timedelta(days=20, hours=6))
    assert has_page(soon, NOW) is False
