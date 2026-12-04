# G8: aesthetics pass, screen by screen

System: Direction 1, Editorial Night (docs/design/v2), with Direction 2's rings only on
live numbers. Bar: the approved afterglow plan (docs/design/afterglow). Restyle only:
every feature, button, data point and flow stays.

Rules for every screen:

- One bold thing per screen. Pink `#FF3366` goes on the one thing to tap and on VIIBE
  Certified, nowhere else. Peak is gold. Scores take their energy colour.
- No neon glows, drop shadows, gradient fills or emoji used as icons. Ionicons outline.
- Sentence case. Uppercase only for the 11px kicker style. No em dashes. Plain words.
- A number appears only when a reading backs it. Live with no reading says
  "No reading yet", never 0 or a default. The demo shows one story (the demo venues in
  src/data/demoData.ts) and labels itself once, quietly.
- Text readable on the warm black (ink, inkSoft, inkFaint only). Touch targets 44px or more.
- Every screen shot at 390x844, demo and live, looked at, fixed, shot again.

---

## 1. Venue page (app/venue/[id].tsx)

**Who it's for.** Someone deciding whether to go now (outside), and a scout who is
inside and can rate it. Mockups: d1_venue_club, d1_venue_lounge, d1_venue_rave,
d1_event_concert.

**The one thing that stands out.** The reading: the big number in its energy colour
under the venue name. Everything else is quiet surfaces. The only pink is the
"Rate the Viibe" button (and Certified when the venue has it).

