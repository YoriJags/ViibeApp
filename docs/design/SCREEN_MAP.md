# VIIBE screen map

Owner: the main build session (the integrator). Every design brief starts here: a new
screen is placed on this map, with its job, its way in and its way out, before anyone
designs it. Updated 4 December 2026, from the code on main.

## Who each screen is for

Every screen belongs to exactly one audience. A screen that tries to serve two is split.
Design briefs name the audience first, because each one has a different bar:

| Audience | Who | Where they work | What they need from VIIBE |
|---|---|---|---|
| **Public** | Anyone going out | The app (public tabs) | Where to go, and proof it was worth it |
| **Event organisers** | People who put on an event (rave, concert, block party) | A private web link sent after approval, plus three submit screens in the app | Get listed, run the night, see how it went |
| **Venue owners** | Owners of a fixed place (club, lounge, bar) | The app's Merchant floor, plus a web dashboard | Their room's pulse, their wallet, their settings |
| **Admin** | VIIBE staff | The app's Admin floor, plus a web dashboard | Approve, police, keep the economy honest |

Organisers and venue owners are different people with different screens: an organiser has
a night, a venue owner has a room every night. The founder's split was public, admin and
organisers; venue owners are kept as their own group because their screens already exist
and serve a different job.

## Journeys

**J1. First open**
Onboarding (3 slides) → Live or Demo → (Demo: the demo tutorial) → Map, then the home
pop-up queue: streak, night mood, discover, last call, AfterHours, scout of the night.
*Problem: up to six interruptions stand between a new person and the map.*

**J2. A night out**
Map or Tonight → venue or event page → rate the room / check in / set an alert / book →
the crew sees you arrive → next venue.

**J3. The morning after** (new, afterglow)
- Was inside an event: 10am push → How was it? → The rest → Verdict given → Your night
  card → share.
- Cared but stayed home: 11am push → You missed it → Get an alert for the next date.

**J4. Finding where to go next week**
Tonight → Most loved last week / Better in memory → the event page → How it went → Get an
alert.

**J5. Putting something on the map**
Profile → Put it on the map → Add an event or a place → (Admin) Review → My submissions →
the organiser link (web) → on the night: the organiser screen → after: the organiser
report.

**J6. A venue owner joins**
Claim your venue → admin approves → Merchant floor.
*Problem: the Claim screen has no way in from the app today.*

**J7. Your year**
Profile → Your year (story cards) → share a card.

## Public screens

| Screen | Its one job | Ways in | Ways out | States |
|---|---|---|---|---|
| Onboarding | Say what VIIBE is in three slides | First open | Live or Demo | first run only |
| Live or Demo | Choose real readings or the sample night | Every cold start | Map | |
| Map (home) | Where is it alive right now | Tab, after the choice | Venue page, Tonight, the pop-ups | live, demo, quiet night, offline |
| Tonight | Where to go, ranked | Tab | Venue page; (new) Most loved, Better in memory | live, demo, quiet, empty |
| Crew | Where my people are | Tab, crew push | Member, venue, crew battle | no crew, offline |
| Intel | Understand the city | Tab | Zones, leaderboard, scout profile | live, demo, thin data |
| Profile | Me: level, streak, badges, settings | Tab | Crew, submissions, certify, merchant floor, (new) Your year | signed out, signed in, demo |
| Venue or event page | Is it worth going, and what is it like | Map, Tonight, Crew, pushes, alerts | Rate, check in, alert, book, directions; (new) How it went, Give verdict | live, no reading, demo, ended event |
| Rate (sheet) | Tell VIIBE what the room is like | Venue page, arrival push | Back to the venue | first rating, repeat, cooldown |
| How was it? (A1) | Give a verdict in one tap | 10am push; (to add) event page | The rest | eligible, closed, not inside, given |
| The rest (A2) | Go again, four thumbs, a line | A1 | Verdict given | missing answer, saving, failed |
| Verdict given (A3) | How the room felt | A2; reopening a given verdict | Your night card, Done | enough verdicts, too few |
| You missed it (C1) | The night as it went, then the next date | 11am push | Get an alert; Follow the organiser | next date, no next date |
| Your night (E1) | A card to share | A3; (to add) Profile | Share | inside, verdict given or not |
| Your year (E2) | The year in story cards | (to add) Profile, December | Share a card | empty year |
| Lobby (shortlist) | Compare saved venues | **No way in** | Venue page | empty |

