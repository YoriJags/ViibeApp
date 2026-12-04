# Build note: Direction 2, Live Pulse

Paths are under `C:\Users\OAJAGUN\Downloads\ViibeApp\frontend`. Nothing here has been built.

## Tokens that change

- `src/theme/tokens.ts`: background `#07060B`; surfaces become glass (`rgba(255,255,255,.045)` and `.08` with a 8% hairline). Add an `ambient` token that tints the top-of-screen glow from the city's energy state (violet when quiet, orange when Lit). Brand pink `#FF3366` replaces white-hot as the accent. Keep the `energy` ladder unchanged, and add a `glow` value per state (the fill colour, used only at Peak and Lit).
- Type: 56 / 28 / 20 (Space Grotesk, tabular numbers) and 15 / 13 / 11 (Inter).
- Radii: 12, 24, 999. Spacing: 4pt, 16pt side gutter.
- Same `scene` token map as Direction 1, plus a gauge style per scene (ring, dial, bar meter, timeline).
- Motion tokens: ring fill 700ms, number tick, ambient breathing tied to energy. All off under Reduce Motion.

## Component map

| Today | Becomes |
|---|---|
| `TonightHero.tsx`, `CityEnergyBar.tsx`, `NightArcStrip.tsx`, crew count | `PulseRings` (new): city, Tonight's Arc, crew, with a legend and sparkline |
| `CityWelcomeCard.tsx` | Empty-ring state with a breathing glow and the First Scout card |
| `ActivityTicker.tsx` | Glass marquee under the rings |
| `TopThreeStrip.tsx`, `VenueCard.tsx` | `PulseRow` (new): energy bar, name, live sparkline, glowing score |
| `VenueBattle.tsx` | Glowing tug of war |
| `StreakBadge.tsx`, `CloutReward.tsx` | Two glass tiles: streak and clout tonight |
| `HeatMapCard.tsx` / `VibeMap.tsx` | Dark map with blurred energy blobs |
| `VenueCategoryFilter.tsx`, `FeatureStoryStrip.tsx` | Scene chips and a 3x2 scene grid that open hubs |
| Feed modules (`LivePushFeed`, `LastCallStrip`, `MissedPeaksBanner`, `InsiderFeed`, `ScoutOfTheNight`, `WeekendCard`) | One collapsible "More tonight" glass list |
| `app/venue/[id].tsx` | Blurred photo backdrop, score gauge, per-scene module list, floating footer |
| `VibeReactor.tsx` | Filling ring |
| `VibeTimeline.tsx`, `VibeForecast.tsx` | Sparkline with dotted forecast |
| `VibeMarket.tsx` | Exchange index card (90, down 3.4%) and Movers list |
| `ScoutHeatCard.tsx`, `AchievementBadge.tsx` | Profile rings (clout, streak, accuracy) and faceted gem badges |
| `AfterHours.tsx` | "On Fire" gradient card |
| `AnimatedTabBar.tsx` | Floating glass tab bar |
| `ModeChoice.tsx` | Same copy and logic, energy-ring logo |

Uses packages already installed: `react-native-svg` 15.12, `react-native-reanimated` 4.1, `expo-blur` 15, `expo-linear-gradient` 15.

## Risks specific to this direction

- `expo-blur` on Android is expensive. On the Redmi 14C, glass over scrolling content may drop frames; the fallback is a flat translucent fill, which loses some of the look.
- The hero is data. On a quiet live night the rings are mostly empty; the mock handles it, but the screen has less to show than Direction 1.
- Many animated SVGs on one screen (rings, sparklines) need care to stay smooth.

## New data the mocks assume

Same list as Direction 1 (set names, dress code, tables, lineup, doors, organiser, gate scans, sample events, coins). Sparklines need a short per-venue score history; `VibeTimeline` has the shape of it.

## Effort (one developer, honest range)

| Screen | Days | Notes |
|---|---|---|
| Tokens, glass, rings, sparkline, pulse row primitives | 4 to 5 | Rings and glow are new |
| Home, demo | 5 to 6 | |
| Home, live quiet night | 1 to 2 | |
| Venue page shell + Club, Lounge, Rave layouts | 6 to 8 | Gauges differ per scene |
| Event page (concert) | 3 to 4 | |
| Scene hub | 2 to 3 | |
| Tonight | 3 | Exchange chart |
| Profile | 3 to 4 | Rings, gem badges |
| Launch | 1 | |
| Android performance pass | 2 to 3 | Blur and SVG on low-end devices |
| Total | about 30 to 39 days | |
