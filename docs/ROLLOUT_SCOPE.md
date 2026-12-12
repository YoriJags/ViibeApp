# VIIBE rollout scope: every feature, where it fits, when it switches on

12 December 2026. Nothing here is removed. **Decision (founder, 12 Dec): everything ships
together at launch; no batched release.** The waves below are kept only as a map of what
each feature does for the intelligence layer, not as a release schedule. The only thing
off is table booking.

## The idea that ties it together

VIIBE sells one thing: the live read of a city's energy, and the curve of each night.
Every feature does one of four jobs for that read:

| Job | What it does for the read |
|---|---|
| **Signal** | Adds a reading or a measurement of a room |
| **Supply** | Brings people back, so the rooms keep getting read |
| **Spread** | Takes VIIBE outside the app, so new people arrive |
| **Money** | Turns the read into revenue, without ever touching the score |

The rule that keeps it honest: **money and play can change reach, rank and rewards. They never
change a room's score.** The score only comes from readings, check-ins and measured signals
(the surge policy already damps taps to 0.2x and needs real presence for ELECTRIC).

## The waves

| Wave | When | Gate to open it |
|---|---|---|
| 0, Launch | Friday corridor, Lekki and VI | Now |
| 1, Habit | After 4 corridor weekends | Repeat scouts holding week on week |
| 2, Crowd play | Rooms with steady density | 1,000 users, most corridor rooms read every Friday |
| 3, Money | First merchant pays off a Lift Report | Doctrine in PLAN.md |
| 4, Personality | Once the taste graph has data | Enough rating history per scout |

## Every feature

### Wave 0, Launch (the read itself)

| Feature | Job | Fit |
|---|---|---|
| Readings (Rate sheet, pulse orb) | Signal | The product |
| Check-in, "I'm here" | Signal | Presence, confirms a reading is from inside |
| Map, Intel, Trending (Viibe Exchange), city grid | Signal shown | Where the night is |
| Forecast curve (usual night) | Signal | Cold start: a room is never blank |
| "X scouts heading here" | Signal | Demand before arrival |
| Afterglow and Wrapped | Spread | The card people post |
| Crew, Rolling Deep, venue vote | Supply | Groups decide together, then all read the same room |
| Organiser submissions, claim | Supply | Events and places enter the map |
| Onboarding, AppTutorial | Supply | First minute |

### Wave 1, Habit (keep scouts coming back)

| Feature | Job | Fit |
|---|---|---|
| Clout reward, levels, Vibe Passport | Supply | Status; next step: weight clout by accuracy, not count |
| Streaks, Streak fire, Heat level-up | Supply | Weekly rhythm, Thursday to Saturday |
| Scout of the Night, Top Scouts | Supply | Recognition for the best readers |
| Prediction, as "Called it" | Signal | Rewards the early read that cold start needs most |
| Emoji Pulse | Signal | Lighter than a reading; a passive mood signal |
| Venue Stories | Signal | Visual proof of the room; verifies readings |
| Avatar builder | Supply | Identity on the passport and crew |
| Feature story strip | Supply | Teaches new features as each wave opens |

### Wave 2, Crowd play (the room as a game, once rooms are full)

| Feature | Job | Fit |
|---|---|---|
| Tap reactor, surge, moments | Signal (damped) | Intensity and presence; damped so it never outvotes readings |
| Venue Battle, Crew Battle | Supply, Spread | Rivalry brings crews out on the same night |
| Collective Vibe Quest, Quest timeline | Supply | A room pushing to Peak together |
| No Dulling pulse drops | Signal | One tap from someone at the door |
| SwipeRate | Supply | Quick picks for planning; its swipes count as intent, never as a reading |
| Variable rewards | Supply | Surprise on the bolt; capped so it cannot drive the score |

### Wave 3, Money (after a merchant pays)

| Feature | Job | Fit |
|---|---|---|
| Organiser report, Lift Report | Money | The core revenue |
| Merchant campaigns (2x clout) | Money | Pays for more scouts to come and read; boosts clout, never the score |
| Pulse drops (merchant), reward pools | Money | Venue funds rewards for readings taken there |
| Vibe Coins, cashout | Money, Supply | The rails to pay founding scouts |
| Viibe+ (AI planner, Oracle premium, roast, debrief) | Money | Consumer subscription on top of the free read |

### Wave 4, Personality (the taste graph)

| Feature | Job | Fit |
|---|---|---|
| Vibe DNA, Vibe Match | Signal | Who likes what: the taste graph, sellable to brands |
| Oracle (heuristic peak time) | Signal | Personal "when to go" |
| Cosmic reading, zodiac | Spread | Shareable personality content, feeds the taste profile |

### Off for now

| Feature | Note |
|---|---|
| Table booking | Entry points removed, route unmounted, code kept (12 Dec 2026) |

## How the waves switch on

The app already has admin feature flags (`backend/app/routes/feature_flags.py`, read with
`isFeatureEnabled` in the store) covering about 20 features. To run the waves:

1. Add a flag for every feature above that has none (stories, reactor, battles, coins,
   campaigns, swipe, variable rewards, cosmic, Viibe+, streak ceremonies).
2. Give each flag its wave, and default the launch build to wave 0 only.
3. Opening a wave is one switch in the admin, no app release.

Open question for the founder: whether wave 1 opens with the launch (habit from day one) or
after the first four weekends.