## Event organiser screens

| Screen | Where | Its one job | Ways in | Ways out | States |
|---|---|---|---|---|---|
| Add an event | App, submit/event | Put an event forward | Profile, "Put it on the map" | My submissions, Certify | five steps, signed out |
| Add a place | App, submit/place | Put a ground forward (a field or hall an event uses) | Profile, Add an event | My submissions | |
| My submissions | App, submit/mine | Where each submission stands, and the organiser link once live | Profile, after submitting | Organiser link | pending, live, rejected |
| Get Certified | App, submit/certify | Apply for the VIIBE Certified mark | Profile, Add an event | | applied, approved |
| On the night | Web, /organiser/{id}?key= (organiser.html) | Run the night: arrivals every 10 minutes, the gate, energy inside, the pin, what ticket holders are told | The private link from My submissions | | before doors, live, ended, bad key |
| The report (F1) | Web, same link after the event | How it went: verdict, the ridge, attendees' lines, the next date | The same link, once the event ends | Set the next date | too few verdicts, enough verdicts. **Not built yet** |

*Gap: an organiser has no home. Their screens are spread across Profile and a web link.
Proposal: My submissions becomes "My events", the organiser's one home in the app, with
the live link and the report link on each event.*

## Venue owner screens

| Screen | Where | Its one job | Ways in | States |
|---|---|---|---|---|
| Claim your venue | App, claim | A venue owner signs up | **No way in** | |
| Overview | App, Merchant floor | How the room is doing tonight | Profile, "Merchant floor" (approved owners only) | |
| Pulse | App, Merchant floor | The room's energy over time | Merchant tab | |
| Wallet | App, Merchant floor | Balance and spend | Merchant tab | |
| Top up | App, merchant/topup/[venue_id] | Add funds | Wallet | |
| Settings | App, Merchant floor | Venue details | Merchant tab | |
| Venue dashboard (old) | App, merchant/[venue_id] | (overlaps Overview) | **No way in** | |
| Merchant web dashboard | Web, merchant.html | (overlaps the Merchant floor) | Direct URL | |
| Big Screen | Web, /screen/{venue_id} | The room's live energy on a screen inside the venue | Direct URL | |

## Admin screens

| Screen | Where | Its one job | Ways in |
|---|---|---|---|
| Dashboard | App, Admin floor | The day at a glance | Admin sign-in |
| Review | App, Admin floor | Approve or reject submissions and claims | Admin tab |
| Venues | App, Admin floor | Manage the venue list | Admin tab |
| Users | App, Admin floor | Find and act on accounts | Admin tab |
| Logs | App, Admin floor | What happened, when | Admin tab |
| Economy | App, Admin floor | Coins, pricing, payouts | Admin tab |
| Treasury | App, admin/treasury | (overlaps Economy) | **No way in**; its buttons are dead links |
| Admin web dashboard | Web, admin.html | (overlaps the Admin floor) | Direct URL |

## Problems the map shows

1. **Orphan screens.** Lobby, Claim your venue, rate/[id], merchant/[venue_id] and
   admin/treasury have no way in from inside the app. Claim matters most: it is how a
   venue owner joins.
2. **Dead links.** The treasury screen's buttons go to /admin/venues (the admin group's
   URL is /venues) and /admin/pricing (no such screen; Economy is the nearest).
3. **Two "your night" screens.** AfterHours (the home pop-up recap: heat reached,
   check-ins, ratings, streak) and the new Your night card cover the same morning.
   Proposal: one Your night card for every night. Events add the verdict and the ridge;
   club and lounge nights keep the AfterHours figures. AfterHours leaves the pop-up queue,
   and the 10am push or Profile opens the card.
4. **The first-run pop-up stack.** Onboarding, the choice, the demo tutorial, then up to
   six pop-ups. Proposal: at most one pop-up per session, in a fixed priority order, never
   on the first open.
5. **Afterglow only reachable by push.** It still needs its ways in: How it went and
   Give verdict on the event page, Most loved on Tonight, Your year and Your nights on
   Profile. These go in after the design pass merges, because those screens are being
   restyled now.

## Rules

- Every screen has one job, written in the table above. If a screen needs two lines to
  say its job, it is two screens.
- Every screen has a way in and a way out that a person can find without a push.
- A new screen is added here before it is designed.
- At most one pop-up per session.