**Layout.** Photo hero, fading into the warm black. Over its foot: scene tag in the
scene accent (Club cyan, Lounge copper, Rave lime...), area, marks (Certified, Verified
venue). Name at 44 (34 when long). The reading row: number, state and trend
("Peak · Heating up"), the source line, and "N here now" on the right. Below: the scene
module and event details (kept as they are), stories, then four tiles (Crowd, Door,
Entry, Tables) that replace the old stats strip, velocity chip and context line.
Tabs in sentence case with a pink underline. Footer: one quiet pill (Check in, or
Directions when check-in isn't available) and one pink pill (Rate the Viibe).

**States.**

| State | Hero | Tiles | Now tab |
|---|---|---|---|
| Live, scouts reading | Number, state, "3 scouts · 4m ago" | Crowd, Door from the reading | Ladder, confidence, freshness, narrative |
| Live, no reading | "No reading yet" + "A score appears the moment a scout inside taps in." No number. | Crowd, Door: "No reading yet" | Empty line, no ladder, no narrative, no "pts to Peak" |
| Demo | Number, state, "Sample reading" (quiet). No "DEMO SCORE". | Sample values | As live, with sample data |
| Not signed in | Footer: Directions + "Sign in to rate" (quiet) | | |
| Outside the venue | Footer: Directions + "Get closer" (quiet) | | |
| Inside / demo | Footer: Check in + Rate the Viibe (pink) | | |
| Rating limit reached | "Limit reached" (quiet) | | |
| Loading | Skeleton on warm black | | |
| Not found | "Venue not found" + Go back | | |

**Copy rules.** "Scout photo 12 min ago" only when a snapshot time exists (the demo's
invented "Verified 4m ago" is gone). Freshness: "Reading expires in 4:12". Quiet for
days reads "No activity for 3 days", never "207061+ min". Persona toasts lose their emoji.

**Sub-components restyled to match:** EmojiPulse (Ionicons with a word, not emoji),
VibeMomentum, ScoutPressureChip, VenueIntentBar, VenueInsiderPanel, PulseCheckCard,
VenueTimers, StoryBubble (plain pink ring, no gradient).

## 2. Bottom tab bar (src/components/AnimatedTabBar.tsx)

**Who it's for.** Everyone, on every public screen.
**Stands out.** Nothing; it should disappear. The active tab is the only accent: pink icon,
ink label.
**States.** Five tabs, or a filtered set in launch mode; active, inactive.
**Changes.** Drop the blur, glow halo, sliding pill, nub, scale animation and uppercase
labels. Fade from transparent to warm black like the mockup. 24px outline icons, 11px
sentence-case labels, inactive in inkFaint. Each tab 44px+ with role "tab" and its label.

## 3. Home, the remaining pieces (app/(public)/index.tsx and its cards)

**Who it's for.** Someone opening the app to decide where tonight goes; a scout near a room.
Mockups: d1_home_demo, d1_home_live.
**Stands out.** Unchanged from the earlier home pass: the lead room's reading. The pieces
below go quiet so they stop competing with it.
**Pieces.** More tonight (missed peaks, weekend card, activity ticker, feature strip),
Venue battle, City heat map, City energy bar, quick rate strip, the nearby pulse card
(NoDulling), scout heat chip.
**States.**

| State | What shows |
|---|---|
| Demo | One story from demoData: battle Escape 94 vs Quilox 87, heat map led by Lagos Island 96 (Detty December), missed peaks Escape and Quilox. No "DEMO" tags on each card. |
| Live, city read | City numbers from the reading |
| Live, no city reading | Weekend card hides its energy line instead of showing a default 50 |
| Not near a room | Nearby pulse card hidden (unchanged logic) |

**Changes.** Emoji to Ionicons outline or words; gradients to flat surfaces; local energy
colour maps replaced by the shared ladder; uppercase labels to sentence case; unbacked
"Most used" / "Trending" badges dropped; the one pink is the nearby "Pulse" button.

## 4. Tonight (app/(public)/trending.tsx, src/components/VibeMarket.tsx)

**Who it's for.** Someone choosing between rooms right now. Mockup: d1_tonight.
**Stands out.** The ranked list, "The Viibe Exchange": each score in its energy colour.
No pink on the list; the only pink action stays out of this screen (Rate on Pulse Drop
is gold because it is paid placement).
**States.**

| State | What shows |
|---|---|
| Demo | Ranked demo rooms; scores drift gently; change in points with a caret; city line "Lagos 87 · up 12.4% tonight" |
| Live, rooms read | Scout scores exactly as read; no drift, no change figure (nothing measures it yet) |
| Live, nothing read | "Nothing ranked yet" (unchanged) |
| Offline | "Couldn't reach VIIBE" (unchanged) |

**Changes.** Ticker loses gradient fades and uppercase names; header becomes the
mockup's title plus the city line; rows get rank, a scene tile (no venue photo in the
trending payload), name, "Area · Scene", energy-coloured score; featured reads
"Spotlight" in gold instead of "★ TOP"; the #1 score no longer blinks; footer drops the
"DATA LIVE" claim. Full-screen board in the same style with 44px close.
**Copy.** Sentence case, "Rankings reset at 6am."

## 5b. Intel (app/(public)/intel.tsx, src/components/VibeIntelCarousel.tsx)

**Who it's for.** Someone who wants the shape of the city before picking a room, and
scouts checking where they stand. Mockup: the "Viibe intel" card in d1_tonight; the rest
follows the system.
**Stands out.** The city zone grid: each area's number in its energy colour. No pink on
this screen (nothing here is the main action).
**States.**

| State | What shows |
|---|---|
| Demo | Zones from the Lagos demo venues; intel card from DEMO_TRENDING (now fixed numbers, not random); dark horses; the demo scouts (VibeDemo, AdaObi, TundeWave) |
| Live, readings | Zones, card and leaderboard from scout data only |
| Live, nothing read | "No area readings yet tonight", the card hidden, "No scouts out yet tonight" |
| Loading | "Loading areas" / "Loading scouts" |

**Changes.** Header in the Tonight pattern (kicker, 44px title, one line). Section labels
in sentence case titles. Zone cards flat (no gradient, no "🔥 HOTTEST", "▲ RISING"): gold
"Hottest" word, energy number, a thin bar, "6 venues · rising". Dark horses and scouts
become grouped list surfaces; tier emoji become outline icons with the tier named;
"🧬 72%" becomes "72% your taste"; scores take energy colours instead of purple. The
carousel drops emoji (stripped from the vibeMaster lines at render) for one outline
icon per card.
