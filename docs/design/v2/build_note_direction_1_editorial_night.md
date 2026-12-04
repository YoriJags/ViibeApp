# Build note: Direction 1, Editorial Night

Paths are under `C:\Users\OAJAGUN\Downloads\ViibeApp\frontend`. Nothing here has been built.

## Tokens that change

- `src/theme/tokens.ts`: replace the cold indigo surfaces (`bg #130A2B`, `surface #1B1038`, `raised #241747`) with warm black `#0A090D`, `#141218`, `#1D1A23`. Replace the white-hot accent with brand pink `#FF3366` for primary action, active tab and Certified. Keep the `energy` ladder exactly as it is (ink and fill). Remove the Unbounded/Archivo font notes; fonts stay as wired in `src/theme/appFont.tsx`.
- Type: six sizes, 44 / 28 / 20 (Space Grotesk 700) and 15 / 13 / 11 (Inter). Today `appFont.tsx` switches family at 20px, which already matches.
- Radii: 8, 16, 999. Spacing: 4pt, 20pt side gutter, 32pt between shelves.
- Add a `scene` token map (accent, photo grade, texture, hero shape) keyed by `venue_type`: club, lounge, rave, festival, concert, block_party. `src/theme/floors.ts` is untouched.

## Component map

| Today | Becomes |
|---|---|
| `DemoModeBanner.tsx` (full-width yellow bar) | Small gold DEMO tag in the header |
| `TonightHero.tsx`, `CityWelcomeCard.tsx`, `CityEnergyBar.tsx` | One photo hero: "Lagos is Lit." + reading + sparkline. Quiet-night variant replaces `CityWelcomeCard` |
| `VenueCategoryFilter.tsx` | Scene chips (add Raves, Festivals) that open scene hubs |
| `NightArcStrip.tsx` + `StreakBadge.tsx` | One compact row: 5-segment Arc bar + streak pill |
| `TopThreeStrip.tsx` + `VenueCard.tsx` list | "Alive right now" shelf of portrait image cards |
| `VenueSpotlight.tsx` / vibe match | "Made for your night" feature card |
| `FeatureStoryStrip.tsx` | "Browse by scene" tiles |
| `VenueBattle.tsx`, `HeatMapCard.tsx` | Restyled shelves, same data |
| Pulse / sponsored cards | "Pulse" image card with a Sponsored label |
| `CrewCard.tsx` | "Your crew" row with Roll Deep |
| `LivePushFeed`, `ActivityTicker`, `LastCallStrip`, `MissedPeaksBanner`, `InsiderFeed`, `ScoutOfTheNight`, `WeekendCard`, dark horses | One collapsible "More tonight" group, one row each |
| `app/venue/[id].tsx` single template | Shared shell + per-scene module list (see below) |
| `CertifiedBadge.tsx` | Pink-check pill; organiser row on events |
| `WhenToLeaveCard.tsx` | Tile on clubs and lounges, lead card on concerts and festivals |
| `VibeIntelCarousel.tsx`, `VibeMarket.tsx`, `EnergyLevelGuide.tsx` | Intel image card, "The Viibe Exchange" chart list, a one-line legend |
| `AchievementBadge.tsx` | Metal medals with Ionicons glyphs (no emoji) |
| `ScoutHeatCard.tsx`, `VibeTapCard.tsx`, `VibePassport.tsx`, `AfterHours.tsx`, `VibeCoinBalance.tsx` | Clout card, stats row, streak strip, "Your nights" shelf |
| `ModeChoice.tsx` | Same copy and logic, photo background, larger type |

Per-scene venue modules read `venue_type` and reuse `VENUE_DIMENSION` in `src/components/RateVibeModal.tsx` for the second rating (the set, service, crowd response, the crowd). Everything below the scene modules (Reactor, `VibeTimeline`, Moments, `TopScoutsCard`) is shared.

## New data the mocks assume

Illustrative in the mocks, not in `src/data/demoData.ts` today: DJ or set name, dress code, table count and price, queue minutes, lineup and set times, doors and curfew, organiser name, gate scans per minute, the Night Shift rave, the National Theatre concert (Kemi Adé, Eko Sound Co. are placeholder names), 1,240 coins. Sound level for lounges can come from the existing `useAudioSensor`. "Usually first to fill" needs `VibeForecast` history; if there is none it should fall back to area and type.

## Effort (one developer, honest range)

| Screen | Days | Notes |
|---|---|---|
| Tokens and primitives (shelf, image card, chips, pills) | 2 to 3 | |
| Home, demo | 4 to 5 | `app/(public)/index.tsx` is 1,486 lines; mostly regrouping |
| Home, live quiet night | 1 to 2 | |
| Venue page shell + Club, Lounge, Rave layouts | 5 to 7 | `app/venue/[id].tsx` is 2,313 lines |
| Event page (concert) + Official / Community labels | 3 to 4 | New screen; depends on event fields |
| Scene hub | 2 to 3 | New route |
| Tonight | 2 to 3 | `trending.tsx` 1,478 lines |
| Profile | 3 | `profile.tsx` 1,606 lines |
| Launch | 0.5 | |
| Total | about 23 to 30 days | Plus real venue photography, which this direction depends on |
