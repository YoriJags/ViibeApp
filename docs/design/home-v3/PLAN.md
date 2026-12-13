# Home v3, the map toggle, and the organiser create flow

Asked for on 13 December 2026: "check out the Jetron ticket app, I like the layout... let us get it."
We take Jetron's **structure**, not its look: VIIBE keeps Editorial Night (warm black, Space
Grotesk and Inter, ink actions, energy ladder colours, no pink on actions).

## What we borrow from the reference

1. Home three layers deep: city switcher, greeting, one search; category photo tiles in a
   swipeable row; a short "for you" list of compact rows; then the full grid.
2. A floating pill that flips the list into a full map and back.
3. Create starts with picture tiles for the kind of event, then a short stepped form.
4. A "+" in the tab bar for organisers.

## What only VIIBE does (the signature element)

**Every photo carries its live reading.** A tile, a row or a map pin always shows the room's
score in its energy colour, so the layout people know from ticket apps answers our question:
how alive is it right now. Category tiles say how many rooms are at Peak. Map pins are
photo circles ringed in the room's energy colour, sized by how many people are inside.

## Screens and every state

| Id | Screen | State |
|---|---|---|
| H1 | Home | Live night, readings flowing |
| H2 | Home | Grid view (all rooms, two columns) |
| H3 | Map | Full map with ringed photo pins, Grid pill |
| H4 | Home | Early evening: few readings, the usual-night curve speaks |
| H5 | Home | Loading (skeleton) |
| O1 | Organiser: what is on? | Kind of event as picture tiles |
| O2 | Organiser: details | Step 1 of 2 |
| O3 | Organiser: review | Step 2 of 2, before it goes to review |

## Copy rules

Sentence case, no em dashes, plain verbs. The greeting uses the call name. A reading is a
reading, the score is "the room reads 94". Demo venues only (Quilox, Escape, Shiro, Red Door,
Cova, House 70, Night Shift Rave).

## Build notes (after approval)

- Home: `app/(public)/index.tsx` sections reorder to header, category row, "Rooms for you",
  grid; existing data (venues, scores, energy states) feeds every tile.
- Toggle: one floating pill component, `ViewTogglePill`, shared by Home and Trending.
- Organiser: `app/submit/event.tsx` step 1 becomes picture tiles; a "+" tab shows only for
  people who have submitted before (organisers), everyone else keeps five tabs.

## Direction B (13 Dec, current)

Founder: "be careful so it is not obvious we look like Jetron; be creative, make it a standard, beat the app."
Direction A copied the reference's skeleton (greeting and search, category tiles, map pill, picture tiles).
B is built on what a ticket app cannot show: **time**.

- Home opens on the city's state in words and the city's curve, solid to now, dashed forecast after.
- A time dial (Now, 1 AM, 2 AM, 3 AM) re-sorts the city for that hour.
- Rooms sit in lanes by decision: at their peak (go now), filling up (go within the hour), walk in.
- Every room carries its own curve, not just a score.
- The map is heat, glow sized by how many inside, with "Replay tonight" and "Where it moves next".
- Organisers name the night first, then see how it is likely to read before they publish; the report follows the night.
