import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Platform,
  Modal,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';
import { useVibeStore } from '../../src/store/vibeStore';
import { MockMap } from '../../src/components/MockMap';
import VibeMap from '../../src/components/VibeMap';
import { useCityGrid } from '../../src/hooks/useCityGrid';
import { VenueCard } from '../../src/components/VenueCard';
import CloutReward from '../../src/components/CloutReward';
import { SkeletonLoader } from '../../src/components/SkeletonLoader';
import { neonGlow } from '../../src/theme';
import DemoModeBanner from '../../src/components/DemoModeBanner';
import RatePromptFAB from '../../src/components/RatePromptFAB';
import { VenueCategory } from '../../src/components/VenueCategoryFilter';
import ElectricTransition from '../../src/components/ElectricTransition';
import ActivityTicker from '../../src/components/ActivityTicker';
import { DEMO_ACTIVITY_FEED, DEMO_TONIGHT, DEMO_VIBE_MATCH, DEMO_VENUES, DEMO_CITY_PULSE, DEMO_CREW } from '../../src/data/demoData';
import VibePlusModal from '../../src/components/VibePlusModal';
import ErrorBoundary from '../../src/components/ErrorBoundary';
import { useAutoPresenceSync } from '../../src/hooks/useAutoPresenceSync';
import TheWave from '../../src/components/TheWave';
import { VibeMarketVenue } from '../../src/components/VibeMarket';
import NoDulling from '../../src/components/NoDulling';
import CityEnergyBar from '../../src/components/CityEnergyBar';
import { getNightPhase } from '../../src/store/vibeStore';
import { calculateDistance } from '../../src/utils/geo';
import LivePushFeed from '../../src/components/LivePushFeed';
import haptic from '../../src/utils/haptics';
import WeekendCard from '../../src/components/WeekendCard';
import InsiderFeed from '../../src/components/InsiderFeed';
import ScoutHeatChip from '../../src/components/ScoutHeatChip';
import VenueSpotlight from '../../src/components/VenueSpotlight';
import VibeShiftToast from '../../src/components/VibeShiftToast';
import LastCallStrip from '../../src/components/LastCallStrip';
import MissedPeaksBanner from '../../src/components/MissedPeaksBanner';
import SurgeAlertBanner from '../../src/components/SurgeAlertBanner';
import AfterHours from '../../src/components/AfterHours';
import SwipeRate from '../../src/components/SwipeRate';
import ScoutOfTheNight from '../../src/components/ScoutOfTheNight';
import VenueBattle from '../../src/components/VenueBattle';
import HeatMapCard from '../../src/components/HeatMapCard';
import SceneMoodSelector, { SceneMood } from '../../src/components/SceneMoodSelector';
import VariableRewardOverlay, { VariableRewardRef } from '../../src/components/VariableRewardOverlay';
import VenueDiscoverFlow from '../../src/components/VenueDiscoverFlow';
import FeatureStoryStrip from '../../src/components/FeatureStoryStrip';
import StreakFireModal from '../../src/components/StreakFireModal';
import analytics, { EVENT } from '../../src/services/analytics';
import { ENERGY_COLORS, asEnergyState } from '../../src/theme/energy';
import {
  HomeHero, SceneChips, ArcRow, SectionHeader, VenueShelf, MatchCard, SceneTiles, CrewRow, MoreTonight,
  SCENES, CityReading,
} from '../../src/components/home/HomeSections';
import { TonightCurve, RoomLanes, DialStep } from '../../src/components/home/TonightCurve';
import { RhythmNudge, MorningAfter } from '../../src/components/rhythm/Rhythm';

// ─────────────────────────────────────────────────────────────────────────────
// [CityWelcomeCard, WeekendCard, InsiderFeed extracted to src/components/]
// ─────────────────────────────────────────────────────────────────────────────

// Module-level flag so discover flow only shows once per app session (survives navigation)
let _discoverShownThisSession = false;

// Persona → preferred venue types for feed boosting
const PERSONA_BOOST: Record<string, string[]> = {
  turn_up: ['club', 'bar', 'concert'],
  grown_sexy: ['lounge', 'restaurant'],
  culture: ['concert', 'event', 'block_party'],
  chill_set: ['restaurant', 'lounge', 'cafe'],
};

const CITIES = [
  { code: 'lagos', name: 'Lagos', emoji: '\u{1F3D9}\u{FE0F}', tagline: 'Island & Mainland Scene' },
  { code: 'abuja', name: 'Abuja', emoji: '\u{1F306}', tagline: 'Capital City Scene' },
  { code: 'port_harcourt', name: 'Port Harcourt', emoji: '\u{1F334}', tagline: 'Garden City Scene' },
  { code: 'ibadan', name: 'Ibadan', emoji: '\u{1F3DB}\u{FE0F}', tagline: 'Ancient City Scene' },
];

