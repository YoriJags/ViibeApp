# The venue footer: Check in and Rate

Design plan for the two actions at the bottom of every venue and event page. Asked for on
4 December 2026: "Rate the Viibe and Check in are generic; make them glossy".

## Where it sits (screen map)

Public floor, venue or event page, the sticky footer. Its job does not change: say you are
here, and tell VIIBE what the room is like. Ways out: check in toggles in place; rating
opens the Rate sheet; Directions shows when check-in is not offered.

## Who it is for and what they feel

Someone standing in the room, phone in one hand, drink in the other. They should feel that
tapping it *does* something to the city's map: their reading is the product. Today both
buttons are flat pills with stock icons and the copy reads like any app.

## The idea

**A rating on VIIBE is a reading.** Scouts "read" rooms; the score is "the reading". So the
primary action says **Read the room**, and its icon is a small live meter (three bars at the
room's current level) instead of a stock lightning bolt. Check in becomes **I'm here**, and
once in, it says **Checked in**. (The page's presence banner says "Inside now", so the two never share words.)

**Gloss lives on the one action.** The pink button becomes a lit, glossy surface: a top
specular band, a soft inner edge, a short coloured shadow. Everything else stays matte glass.
This bends the system rule "no decorative gradients" on purpose, for one element, because the
founder asked for gloss and the primary action is where it earns its keep.

## Three directions to choose from

| | Name | What it is |
|---|---|---|
| A | Lit glass | Two pills as today, rebuilt: frosted glass "I'm here", glossy pink "Read the room" with the room's reading under the label |
| B | Capsule | One full-width glass capsule, split: "I'm here" on the left, a glossy pink segment on the right. Reads as one device control |
| C | Pulse orb | A glossy pink orb lifted above the footer, ringed by the room's live reading in its energy colour. "I'm here" and "Go" sit either side as glass chips |

## Every state (all three directions)

| State | Check in side | Read side | Data behind it |
|---|---|---|---|
| Ready | I'm here | Read the room, Escape reads 94 | current_vibe_score |
| Checking in | Checking you in (spinner) | unchanged | checkinLoading |
| In | Checked in | unchanged | checkedInHere, checkinMinutes |
| Signed out | I'm here | Sign in to read (glass, not pink) | user |
| Too far | I'm here | 1.2 km away, get closer (glass) | calculateDistance, venueRadius |
| Cooldown | | Next reading in 18 min (glass, with a draining ring) | cooldown_remaining_seconds |
| No check-in offered | Directions | as above | showCheckin |

Pink and gloss appear **only** when the reading can actually be given. A blocked action is
matte glass with the reason as its label, so the button never promises what it cannot do.

## Motion and haptics

- Press: the glossy surface sinks 1px and the specular band dims (100 ms). Haptic `tap`.
- Check in: the radar ring pulses once outward; on server confirm, haptic `success`.
- Blocked tap: a 6px shake, haptic `warn`.
- The meter bars idle at the room's level and do not loop; reduce motion keeps them still.

## Build notes

- Gloss in React Native: `expo-linear-gradient` for the body, an absolutely positioned
  top-half gradient (white 28% to 0) for the specular band, `shadowColor: pink`.
- The meter icon is a tiny `react-native-svg` component, `LevelBars({ level })`.
- Labels from the table above; one component `VenueActions` replaces the inline footer.

## Decision (4 December 2026)

The founder chose **C, the pulse orb**, and asked for **no pink**. The orb now wears the
room's own energy colour from the ladder (gold at Peak, orange at Lit, down to the quiet
grey-violet), with a dark meter on gold and orange for contrast. The ring fills to the
reading. Blocked states stay matte glass. The moving preview is motion.html: the same room
at Peak 94, Lit 72 and Chill 31, playing open, check in, read, cooldown, blocked tap.
The venue page's other answers (the set, crowd, door) move with the level in the mock so a
screen never tells two stories.
