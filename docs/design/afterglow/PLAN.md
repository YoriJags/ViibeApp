# Afterglow and Wrapped: design plan (PLAN.md H8)

Status: for founder sign-off. No app code until this is signed off.
System: Direction 1, Editorial Night (docs/design/v2), unchanged. This plan adds one
signature element and the screens; it adds no new colours or typefaces.

## 1. What these screens are for

Afterglow and Wrapped turn a night into a record people trust and want to share.

| Who | What they need | What they feel |
|---|---|---|
| Was inside | Give a verdict in under 15 seconds, then see how the room felt | Heard, and part of it |
| Wasn't inside, cared | See how the night really went, and when the next one is | Left out, and ready for next time |
| Organiser | The night from doors to close, in numbers they can quote | Proof, and what to fix |
| The city | What was loved, what went off | Pulled towards the next weekend |

The rule underneath every screen is truth first. A figure appears only when the record
supports it; a thin record says so plainly. The left-out feeling comes from real numbers,
never from inflated ones.

## 2. The signature: the glow line

Every afterglow screen is built around one picture: **the night as a ridge, and the
memory as a line of light across it.**

- The ridge is the live energy real scouts reported, doors to close, filled with the
  energy ladder as a vertical gradient: Chill violet at the bottom, Lit orange, Peak
  gold at the top. A night that peaked looks gold at its summit; a flat night stays violet.
- The glow line is the verdict score, drawn as a single horizontal line of light at
  its height on the same scale. Above the ridge's average: better in memory. Level with
  it: held up. Below: didn't hold up. You see the answer before you read it.
- The peak gets one marker: a gold dot and its time ("1:40 AM").

It appears on the verdict reveal, the event page, What you missed, the organiser report
and the Wrapped cards, so the shape of a night becomes recognisable, the way an Apple
Fitness ring or a Spotify Wrapped card is. Nothing else on these screens competes with it:
no gradients on cards, no glows on buttons, no extra accent colours.

When there are no live readings, the glow line is drawn alone over an empty track with
"No live readings that night". There's no fake ridge.

## 3. Screens and states

### A. Giving a verdict (attendee, from the 10am push)

Push: **How was Night Shift?** / You were there. Give your verdict and see how everyone
else felt.

A1 **How was it?** One question, full screen. The event's photo at the top, cropped short,
with "You were inside from 11:42 PM" as proof of why they're being asked. Five answers as
large stacked type rows, not chips: Unforgettable, Great, Good, Meh, Bad. Tapping one
moves straight to A2. No submit button on this step.

A2 **The rest.** Three quick parts, all optional except the first:
- Would you go again? Two large buttons, Yes / No.
- Thumbs up or down on Sound, Crowd, Worth the money, Getting in.
- A line for the organiser (280 characters, "Only the organiser sees this. Your name isn't shown.").
Primary button: **Give verdict**. That exact phrase becomes the confirmation.

A3 **Verdict given.** The reveal. Top: "You said Great." Below, the glow line over the
night's ridge with the room's result when 5+ have given one ("The room says 84. Better in
memory."), or "4 verdicts so far. The room's score shows at 5." with their own line drawn
alone. Then two actions: **Share your night** (opens the Wrapped night card, E1) and Done.

States: window closed ("Verdicts for Night Shift closed on Tue 8 Dec"), already given
(shows A3 straight away), not eligible (never shown a prompt; a deep link explains "Only
people who were inside can give a verdict").

### B. The event after the night (public, on the event page)

The event page swaps its live module for **How it went** once the event ends.

B1 Enough verdicts: the glow line, then three figures in one row: score, would go again,
verdict count. Below, the four aspects as split bars (up share) with their vote counts.
The afterglow label sits beside the score as a word in the energy style.

B2 Too few: "3 people who were inside have given a verdict. The score shows at 5." The
live ridge still shows if scouts reported. No score, no percentage, no label.

Lines people wrote never appear publicly; they go to the organiser.

### C. What you missed (non-attendee, from the 11am push)

Push: **Night Shift went off last night** / 6 people who were inside gave it 92. 100% would
go again.

C1 **You missed Night Shift.** This screen is the reason the feature exists. Full-bleed
photo, then the ridge with the peak marked ("Gold at 1:40 AM"), then the verdict in one
sentence of real numbers. The one thing to do is the next date: a card with the date,
venue and **Get an alert** (pink, the only pink on the screen). If there's no next date,
**Follow the organiser** instead. The feeling comes from the ridge and the real numbers.
The copy stays plain: it never says "you'll regret this".

### D. Trending (the city, inside Tonight and Intel)

D1 Two shelves in the existing shelf pattern:
- **Most loved last week**: photo cards with score and verdict count.
- **Better in memory**: same cards with a mini glow line, sorted by how far memory beat
  the live reading.
Empty: the shelves don't render. No placeholder shelf.

### E. Wrapped

E1 **Your night** (shareable 9:16 card, from A3 or Profile): the night's ridge across the
card with your stay drawn as a bright band (arrived, left), the places, the biggest moment
you were inside for, the latest you arrived. Exports as an image for Instagram stories.
E2 **Your year** opener and cards (Profile, from December): nights out, top spots, scenes,
your biggest night, best streak. One figure per card; the ridge of your biggest night
closes the set.
City Wrapped uses the same card frame, with a city figure per card.

### F. Organiser report (organiser link, phone first)

F1 One scrolling page: the ridge with arrivals as bars beneath it (when people came in),
the gate as a strip of clear/slow/blocked across the night, the peak, the verdict block
from B1, and the lines attendees wrote, newest first, without names. Header carries
"Verified inside: 412" (only verified visits count, and the page says so once).

## 4. Rules for this set

1. One pink element per screen, and only for the next action.
2. Gold is only ever Peak, on the ridge or a figure that reached 85+.
3. A score is never shown without its count ("92 from 6 verdicts").
4. Every time is Lagos time, written "1:40 AM".
5. No em dashes, no emoji as icons, no exclamation marks.
6. Copy is sentence case. Caps are kept for energy words only, as the system already does.
7. Motion: the ridge draws left to right once (700ms) when the screen opens, then the
   glow line fades in. Respect reduced motion: draw instantly.
8. Demo mode walks the same screens with demo data and the DEMO tag.

## 5. Build notes (after sign-off)

- Endpoints exist: /events/{id}/verdict(/me), /events/{id}/afterglow, /afterglow/trending,
  /me/missed, /me/wrapped, /organiser/events/{id}/wrapped, /wrapped/city.
- The ridge needs the energy timeline on the public afterglow response (organiser
  wrapped has it today); add it with the same 15-minute buckets.
- One component, GlowLine (react-native-svg), used by every screen.
- E1 and E2 export with react-native-view-shot.