export default function MapScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ highlightVenue?: string; centerLat?: string; centerLng?: string; showRatedGlow?: string; autoOpen?: string }>();
  const { venues, fetchVenues, loading, error, connectSocket, selectedCity, setSelectedCity, lastRatedVenueId, setLastRatedVenueId, isDemoMode, activeCheckin, crew, vibePersona, vibeDNA, cityEnergy, fetchCityEnergy, dropQuickPulse, pickVenue, demoPulsedVenues, isFeatureEnabled, isVibePlus, user, userMode, setUserMode, tabBarHidden, setTabBarHidden, sceneMood, sceneMoodSetAt, setSceneMood, isInsideVenue, activeVenueId, activeVenueName } = useVibeStore();
  // The city grid for the map's hex layer. Real mode only: in demo the map
  // folds the sample venues itself.
  const cityGrid = useCityGrid(selectedCity, !isDemoMode);
  const getAuthHeaders = useVibeStore(s => s.getAuthHeaders);
  // Auto presence: keep the phone watching the venues nearest to the scout.
  // Does nothing unless they opted in on their profile.
  useAutoPresenceSync(isDemoMode ? [] : venues);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showList, setShowList] = useState(true); // List-first: content before map
  const [showCityPicker, setShowCityPicker] = useState(false);
  const [showCloutReward, setShowCloutReward] = useState(false);
  const [highlightedVenueId, setHighlightedVenueId] = useState<string | null>(null);
  const [ratedGlowVenueId, setRatedGlowVenueId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<VenueCategory>('all');
  const [showTransition, setShowTransition] = useState(false);
  const [showPlanner, setShowPlanner] = useState(false);
  const [showVibePlus, setShowVibePlus] = useState(false);
  const [spotlightVenue, setSpotlightVenue] = useState<any>(null);
  const [weekendDismissed, setWeekendDismissed] = useState(false);
  const [showSceneMood, setShowSceneMood] = useState(false);
  const [vibeShift, setVibeShift] = useState<{ venueName: string; newTier: string; prevTier: string; venueId: string } | null>(null);
  const [showLastCall, setShowLastCall] = useState(false);
  const [showAfterHours, setShowAfterHours] = useState(false);
  const [showSwipeRate, setShowSwipeRate] = useState(false);
  const [showScoutOfNight, setShowScoutOfNight] = useState(false);
  const [showDiscoverFlow, setShowDiscoverFlow] = useState(false);
  const discoverShownRef = useRef(_discoverShownThisSession);
  const [showStreakModal, setShowStreakModal] = useState(false);
  const [streakData, setStreakData] = useState({ streak: 3, cloutBonus: 50 });

  // Pop-ups that open by themselves belong to the demo tour, not to live.
  // Live opens onto the real app with nothing on top. In the demo they wait
  // for the tour to finish, then come one at a time, never stacked.
  type AutoPopup = 'streak' | 'mood' | 'discover' | 'lastCall' | 'afterHours' | 'scoutOfNight';
  const hasSeenDemoTutorial = useVibeStore(s => s.hasSeenDemoTutorial);
  const [popupQueue, setPopupQueue] = useState<AutoPopup[]>([]);
  const enqueuePopup = useCallback((p: AutoPopup) => {
    setPopupQueue(q => (q.includes(p) ? q : [...q, p]));
  }, []);
  const anyPopupOpen = showSceneMood || showLastCall || showAfterHours || showScoutOfNight || showDiscoverFlow || showStreakModal;
  useEffect(() => {
    if (!isDemoMode) { if (popupQueue.length) setPopupQueue([]); return; }
    if (!hasSeenDemoTutorial || anyPopupOpen || popupQueue.length === 0) return;
    const timer = setTimeout(() => {
      const [next, ...rest] = popupQueue;
      setPopupQueue(rest);
      if (next === 'streak') setShowStreakModal(true);
      else if (next === 'mood') setShowSceneMood(true);
      else if (next === 'discover') setShowDiscoverFlow(true);
      else if (next === 'lastCall') setShowLastCall(true);
      else if (next === 'afterHours') setShowAfterHours(true);
      else if (next === 'scoutOfNight') setShowScoutOfNight(true);
    }, 900);
    return () => clearTimeout(timer);
  }, [isDemoMode, hasSeenDemoTutorial, anyPopupOpen, popupQueue]);
  const [hasRatedThisSession, setHasRatedThisSession] = useState(false);
  const prevVenueTiers = useRef<Record<string, string>>({});
  const rewardRef = useRef<VariableRewardRef>(null);

  // Friday 6PM onwards or all of Saturday
  const isWeekendActive = useMemo(() => {
    const d = new Date();
    const day = d.getDay();
    const hour = d.getHours();
    return (day === 5 && hour >= 18) || day === 6;
  }, []);

  // Animations
  const headerGlowAnim = useRef(new Animated.Value(0.6)).current;
  // Card entrance animations (up to 12 cards staggered)
  const cardAnims = useRef(Array.from({ length: 12 }, () => ({
    opacity: new Animated.Value(0),
    translateY: new Animated.Value(28),
  }))).current;
  const legendPeakGlow = useRef(new Animated.Value(1)).current;
  const chevronRotate = useRef(new Animated.Value(0)).current;

  // Animate header glow — slow, refined pulse
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(headerGlowAnim, { toValue: 1, duration: 3000, useNativeDriver: false }),
        Animated.timing(headerGlowAnim, { toValue: 0.5, duration: 3000, useNativeDriver: false }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(legendPeakGlow, { toValue: 1.4, duration: 800, useNativeDriver: true }),
        Animated.timing(legendPeakGlow, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // Auto-switch to list view in demo mode so Tonight journey is visible
  useEffect(() => {
    if (isDemoMode) setShowList(true);
  }, [isDemoMode]);

  // Demo: show streak modal after 4s in demo mode (to showcase the feature)
  useEffect(() => {
    if (!isDemoMode) return;
    const timer = setTimeout(() => {
      setStreakData({ streak: 7, cloutBonus: 150 });
      enqueuePopup('streak');
    }, 4000);
    return () => clearTimeout(timer);
  }, [isDemoMode]);

  // Scene Mood: prompt once per session during evening hours (6pm–4am) if not set today
  useEffect(() => {
    if (!user) return;
    const hour = new Date().getHours();
    const isEvening = hour >= 18 || hour < 4;
    if (!isEvening) return;
    const today = new Date().toDateString();
    const setToday = sceneMoodSetAt ? new Date(sceneMoodSetAt).toDateString() : null;
    if (setToday === today) return; // Already set this session
    // Small delay — let the app load first
    const timer = setTimeout(() => enqueuePopup('mood'), 2500);
    return () => clearTimeout(timer);
  }, [user]);

  // Handle venue highlight from Trending page "Pull Up" button
  useEffect(() => {
    if (params.highlightVenue) {
      setHighlightedVenueId(params.highlightVenue);
      setShowList(false);
      // autoOpen=true: navigate directly to venue detail
      if (params.autoOpen === 'true') {
        router.push(`/venue/${params.highlightVenue}`);
      }
      const timer = setTimeout(() => setHighlightedVenueId(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [params.highlightVenue]);

  // Handle "rated glow" effect after user submits a rating
  useEffect(() => {
    if (params.showRatedGlow === 'true' && lastRatedVenueId) {
      setRatedGlowVenueId(lastRatedVenueId);
      setShowList(false);
      fetchVenues(selectedCity);
      const timer = setTimeout(() => {
        setRatedGlowVenueId(null);
        setLastRatedVenueId(null);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [params.showRatedGlow, lastRatedVenueId]);

  useEffect(() => {
    initializeApp();
    analytics.track(EVENT.SESSION_START, { city: selectedCity });
  }, []);

  // Single source of truth for venue fetching — handles initial load + city changes + demo toggle
  useEffect(() => {
    if (!isDemoMode) {
      fetchVenues(selectedCity);
    }
    fetchCityEnergy(selectedCity);
  }, [selectedCity, isDemoMode]);

  // Venue Discover Flow — show once per session when venues first load
  useEffect(() => {
    if (!discoverShownRef.current && venues.length > 0 && user) {
      discoverShownRef.current = true;
      _discoverShownThisSession = true;
      const timer = setTimeout(() => enqueuePopup('discover'), 600);
      return () => clearTimeout(timer);
    }
  }, [venues.length, user]);

  // Detect vibe tier shifts when venues update
  useEffect(() => {
    if (!venues.length) return;
    venues.forEach(v => {
      const prev = prevVenueTiers.current[v.id];
      if (prev && prev !== v.energy_level) {
        // Tier changed — show toast for upgrades (or notable drops)
        const RANK: Record<string, number> = { quiet: 0, chill: 1, warming: 2, charged: 3, lit: 4, peak: 5 };
        const rankPrev = RANK[prev] ?? 0;
        const rankNew  = RANK[v.energy_level] ?? 0;
        if (Math.abs(rankNew - rankPrev) >= 1) {
          setVibeShift({ venueName: v.name, newTier: v.energy_level, prevTier: prev, venueId: v.id });
        }
      }
      prevVenueTiers.current[v.id] = v.energy_level;
    });
  }, [venues]);

  // Last Call — after 1:30 AM if there are still peak/lit venues
  useEffect(() => {
    const hour = new Date().getHours();
    const isLateNight = hour >= 1 && hour <= 5;
    if (!isLateNight) return;
    const hotVenues = venues.filter(v => v.energy_level === 'peak' || v.energy_level === 'lit');
    if (hotVenues.length > 0) {
      const timer = setTimeout(() => enqueuePopup('lastCall'), 3000);
      return () => clearTimeout(timer);
    }
  }, [venues]);

  // After Hours — 6AM to 10AM, auto-pop your night recap once
  useEffect(() => {
    if (!user) return;
    const hour = new Date().getHours();
    if (hour >= 6 && hour <= 10) {
      const timer = setTimeout(() => enqueuePopup('afterHours'), 5000);
      return () => clearTimeout(timer);
    }
  }, [user]);

  // Scout of the Night — midnight to 3AM, pop after a short delay
  useEffect(() => {
    if (!user) return;
    const hour = new Date().getHours();
    if (hour >= 0 && hour <= 3) {
      const timer = setTimeout(() => enqueuePopup('scoutOfNight'), 8000);
      return () => clearTimeout(timer);
    }
  }, [user]);

  const initializeApp = async () => {
    // In demo mode, use a fixed location (Victoria Island, Lagos) and skip API
    if (isDemoMode) {
      setUserLocation({ lat: 6.4316, lng: 3.4223 });
      return;
    }

    const { status } = await Location.requestForegroundPermissionsAsync();

    if (status === 'granted') {
      try {
        const location = await Location.getCurrentPositionAsync({});
        setUserLocation({ lat: location.coords.latitude, lng: location.coords.longitude });
      } catch {
        // No fix: stay unknown. A made-up point placed people "near" venues
        // they were not at, and the quick pulse then sent it as theirs.
        setUserLocation(null);
      }
    } else {
      setUserLocation(null);
    }
    // Venue fetch handled by the selectedCity useEffect above
  };

  const onRefresh = useCallback(async () => {
    if (isDemoMode) return; // No refresh in demo mode
    setRefreshing(true);
    await fetchVenues();
    setRefreshing(false);
  }, [isDemoMode]);

  // Chevron animation for city picker
  useEffect(() => {
    Animated.timing(chevronRotate, {
      toValue: showCityPicker ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [showCityPicker]);

  const chevronSpin = chevronRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  // Find nearest venue within 200m for rate prompt
  const nearbyVenue = useMemo(() => {
    if (!userLocation || venues.length === 0) return null;
    // In demo mode, always show rate FAB for the first venue
    if (isDemoMode && venues.length > 0) {
      return { id: venues[0].id, name: venues[0].name, distance: 0 };
    }
    let closest: { id: string; name: string; distance: number } | null = null;
    for (const v of venues) {
      if (!v.coordinates?.lat || !v.coordinates?.lng) continue;
      const dist = calculateDistance(
        userLocation.lat, userLocation.lng,
        v.coordinates.lat, v.coordinates.lng
      );
      if (dist <= 200 && (!closest || dist < closest.distance)) {
        closest = { id: v.id, name: v.name, distance: dist };
      }
    }
    return closest;
  }, [userLocation, venues, isDemoMode]);

  // Category counts for filter badges
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of venues) {
      const type = (v as any).venue_type || 'other';
      counts[type] = (counts[type] || 0) + 1;
    }
    return counts;
  }, [venues]);

  // Filter venues by selected category, then sort by persona preference + vibe score
  const filteredVenues = useMemo(() => {
    const base = selectedCategory === 'all'
      ? [...venues]
      : venues.filter((v: any) => v.venue_type === selectedCategory);

    if (!vibePersona || selectedCategory !== 'all') {
      // No persona or specific category selected → sort by vibe score only
      return base.sort((a: any, b: any) => (b.vibe_score ?? 0) - (a.vibe_score ?? 0));
    }

    const preferred = PERSONA_BOOST[vibePersona] ?? [];
    return base.sort((a: any, b: any) => {
      const aMatch = preferred.includes(a.venue_type) ? 1 : 0;
      const bMatch = preferred.includes(b.venue_type) ? 1 : 0;
      if (bMatch !== aMatch) return bMatch - aMatch; // preferred types first
      return (b.vibe_score ?? 0) - (a.vibe_score ?? 0); // then by vibe score
    });
  }, [venues, selectedCategory, vibePersona]);

  // Stagger venue cards on load
  useEffect(() => {
    if (!filteredVenues?.length) return;
    cardAnims.forEach(a => { a.opacity.setValue(0); a.translateY.setValue(28); });
    Animated.stagger(60, cardAnims.slice(0, Math.min(filteredVenues.length, 12)).map(a =>
      Animated.parallel([
        Animated.timing(a.opacity,    { toValue: 1, duration: 350, useNativeDriver: true }),
        Animated.spring(a.translateY, { toValue: 0, tension: 70, friction: 12, useNativeDriver: true }),
      ])
    )).start();
  }, [filteredVenues?.length, selectedCategory]);

  // DNA-powered VibeMatch: blend affinity (40%) + vibe score (60%) → top match
  const vibeMatchVenue = useMemo(() => {
    if (isDemoMode) return DEMO_VIBE_MATCH;
    if (!vibeDNA?.affinities?.length || !venues.length) return null;
    const top = venues
      .map((v: any) => {
        const affinity = vibeDNA.affinities.find((a: any) => a.venue_type === v.venue_type);
        const dnaScore = affinity?.score ?? 50;
        const matchPercent = Math.round(dnaScore * 0.4 + (v.current_vibe_score ?? 50) * 0.6);
        const reason = affinity
          ? `${dnaScore}% affinity for ${v.venue_type}s · Viibe score ${v.current_vibe_score ?? '?'}`
          : `Trending in ${v.area || selectedCity}`;
        return { venueName: v.name, venueId: v.id, venueArea: v.area, matchPercent, vibeScore: v.current_vibe_score ?? 50, energyLevel: v.energy_level ?? 'lit', reason };
      })
      .sort((a, b) => b.matchPercent - a.matchPercent)[0];
    return top ?? null;
  }, [vibeDNA, venues, isDemoMode]);

  // DNA → suggested Scene Mood
  const suggestedSceneMood = useMemo((): import('../../src/components/SceneMoodSelector').SceneMood | undefined => {
    if (!vibeDNA) return undefined;
    const energyLabel = vibeDNA.energy_preference?.label ?? '';
    const domType = vibeDNA.dominant_type ?? '';
    if (energyLabel === 'Peak Seeker' || energyLabel === 'High Energy') return 'high_energy';
    if (domType === 'lounge' || domType === 'restaurant' || energyLabel === 'Low Key') return 'low_key';
    if (domType === 'club' || domType === 'bar') return 'easy_flow';
    return 'mixed_scene';
  }, [vibeDNA]);

  // DNA match score per venue (for chip display on cards)
  const dnaMatchMap = useMemo(() => {
    const map: Record<string, number> = {};
    if (!vibeDNA?.affinities?.length) return map;
    for (const v of venues) {
      const affinity = vibeDNA.affinities.find((a: any) => a.venue_type === (v as any).venue_type);
      if (affinity) map[(v as any).id] = affinity.score;
    }
    return map;
  }, [vibeDNA, venues]);

  // Night phase detection
  const nightPhase = useMemo(() =>
    getNightPhase(activeCheckin, isDemoMode),
    [activeCheckin, isDemoMode]
  );

  // City name for TonightHero
  const cityName = useMemo(() =>
    CITIES.find(c => c.code === selectedCity)?.name || 'Lagos',
    [selectedCity]
  );

  // Venues with score ≥ 60 = "live" for TheWave spotsLive count
  const spotsLive = useMemo(() =>
    venues.filter((v: any) => (v.current_vibe_score ?? 0) >= 60).length,
    [venues]
  );

  // VibeMarket venues — all venues sorted by score, mapped to market format
  const vibeMarketVenues = useMemo((): VibeMarketVenue[] => {
    const base: any[] = isDemoMode ? DEMO_VENUES : venues;
    if (base.length === 0) return [];
    return [...base]
      .sort((a: any, b: any) => {
        const signalDiff = (b.signal_density?.count ?? 0) - (a.signal_density?.count ?? 0);
        if (signalDiff !== 0) return signalDiff;
        return (b.current_vibe_score ?? 0) - (a.current_vibe_score ?? 0);
      })
      .map((v: any) => ({
        id: v.id,
        name: v.name,
        area: v.area,
        current_vibe_score: v.current_vibe_score ?? 0,
        vibe_velocity: v.vibe_velocity ?? 'stable',
        energy_level: v.energy_level,
        signal_count: v.signal_density?.count ?? 0,
      }));
  }, [isDemoMode, venues]);

  // New user = no check-in and no persona set yet
  // These users see CityWelcomeCard instead of TonightHero
  const isNewUser = !activeCheckin && !vibePersona;

  // ── Editorial Night home ──
  const insets = useSafeAreaInsets();
  const heroMode = showList && userMode !== 'insider';
  const homeScrollRef = useRef<ScrollView>(null);
  const listY = useRef(0);
  // A score is shown only when it came from a reading: scouts live, any venue in the demo.
  const hasReading = useCallback((v: any) => (v?.current_vibe_score ?? 0) > 0
    && (isDemoMode || v?.energy_source === 'scouts'), [isDemoMode]);
  const cityReading: CityReading | null = useMemo(() => {
    const p: any = isDemoMode ? DEMO_CITY_PULSE : (cityEnergy?.energy_source === 'scouts' ? cityEnergy : null);
    if (!p || !(p.energy_score > 0)) return null;
    return {
      score: p.energy_score, state: asEnergyState(p.energy_label), trend: p.trend,
      scouts: p.active_scouts, readings: p.readings_tonight, hotVenues: p.hot_venues, sparkline: p.sparkline,
    };
  }, [isDemoMode, cityEnergy]);
  const [timeDial, setTimeDial] = useState<DialStep>(0);
  const aliveVenues = useMemo(() => [...filteredVenues].filter(hasReading)
    .sort((a: any, b: any) => (b.current_vibe_score ?? 0) - (a.current_vibe_score ?? 0)).slice(0, 10),
  [filteredVenues, hasReading]);
  const upcomingEvents = useMemo(() => {
    const now = Date.now();
    return filteredVenues.filter((v: any) => v.kind === 'event' && v.event?.starts_at
      && Date.parse(v.event.starts_at) > now && v.event.phase === 'upcoming')
      .sort((a: any, b: any) => Date.parse(a.event.starts_at) - Date.parse(b.event.starts_at)).slice(0, 10);
  }, [filteredVenues]);
  const homeMatch = useMemo(() => {
    if (isDemoMode) {
      const v = DEMO_VENUES.find((x: any) => x.id === DEMO_VIBE_MATCH.venueId);
      return v ? { venue: v, percent: DEMO_VIBE_MATCH.matchPercent,
        reason: 'AdaObi from your crew is here, and you love a Peak room.' } : null;
    }
    const best = aliveVenues.map((v: any) => ({ venue: v, percent: dnaMatchMap[v.id] ?? 0 }))
      .sort((a, b) => b.percent - a.percent)[0];
    return best && best.percent >= 70 ? { ...best, reason: 'Matches the rooms you rate highest.' } : null;
  }, [isDemoMode, aliveVenues, dnaMatchMap]);
  const homeCrew = isDemoMode ? DEMO_CREW : crew;

  // Full data for nearby venue (NoDulling shows its energy state)
  const nearbyVenueFullData = useMemo(() => {
    if (!nearbyVenue) return null;
    const base: any[] = isDemoMode ? DEMO_VENUES : venues;
    return base.find((v: any) => v.id === nearbyVenue.id) ?? null;
  }, [nearbyVenue, isDemoMode, venues]);

  // Handle category change with electric transition
  const handleCategoryChange = (cat: VenueCategory) => {
    if (cat !== selectedCategory) {
      setShowTransition(true);
      setSelectedCategory(cat);
    }
  };

  // Skeleton loading state
  if (loading && !venues.length) {
    return (
      <SafeAreaView style={styles.container} edges={heroMode ? ['left', 'right'] : undefined}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerSubtitle}>Loading...</Text>
          </View>
        </View>
        <View style={styles.skeletonContent}>
          <SkeletonLoader width="100%" height={320} borderRadius={16} style={{ marginBottom: 12 }} />
          <SkeletonLoader.VenueCard />
          <SkeletonLoader.VenueCard />
          <SkeletonLoader.VenueCard />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1 }}>
    <SafeAreaView style={styles.container}>
      {/* Venue Discover Flow — fullscreen Netflix-style on session open */}
      {showDiscoverFlow && (
        <VenueDiscoverFlow
          venues={isDemoMode ? (require('../../src/data/demoData').DEMO_VENUES as any[]) : venues}
          onFire={(venue) => { pickVenue(venue); }}
          onComplete={() => setShowDiscoverFlow(false)}
        />
      )}

      {!heroMode && <DemoModeBanner />}
      {/* Header (map and Insider views; the list view has the hero instead) */}
      {!heroMode && <View style={styles.header}>
        {/* LEFT: Map / List toggle */}
        <TouchableOpacity
          style={styles.viewToggle}
          onPress={() => {
            haptic.toggle();
            setShowList(!showList);
          }}
          activeOpacity={0.7}
        >
          <Ionicons
            name={showList ? 'map' : 'list'}
            size={22}
            color="#FF3366"
          />
        </TouchableOpacity>

        {/* CENTER: City selector only */}
        <TouchableOpacity
          style={styles.headerCenter}
          onPress={() => {
            haptic.select();
            setShowCityPicker(true);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.sceneSuperLabel}>SCENE</Text>
          <View style={styles.cityNameRow}>
            <Text style={styles.cityNameLarge}>
              {CITIES.find(c => c.code === selectedCity)?.name ?? 'Lagos'}
            </Text>
            {/* LIVE only when real scouts are reading the city right now. */}
            {!isDemoMode && cityEnergy?.energy_source === 'scouts' && (
              <View style={styles.liveChip}>
                <Text style={styles.liveChipText}>● LIVE</Text>
              </View>
            )}
          </View>
          <Animated.View style={{ transform: [{ rotate: chevronSpin }] }}>
            <Ionicons name="chevron-down" size={13} color="rgba(255,255,255,0.4)" />
          </Animated.View>
        </TouchableOpacity>

        {/* RIGHT: Mode toggle + planner */}
        <View style={styles.headerActions}>
          {/* Mode toggle — Scout ↔ Insider */}
          <TouchableOpacity
            style={[styles.modePill, userMode === 'insider' && styles.modePillInsider]}
            onPress={() => {
              haptic.tap();
              setUserMode(userMode === 'insider' ? 'scout' : 'insider');
            }}
            activeOpacity={0.75}
          >
            <Text style={[styles.modePillText, userMode === 'insider' && { color: '#9933FF' }]}>
              {userMode === 'insider' ? '🔭' : '📡'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>}

      {/* City Picker Modal */}
      <Modal
        visible={showCityPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCityPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select City</Text>
              <TouchableOpacity onPress={() => setShowCityPicker(false)}>
                <Ionicons name="close-circle" size={28} color="#666" />
              </TouchableOpacity>
            </View>
            {CITIES.map((city) => (
              <TouchableOpacity
                key={city.code}
                style={[
                  styles.cityOption,
                  selectedCity === city.code && styles.cityOptionActive
                ]}
                onPress={() => {
                  haptic.select();
                  setSelectedCity(city.code);
                  setShowCityPicker(false);
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.cityEmoji}>{city.emoji}</Text>
                <Text style={[
                  styles.cityName,
                  selectedCity === city.code && styles.cityNameActive
                ]}>
                  {city.name}
                </Text>
                {selectedCity === city.code && (
                  <Ionicons name="checkmark-circle" size={22} color="#FF3366" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      {/* Clout Reward Animation */}
      <CloutReward
        visible={showCloutReward}
        onAnimationComplete={() => setShowCloutReward(false)}
      />

      {showList && userMode === 'insider' ? (
        <InsiderFeed
          venues={filteredVenues}
          cityEnergy={cityEnergy}
          cityName={cityName}
          onVenuePress={(id) => router.push(`/venue/${id}`)}
          onSwitchMode={() => setUserMode('scout')}
          refreshing={refreshing}
          onRefresh={onRefresh}
        />
      ) : showList ? (
        <ScrollView
          ref={homeScrollRef}
          style={styles.listContainer}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FF3366" />
          }
          contentContainerStyle={{ paddingBottom: 120 }}
        >
          {/* ── HERO: the city's reading as a headline ── */}
          <HomeHero
            cityName={cityName}
            reading={cityReading}
            isDemo={isDemoMode}
            topInset={insets.top}
            modeLabel={userMode === 'insider' ? 'Insider' : 'Scout'}
            onCity={() => { haptic.select(); setShowCityPicker(true); }}
            onMap={() => { haptic.toggle(); setShowList(false); }}
            onToggleMode={() => { haptic.tap(); setUserMode(userMode === 'insider' ? 'scout' : 'insider'); }}
            onExitDemo={() => useVibeStore.getState().toggleDemoMode()}
          />

          {/* Reactor shortcut — only when geofenced to a venue */}
          {isInsideVenue && activeVenueId && (
            <TouchableOpacity
              style={styles.reactorBanner}
              onPress={() => router.push(`/venue/${activeVenueId}`)}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#FF330618', '#5544FF18']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={styles.reactorBannerGrad}
              >
                <Ionicons name="flash" size={16} color="#FF3366" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.reactorBannerLabel}>YOU'RE INSIDE</Text>
                  <Text style={styles.reactorBannerVenue} numberOfLines={1}>
                    {activeVenueName ?? 'the venue'} · TAP TO CHARGE
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.3)" />
              </LinearGradient>
            </TouchableOpacity>
          )}

          {/* ═══════════════════════════════════════════════════
               EDITORIAL NIGHT HOME (src/components/home/HomeSections.tsx)
               Hero, scenes, arc, shelves, crew, then the long tail.
          ═══════════════════════════════════════════════════ */}

          <SceneChips selected={selectedCategory} counts={categoryCounts} onSelect={(k) => handleCategoryChange(k as VenueCategory)} />

          <ErrorBoundary label="Night Arc">
            <ArcRow
              done={{
                mood: !!sceneMood,
                rate: hasRatedThisSession || !!activeCheckin,
                checkin: !!activeCheckin,
                crew: !!((homeCrew as any)?.member_details?.length > 1),
              }}
              streak={isDemoMode ? 7 : ((user as any)?.current_streak ?? (user as any)?.streak_days ?? 0)}
              onStep={(step) => {
                analytics.track(EVENT.NIGHT_ARC_STEP, { step, city: selectedCity });
                if (step === 'mood') setShowSceneMood(true);
                else if (step === 'rate') setShowSwipeRate(true);
                else if (step === 'checkin') router.push(('/venue/' + (aliveVenues[0]?.id ?? venues[0]?.id ?? '')) as any);
                else if (step === 'crew') router.push('/(public)/crew');
              }}
            />
          </ErrorBoundary>

          <ErrorBoundary label="Rhythm">
            <MorningAfter rooms={venues} onPress={(v) => setSpotlightVenue(v)} />
            <RhythmNudge rooms={filteredVenues} onPress={(v) => setSpotlightVenue(v)} />
          </ErrorBoundary>

          <ErrorBoundary label="Tonight curve">
            <TonightCurve rooms={filteredVenues} dial={timeDial} onDial={setTimeDial} cityName={cityName} />
            <RoomLanes rooms={filteredVenues} dial={timeDial} onPress={(v) => setSpotlightVenue(v)} />
          </ErrorBoundary>

          {aliveVenues.length > 0 ? (
            <>
              <SectionHeader title="Alive right now" action="See all" onAction={() => router.push('/(public)/trending')} />
              <VenueShelf venues={aliveVenues} ranked hasReading={hasReading} onPress={(v) => setSpotlightVenue(v)} />
            </>
          ) : null}

          {upcomingEvents.length > 0 ? (
            <>
              <SectionHeader title="On this week" />
              <VenueShelf venues={upcomingEvents} hasReading={() => false} wide onPress={(v) => router.push(`/venue/${v.id}`)} />
            </>
          ) : null}

          {homeMatch ? (
            <>
              <SectionHeader title="Made for your night" />
              <MatchCard venue={homeMatch.venue} percent={homeMatch.percent} reason={homeMatch.reason}
                onGo={() => router.push(`/venue/${homeMatch.venue.id}`)} />
            </>
          ) : null}

          {/* Each section shows only when it has something in it. */}
          {SCENES.some((c) => c.key !== 'all' && (categoryCounts[c.key] ?? 0) > 0) ? (
            <>
              <SectionHeader title="Browse by scene" />
              <SceneTiles counts={categoryCounts} onSelect={(k) => {
                handleCategoryChange(k as VenueCategory);
                homeScrollRef.current?.scrollTo({ y: listY.current, animated: true });
              }} />
            </>
          ) : null}

          {/* A battle and a heat map need readings; on a quiet night they would be empty boxes. */}
          {cityReading ? (
            <>
              <SectionHeader title="Venue Battle" />
              <ErrorBoundary label="Venue Battle">
                <VenueBattle isDemoMode={isDemoMode} />
              </ErrorBoundary>

              <SectionHeader title="City heat" action="Open map" onAction={() => setShowList(false)} />
              <ErrorBoundary label="Heat Map">
                <HeatMapCard city={selectedCity} isDemoMode={isDemoMode} />
              </ErrorBoundary>
            </>
          ) : null}

          {homeCrew ? (
            <>
              <SectionHeader title="Your crew" action={(homeCrew as any).name} />
              <CrewRow crew={homeCrew} onOpen={() => router.push('/(public)/crew')} />
            </>
          ) : null}

          <SectionHeader title="More tonight" />
          <MoreTonight items={[
            { key: 'feed', icon: 'radio-outline', title: 'Live feed', subtitle: 'What venues are pushing right now',
              render: () => <ErrorBoundary label="Live Push Feed"><LivePushFeed /></ErrorBoundary> },
            { key: 'heat', icon: 'flame-outline', title: 'Your heat tonight', subtitle: 'Your scout level and multiplier',
              render: () => <ErrorBoundary label="Tonight's Heat Chip"><ScoutHeatChip /></ErrorBoundary> },
            ...(cityEnergy ? [{ key: 'city', icon: 'pulse-outline' as const, title: 'City energy', subtitle: 'How the whole city is moving',
              render: () => <CityEnergyBar pulse={cityEnergy} onPress={() => router.push('/(public)/trending')} /> }] : []),
            { key: 'missed', icon: 'eye-outline', title: 'Missed peaks', subtitle: 'Rooms that peaked while you were elsewhere',
              render: () => (
                <ErrorBoundary label="Missed Peaks">
                  <MissedPeaksBanner
                    isDemoMode={isDemoMode}
                    authToken={(getAuthHeaders() as any)?.Authorization?.replace('Bearer ', '')}
                    onVenuePress={(id) => router.push(`/venue/${id}`)}
                  />
                </ErrorBoundary>
              ) },
            ...(isDemoMode ? [{ key: 'activity', icon: 'flash-outline' as const, title: 'Scout activity', subtitle: 'Readings coming in across the city',
              render: () => <ActivityTicker items={DEMO_ACTIVITY_FEED} /> }] : []),
            ...(isWeekendActive && !weekendDismissed ? [{ key: 'weekend', icon: 'calendar-outline' as const, title: 'This weekend',
              subtitle: 'The weekend pulse',
              render: () => (
                <WeekendCard
                  // No reading, no number: the card hides the energy line instead of a default 50.
                  pulseScore={cityEnergy?.energy_score ?? null}
                  onDismiss={() => setWeekendDismissed(true)}
                  onExplore={() => router.push('/(public)/trending')}
                />
              ) }] : []),
            { key: 'discover', icon: 'sparkles-outline', title: 'Discover VIIBE', subtitle: 'The Reactor, the Viibe and everything you can do',
              render: () => (
                <ErrorBoundary label="Feature Story">
                  <FeatureStoryStrip onUnlockPress={() => setShowVibePlus(true)} onOpenSelector={() => {}} />
                </ErrorBoundary>
              ) },
          ]} />

          <View onLayout={(e) => { listY.current = e.nativeEvent.layout.y; }}>
            <SectionHeader title={selectedCategory === 'all' ? 'Everywhere tonight'
              : `${SCENES.find((c) => c.key === selectedCategory)?.label ?? 'Venues'} tonight`} />
            {filteredVenues.length === 0 && !loading ? (
              <Text style={{ color: '#8F889E', fontSize: 14, lineHeight: 20, paddingHorizontal: 20 }}>
                Nothing listed in {cityName} yet. Pull down to refresh.
              </Text>
            ) : null}
          </View>

          {/* ═══════════════════════════════════════════════════
               ACT III — MAKE YOUR MOVE
               NoDulling, quick rate, then the venue list.
          ═══════════════════════════════════════════════════ */}

          {/* NoDulling — Quick pulse drop when near a venue */}
          {nearbyVenue && nearbyVenueFullData && (
            <View style={{ position: 'relative' }}>
              <NoDulling
                venueName={nearbyVenue.name}
                venueId={nearbyVenue.id}
                energyLevel={nearbyVenueFullData.energy_level ?? 'warming'}
                onDrop={async (id) => {
                  // No position, no pulse. A made-up location would claim
                  // someone is at a venue they may not be at.
                  if (!userLocation) return;
                  await dropQuickPulse(id, userLocation.lat, userLocation.lng);
                }}
                onFullRate={() => router.push({
                  pathname: '/venue/[id]',
                  params: { id: nearbyVenue.id, openRateModal: 'true' },
                })}
                onVariableReward={(type) => rewardRef.current?.trigger(type)}
                disabled={!!demoPulsedVenues?.[nearbyVenue.id]}
              />
              <VariableRewardOverlay ref={rewardRef} />
            </View>
          )}

          {/* Quick Rate strip — swipe-to-rate entry */}
          {filteredVenues.length > 0 && (
            <TouchableOpacity
              style={styles.quickRateStrip}
              // haptic: none (opens a sheet). Existing call kept for the helper pass.
              onPress={() => { haptic.toggle(); setShowSwipeRate(true); analytics.track(EVENT.QUICK_RATE_OPENED, { city: selectedCity, venue_count: filteredVenues.length }); }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Quick rate: swipe through tonight's spots"
            >
              <View style={styles.quickRateIcon}><Ionicons name="swap-horizontal-outline" size={18} color="#FFF5DE" /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.quickRateLabel}>Quick rate</Text>
                <Text style={styles.quickRateSub}>Swipe through tonight's spots</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#8F889E" />
            </TouchableOpacity>
          )}


          {vibePersona && selectedCategory === 'all' && (
            <View style={styles.personaChip}>
              <Text style={styles.personaChipText}>
                Sorted for your vibe
              </Text>
            </View>
          )}

          {filteredVenues.map((venue, index) => (
            <React.Fragment key={venue.id}>
              <Animated.View style={{ opacity: cardAnims[index % 12]?.opacity ?? 1, transform: [{ translateY: cardAnims[index % 12]?.translateY ?? 0 }] }}>
                <VenueCard
                  venue={venue}
                  onPress={() => setSpotlightVenue(venue)}
                  isNearby={nearbyVenue?.id === venue.id}
                  dnaMatch={dnaMatchMap[(venue as any).id]}
                  onRatePress={nearbyVenue?.id === venue.id ? () => {
                    router.push({
                      pathname: '/venue/[id]',
                      params: { id: venue.id, openRateModal: 'true' },
                    });
                  } : undefined}
                />
              </Animated.View>
            </React.Fragment>
          ))}

        </ScrollView>
      ) : (
        <View style={styles.mapContainer}>
          <ErrorBoundary label="Map">
            {Platform.OS === 'web' ? (
              <MockMap
                venues={isDemoMode ? (require('../../src/data/demoData').DEMO_VENUES as any[]) : venues}
                userLocation={userLocation}
                onVenuePress={(venue) => router.push(`/venue/${venue.id}`)}
                highlightedVenueId={highlightedVenueId}
                ratedGlowVenueId={ratedGlowVenueId}
              />
            ) : (
              <VibeMap
                venues={isDemoMode ? (require('../../src/data/demoData').DEMO_VENUES as any[]) : venues}
                userLocation={userLocation}
                onVenuePress={(venue) => router.push(`/venue/${venue.id}`)}
                highlightedVenueId={highlightedVenueId}
                demoMode={isDemoMode}
                cells={cityGrid}
              />
            )}
          </ErrorBoundary>
          {/* Legend — bottom-left, compact */}
          <View style={styles.legendOverlay}>
            {[
              // The canonical energy states from docs/ENERGY.md. These read
              // "Moderate / Popping / Electric" before, which matched nothing
              // else in the product.
              { color: ENERGY_COLORS.quiet, label: 'Quiet' },
              { color: ENERGY_COLORS.chill, label: 'Chill' },
              { color: ENERGY_COLORS.warming, label: 'Warming' },
              { color: ENERGY_COLORS.charged, label: 'Charged' },
              { color: ENERGY_COLORS.lit, label: 'Lit' },
              { color: ENERGY_COLORS.peak, label: 'Peak', animate: true },
            ].map((item) => (
              <View key={item.label} style={styles.legendItem}>
                <View style={styles.legendDotContainer}>
                  {item.animate && (
                    <Animated.View
                      style={[
                        styles.legendDotGlow,
                        {
                          backgroundColor: item.color + '30',
                          transform: [{ scale: legendPeakGlow }],
                        },
                      ]}
                    />
                  )}
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: item.color },
                      neonGlow(item.color, 'soft'),
                    ]}
                  />
                </View>
                <Text style={styles.legendText}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Floating "Show List" pill — lives outside mapContainer so tab bar never covers it */}
      {!showList && (
        <TouchableOpacity
          style={styles.floatingListPill}
          onPress={() => {
            haptic.toggle();
            setShowList(true);
          }}
          activeOpacity={0.85}
        >
          <Ionicons name="list" size={15} color="#FFF" />
          <Text style={styles.floatingListPillText}>Show List</Text>
        </TouchableOpacity>
      )}

      {/* Re-show tab bar pill — appears when tab bar is swiped away */}
      {tabBarHidden && (
        <TouchableOpacity
          style={styles.showTabBarPill}
          onPress={() => {
            haptic.tap();
            setTabBarHidden(false);
          }}
          activeOpacity={0.85}
        >
          <Ionicons name="chevron-up" size={14} color="#FF3366" />
          <Text style={styles.showTabBarText}>Show Nav</Text>
        </TouchableOpacity>
      )}

      {/* Rate Prompt FAB - Shows on map when near a venue */}
      {!showList && nearbyVenue && (
        <RatePromptFAB
          venueId={nearbyVenue.id}
          venueName={nearbyVenue.name}
          visible={true}
        />
      )}

      {/* Electric transition for category switches */}
      <ElectricTransition
        visible={showTransition}
        mode="flash"
        duration={300}
        onComplete={() => setShowTransition(false)}
      />

      {/* Switching floors lives on Profile; the floating button covered home content. */}


      <VibePlusModal
        visible={showVibePlus}
        onClose={() => setShowVibePlus(false)}
        onSuccess={() => setShowVibePlus(false)}
      />

      {/* Venue Spotlight — full-screen theater mode */}
      <VenueSpotlight
        visible={spotlightVenue !== null}
        venue={spotlightVenue}
        onClose={() => setSpotlightVenue(null)}
      />

      {/* Scene Mood — pre-session intent (once per evening) */}
      <SceneMoodSelector
        visible={showSceneMood}
        onSelect={(mood: SceneMood) => { setSceneMood(mood); setShowSceneMood(false); analytics.track(EVENT.SCENE_MOOD_SET, { mood, city: selectedCity }); }}
        onSkip={() => setShowSceneMood(false)}
        suggestedMood={suggestedSceneMood}
      />

      {/* Vibe Shift toast — venue tier change alert */}
      <VibeShiftToast
        visible={vibeShift !== null}
        venueName={vibeShift?.venueName ?? ''}
        newTier={vibeShift?.newTier ?? ''}
        prevTier={vibeShift?.prevTier}
        onPress={() => { if (vibeShift?.venueId) router.push(`/venue/${vibeShift.venueId}`); }}
        onDismiss={() => setVibeShift(null)}
      />

      {/* Last Call strip — late night peak venues still active */}
      {showLastCall && (
        <LastCallStrip
          peakCount={venues.filter(v => v.energy_level === 'peak' || v.energy_level === 'lit').length}
          onPress={() => { setShowLastCall(false); setShowList(true); }}
          onDismiss={() => setShowLastCall(false)}
        />
      )}

      {/* After Hours — night recap modal, auto-pops at 6AM */}
      <AfterHours
        visible={showAfterHours}
        onClose={() => setShowAfterHours(false)}
        isDemoMode={isDemoMode}
      />

      {/* Swipe Rate — Tinder-style quick venue rating */}
      <SwipeRate
        visible={showSwipeRate}
        venues={filteredVenues}
        onFire={(venue) => {
          haptic.tap();
          pickVenue(venue);
        }}
        onClose={() => setShowSwipeRate(false)}
        isDemoMode={isDemoMode}
      />

      {/* Scout of the Night — midnight leaderboard ceremony */}
      <ScoutOfTheNight
        visible={showScoutOfNight}
        onClose={() => setShowScoutOfNight(false)}
        isDemoMode={isDemoMode}
        city={selectedCity}
      />

      {/* Streak Fire Modal — milestone celebration at 3/7/14/30 nights */}
      <StreakFireModal
        visible={showStreakModal}
        streak={streakData.streak}
        cloutBonus={streakData.cloutBonus}
        onClaim={() => { setShowStreakModal(false); setShowCloutReward(true); }}
        onDismiss={() => setShowStreakModal(false)}
      />

    </SafeAreaView>
    {/* Sports-broadcast surge alert — outside SafeAreaView so it positions relative to full screen */}
    <SurgeAlertBanner onPress={(id) => router.push(`/venue/${id}`)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0F',
  },
  skeletonContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(10,10,15,0.92)',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 2,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FF3366',
    letterSpacing: 8,
  },
  headerGlow: {
    textShadowColor: '#FF3366',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 14,
  },
  citySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  sceneSuperLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
    color: '#FF3366',
  },
  cityNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cityNameLarge: {
    fontSize: 28,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.88)',
    letterSpacing: 2,
  },
  liveChip: {
    backgroundColor: 'rgba(0,230,118,0.12)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  liveChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#00E676',
  },
  headerSubtitle: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.38)',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  plannerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,215,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modePill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modePillInsider: {
    borderColor: 'rgba(153,51,255,0.35)',
    backgroundColor: 'rgba(153,51,255,0.07)',
  },
  modePillText: {
    fontSize: 16,
  },
  viewToggle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#151520',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,51,102,0.2)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
  },
  cityOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    marginBottom: 8,
    backgroundColor: '#0A0A0F',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cityOptionActive: {
    backgroundColor: 'rgba(255,51,102,0.1)',
    borderColor: '#FF3366',
  },
  cityEmoji: {
    fontSize: 24,
    marginRight: 12,
  },
  cityName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#888',
    flex: 1,
  },
  cityNameActive: {
    color: '#FFF',
  },
  personaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#1D1A23',
    borderRadius: 999,
    paddingHorizontal: 12,
    height: 28,
    marginBottom: 8,
    marginLeft: 20,
  },
  personaChipText: {
    color: '#C9C2D6',
    fontSize: 12,
    fontWeight: '600',
  },
  legendOverlay: {
    // Top-left, under the map's demo badge. At the bottom it sat under the
    // translucent tab bar; the right margin clears the zoom buttons.
    position: 'absolute',
    top: 40,
    left: 12,
    maxWidth: '78%',
    flexWrap: 'wrap',
    flexDirection: 'row',
    backgroundColor: 'rgba(10,10,15,0.80)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 10,
    zIndex: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDotContainer: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendDotGlow: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  legendText: {
    color: '#C7BAD8',
    fontSize: 11,
    fontWeight: '500',
  },
  floatingListPill: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 108 : 86,
    alignSelf: 'center',
    left: '50%',
    transform: [{ translateX: -52 }],
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(10,10,18,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,51,102,0.35)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#FF3366',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
    zIndex: 20,
  },
  floatingListPillText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  showTabBarPill: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    left: '50%',
    transform: [{ translateX: -44 }],
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(10,10,18,0.90)',
    borderWidth: 1,
    borderColor: 'rgba(255,51,102,0.3)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    zIndex: 20,
  },
  showTabBarText: {
    color: '#FF3366',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  mapContainer: {
    flex: 1,
    margin: 12,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  // No side padding here: every card sets its own 16px gutter and the
  // horizontal strips run edge to edge. A 10px padding on top of that put
  // siblings at 10, 22 and 26px from the screen edge.
  listContainer: {
    flex: 1,
  },
  reactorBanner: {
    borderRadius: 14,
    overflow: 'hidden',
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#FF336628',
  },
  reactorBannerGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  reactorBannerLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FF3366',
    letterSpacing: 1.5,
  },
  reactorBannerVenue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFF',
    marginTop: 1,
  },
  quickRateStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 14,
    backgroundColor: '#141218',
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 64,
    paddingVertical: 12,
  },
  quickRateIcon: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#1D1A23',
    alignItems: 'center', justifyContent: 'center',
  },
  quickRateLabel: { fontSize: 15, fontWeight: '600', color: '#FFF5DE' },
  quickRateSub: { fontSize: 13, color: '#8F889E', marginTop: 1 },
});
