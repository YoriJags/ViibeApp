/**
 * Intel Screen — VIIBE's scene intelligence hub.
 *
 * Understand the city (screen plan G2, PLAN.md):
 *   City zones         which areas are alive, from scout readings only
 *   The night so far   insight cards (moved from Tonight), rooms with readings only
 *   Dark horses        venues heating up before the crowd arrives
 *   Scout leaderboard  the app's one leaderboard (last 24 hours); tap a scout for their profile
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useVibeStore } from '../../src/store/vibeStore';
import analytics, { EVENT } from '../../src/services/analytics';
import VibePlusModal from '../../src/components/VibePlusModal';
import ErrorBoundary from '../../src/components/ErrorBoundary';
import VibeIntelCarousel from '../../src/components/VibeIntelCarousel';
import ScoutProfileSheet, { ScoutRef } from '../../src/components/ScoutProfileSheet';
import {
  DEMO_VENUES,
  DEMO_ORACLE_PREDICTIONS,
  DEMO_DARK_HORSES,
  DEMO_COSMIC_READING,
} from '../../src/data/demoData';
import { energyColor, energyStateFor } from '../../src/theme/energy';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// ─── Helpers ──────────────────────────────────────────────────────────────────

// The server's area pulse may still send the old words; the demo now uses the
// six standard states, coloured like every other energy reading in the app.
function zoneColor(state: string) {
  if (state === 'electric') return '#FF3366';
  if (state === 'popping')  return '#FF9933';
  return energyColor(state);
}

function scoutTierColor(tier: string) {
  if (tier === 'legend') return '#FFD700';
  if (tier === 'icon')   return '#FF3366';
  if (tier === 'elite')  return '#9933FF';
  return '#3399FF';
}

function scoutTierEmoji(tier: string) {
  if (tier === 'legend') return '👑';
  if (tier === 'icon')   return '🔥';
  if (tier === 'elite')  return '⚡';
  return '🎯';
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionLabel({ label, sub }: { label: string; sub?: string }) {
  return (
    <View style={{ marginBottom: sub ? 10 : 14 }}>
      <Text style={s.sectionLabel}>{label}</Text>
      {sub && <Text style={s.sectionSub}>{sub}</Text>}
    </View>
  );
}

function EmptyState({ icon, text, sub }: { icon: string; text: string; sub?: string }) {
  return (
    <View style={s.emptyWrap}>
      <Ionicons name={icon as any} size={28} color="#2A2A3E" />
      <Text style={s.emptyText}>{text}</Text>
      {sub && <Text style={s.emptySub}>{sub}</Text>}
    </View>
  );
}

// ─── City Zones ───────────────────────────────────────────────────────────────

function CityZones({ city, isDemoMode, onZonePress }: {
  city: string; isDemoMode: boolean; onZonePress: (area: string) => void;
}) {
  const [zones, setZones] = useState<any[]>([]);
  const [zonesLoaded, setZonesLoaded] = useState(false);

  useEffect(() => {
    setZonesLoaded(false);
    if (isDemoMode) {
      // Derive from demo venues
      const map: Record<string, number[]> = {};
      // Only the city being viewed: the demo also holds Abuja venues, which
      // put Wuse and Maitama on the Lagos zone grid.
      DEMO_VENUES.filter((v: any) => (v.city ?? 'lagos') === city).forEach((v: any) => {
        if (!map[v.area]) map[v.area] = [];
        map[v.area].push(v.current_vibe_score);
      });
      const derived = Object.entries(map).map(([area, scores]) => {
        const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
        const state = energyStateFor(avg);
        return { area, avg_score: avg, venue_count: scores.length, state, trending: avg > 60 ? 'rising' : 'stable' };
      }).sort((a, b) => b.avg_score - a.avg_score);
      setZones(derived);
      return;
    }
    // The route returns {city, areas: [...]}, already sorted, scout readings only.
    fetch(`${API_URL}/api/area-pulse/${city}`)
      .then(r => r.json())
      .then(d => { setZones(Array.isArray(d?.areas) ? d.areas : []); setZonesLoaded(true); })
      .catch(() => setZonesLoaded(true));
  }, [city, isDemoMode]);

  if (!zones.length) {
    return isDemoMode || zonesLoaded
      ? <EmptyState icon="map-outline" text="No area readings yet tonight" sub="Areas light up as scouts read the venues in them." />
      : <EmptyState icon="map-outline" text="Loading areas…" />;
  }

  return (
    <View style={s.zonesGrid}>
      {zones.map((z, i) => {
        const col = zoneColor(z.state);
        return (
          <TouchableOpacity
            key={z.area}
            style={[s.zoneCard, { borderColor: col + '30' }]}
            onPress={() => onZonePress(z.area)}
            activeOpacity={0.75}
          >
            <LinearGradient
              colors={[col + '12', 'transparent']}
              style={s.zoneGrad}
            >
              {i === 0 && (
                <View style={[s.hotZoneBadge, { backgroundColor: col + '20' }]}>
                  <Text style={[s.hotZoneBadgeText, { color: col }]}>🔥 HOTTEST</Text>
                </View>
              )}
              <View style={[s.zoneBar, { backgroundColor: col + '18' }]}>
                <View style={[s.zoneBarFill, { width: `${z.avg_score}%` as any, backgroundColor: col }]} />
              </View>
              <Text style={[s.zoneScore, { color: col }]}>{z.avg_score}</Text>
              <Text style={s.zoneArea} numberOfLines={1}>{z.area}</Text>
              <Text style={s.zoneVenueCount}>{z.venue_count} {z.venue_count === 1 ? 'venue' : 'venues'}</Text>
              {z.trending === 'rising' && (
                <View style={[s.zoneTrendBadge, { backgroundColor: col + '15' }]}>
                  <Text style={[s.zoneTrendText, { color: col }]}>▲ RISING</Text>
                </View>
              )}
            </LinearGradient>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─── Dark Horse ───────────────────────────────────────────────────────────────

function DarkHorse({ venues, isDemoMode, onVenuePress, vibeDNA }: {
  venues: any[]; isDemoMode: boolean; onVenuePress: (id: string) => void; vibeDNA?: any;
}) {
  const darkHorses = (isDemoMode ? DEMO_DARK_HORSES : venues.filter(
    (v: any) => v.vibe_velocity === 'heating_up' && v.current_vibe_score < 62
  ))
    .map((v: any) => {
      const affinity = vibeDNA?.affinities?.find((a: any) => a.venue_type === v.venue_type);
      const dnaScore = affinity?.score ?? 50;
      const rankScore = dnaScore * 0.5 + v.current_vibe_score * 0.5;
      return { ...v, _rankScore: rankScore, _dnaMatch: affinity ? dnaScore : null };
    })
    .sort((a: any, b: any) => b._rankScore - a._rankScore)
    .slice(0, 3);

  if (!darkHorses.length) {
    return <EmptyState icon="eye-outline" text="No dark horses right now" sub="Check back as the night heats up." />;
  }

  return (
    <View style={{ gap: 8 }}>
      {darkHorses.map((v: any, i: number) => (
        <TouchableOpacity key={v.id} style={s.darkHorseRow} onPress={() => onVenuePress(v.id)} activeOpacity={0.78}>
          <LinearGradient colors={['#0E0E1C', '#111120']} style={s.darkHorseGrad}>
            <View style={s.darkHorseLeft}>
              <Text style={s.darkHorseRank}>#{i + 1}</Text>
              <View style={s.darkHorseInfo}>
                <View style={s.darkHorseNameRow}>
                  <Text style={s.darkHorseName} numberOfLines={1}>{v.name}</Text>
                  <View style={s.risingChip}>
                    <Text style={s.risingChipText}>▲ CLIMBING</Text>
                  </View>
                  {v._dnaMatch !== null && v._dnaMatch >= 60 && (
                    <View style={s.darkHorseDnaChip}>
                      <Text style={s.darkHorseDnaText}>🧬 {v._dnaMatch}%</Text>
                    </View>
                  )}
                </View>
                <Text style={s.darkHorseArea}>{v.area}</Text>
              </View>
            </View>
            <View style={s.darkHorseRight}>
              <Text style={s.darkHorseScore}>{Math.round(v.current_vibe_score)}</Text>
              <Ionicons name="chevron-forward" size={13} color="#2A2A3E" />
            </View>
          </LinearGradient>
        </TouchableOpacity>
      ))}
      <View style={s.darkHorseFooter}>
        <Ionicons name="sparkles" size={11} color="#9933FF" />
        <Text style={s.darkHorseFooterText}>Detected by AI · Scouts haven't arrived yet</Text>
      </View>
    </View>
  );
}

// ─── Scout Leaderboard ────────────────────────────────────────────────────────

function ScoutLeaderboard({ city, isDemoMode, onScoutPress }: { city: string; isDemoMode: boolean; onScoutPress: (s: ScoutRef) => void }) {
  const [scouts, setScouts] = useState<any[]>([]);
  const [scoutsLoaded, setScoutsLoaded] = useState(false);

  const DEMO_SCOUTS = [
    // The same people the rest of the demo shows: you (VibeDemo, 4,250 clout on
    // Profile) and your crew (AdaObi, TundeWave) sit among the city's top scouts.
    { username: 'Tunde_V',    clout_points: 4820, scout_status: 'legend', ratings_count: 143, city: 'Lagos' },
    { username: 'VibeDemo',   clout_points: 4250, scout_status: 'elite',  ratings_count: 128, city: 'Lagos' },
    { username: 'AdaObi',     clout_points: 3610, scout_status: 'icon',   ratings_count: 97,  city: 'Lagos' },
    { username: 'TundeWave',  clout_points: 2940, scout_status: 'regular', ratings_count: 81, city: 'Lagos' },
    { username: 'Kemi_Lux',   clout_points: 2105, scout_status: 'elite',  ratings_count: 64,  city: 'Lagos' },
  ];

  useEffect(() => {
    if (isDemoMode) { setScouts(DEMO_SCOUTS); return; }
    // /top-scouts/{city}: real scouts in the last 24 hours, demo accounts excluded.
    fetch(`${API_URL}/api/top-scouts/${city}?limit=5`)
      .then(r => r.json())
      .then(d => {
        setScouts((d?.scouts ?? []).map((x: any) => ({
          user_id: x.user_id, username: x.username, clout_points: x.clout_points ?? 0,
          scout_status: x.tier, ratings_count: x.check_count, city,
        })));
        setScoutsLoaded(true);
      })
      .catch(() => setScoutsLoaded(true));
  }, [city, isDemoMode]);

  if (!scouts.length) {
    return scoutsLoaded
      ? <EmptyState icon="trophy-outline" text="No scouts out yet tonight" sub="The first readings put you at the top." />
      : <EmptyState icon="trophy-outline" text="Loading scouts…" />;
  }

  return (
    <View style={{ gap: 6 }}>
      {scouts.map((scout, i) => {
        const tierColor = scoutTierColor(scout.scout_status);
        return (
          <TouchableOpacity key={scout.username} style={s.scoutRow} activeOpacity={0.8} accessibilityRole="button"
            onPress={() => onScoutPress({ user_id: scout.user_id, username: scout.username,
              clout_points: scout.clout_points, tier: scout.scout_status })}>
            <Text style={[s.scoutRank, i === 0 && { color: '#FFD700' }]}>#{i + 1}</Text>
            <View style={[s.scoutAvatar, { backgroundColor: tierColor + '20' }]}>
              <Text style={{ fontSize: 14 }}>{scoutTierEmoji(scout.scout_status)}</Text>
            </View>
            <View style={s.scoutInfo}>
              <Text style={s.scoutName}>{scout.username}</Text>
              <Text style={s.scoutMeta}>{scout.ratings_count} readings · {scout.city}</Text>
            </View>
            <View style={s.scoutClout}>
              <Text style={[s.scoutCloutNum, { color: tierColor }]}>{scout.clout_points.toLocaleString()}</Text>
              <Text style={s.scoutCloutLabel}>CLOUT</Text>
            </View>
          </TouchableOpacity>
        );
      })}
      <View style={s.leaderboardFooter}>
        <Text style={s.leaderboardFooterText}>Last 24 hours · real readings only · tap a scout</Text>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function IntelScreen() {
  const router   = useRouter();
  const userMode = useVibeStore(s => s.userMode);
  const setUserMode = useVibeStore(s => s.setUserMode);
  const isDemoMode  = useVibeStore(s => s.isDemoMode);
  const selectedCity = useVibeStore(s => s.selectedCity);
  const venues   = useVibeStore(s => s.venues);
  const user        = useVibeStore(s => s.user);
  const vibeDNA     = useVibeStore(s => s.vibeDNA);
  const getAuthHeaders = useVibeStore(s => s.getAuthHeaders);

  const [showPlanner,  setShowPlanner]  = useState(false);
  const [showVibePlus, setShowVibePlus] = useState(false);
  const [scout, setScout] = useState<ScoutRef | null>(null);
  // Rooms with a real reading, for the insight cards (scouts live, anything in the demo).
  const [readRooms, setReadRooms] = useState<any[]>([]);

  const city = (selectedCity as string) ?? 'lagos';

  const isVibePlus = () => {
    const { user } = useVibeStore.getState();
    const now = new Date();
    return !!(user?.is_vibe_plus && (!user?.vibe_plus_expires_at || new Date(user.vibe_plus_expires_at) > now));
  };

  useEffect(() => {
    if (isDemoMode) { setReadRooms(require('../../src/data/demoData').DEMO_TRENDING.venues); return; }
    fetch(`${API_URL}/api/trending/${city}`)
      .then((r) => r.json())
      .then((d) => setReadRooms((d?.venues ?? []).filter((t: any) =>
        t.venue?.energy_source === 'scouts' && (t.venue?.current_vibe_score ?? 0) > 0)))
      .catch(() => setReadRooms([]));
  }, [city, isDemoMode]);

  const goVenue = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/venue/${id}`);
  };

  return (
    <SafeAreaView style={s.container}>
      {/* ── Header ── */}
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle}>INTEL</Text>
          <Text style={s.headerSub}>Scene intelligence · {city.toUpperCase()}</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>



        {/* ── CITY ZONES ── */}
        <View style={s.section}>
          <SectionLabel
            label="CITY ZONES"
            sub="Which neighbourhoods are alive right now"
          />
          <ErrorBoundary label="CityZones">
            <CityZones
              city={city}
              isDemoMode={isDemoMode}
              onZonePress={(area) => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                // Navigate to explore, filter by area — for now just go home
                router.push('/');
              }}
            />
          </ErrorBoundary>
        </View>

        {/* ── THE NIGHT SO FAR (moved from Tonight) ── */}
        {readRooms.length > 0 ? (
          <View style={s.section}>
            <SectionLabel label="THE NIGHT SO FAR" sub="What the readings say" />
            <ErrorBoundary label="VibeIntelCarousel">
              <VibeIntelCarousel venues={readRooms} city={city} isWeekend={[5, 6].includes(new Date().getDay())} />
            </ErrorBoundary>
          </View>
        ) : null}

        {/* ── DARK HORSE ── */}
        <View style={s.section}>
          <SectionLabel
            label="DARK HORSE"
            sub="Heating up before the crowd arrives"
          />
          <ErrorBoundary label="DarkHorse">
            <DarkHorse venues={venues} isDemoMode={isDemoMode} onVenuePress={goVenue} vibeDNA={vibeDNA} />
          </ErrorBoundary>
        </View>


        {/* ── SCOUT LEADERBOARD ── */}
        <View style={s.section}>
          <SectionLabel
            label="SCOUT LEADERBOARD"
            sub="Most active scouts in your city, last 24 hours"
          />
          <ErrorBoundary label="ScoutLeaderboard">
            <ScoutLeaderboard city={city} isDemoMode={isDemoMode} onScoutPress={setScout} />
          </ErrorBoundary>
        </View>


        {/* Scout or Insider mode is switched from the pill on home, not here. */}

        <View style={{ height: 120 }} />
      </ScrollView>

      <ScoutProfileSheet scout={scout} onClose={() => setScout(null)} />

      <VibePlusModal
        visible={showVibePlus}
        onClose={() => setShowVibePlus(false)}
        onSuccess={() => setShowVibePlus(false)}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#080810' },

  // Header
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 0.5, borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerTitle: { fontSize: 28, fontWeight: '900', color: '#FFF', letterSpacing: 4 },
  headerSub:   { fontSize: 11, color: '#444', marginTop: 2, letterSpacing: 0.3 },
  headerBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10,
  },
  headerBadgeText: { fontSize: 11, fontWeight: '800', color: '#FFF', letterSpacing: 1 },

  scroll:  { paddingTop: 8 },
  section: { paddingHorizontal: 16, marginBottom: 28 },
  sectionLabel: { fontSize: 11, fontWeight: '800', color: '#444', letterSpacing: 2, marginBottom: 3 },
  sectionSub:   { fontSize: 13, color: '#888', marginBottom: 12 },

  emptyWrap: { alignItems: 'center', paddingVertical: 24, gap: 7 },
  emptyText: { fontSize: 13, color: '#333', fontWeight: '600' },
  emptySub:  { fontSize: 11, color: '#2A2A3E' },

  // City Zones
  // space-between: two 47% tiles plus an 8px gap left the right column short of the edge.
  zonesGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  zoneCard: {
    width: '47%', borderRadius: 14, overflow: 'hidden',
    borderWidth: 1,
  },
  zoneGrad: { padding: 14, borderRadius: 14, minHeight: 110, justifyContent: 'flex-end' },
  hotZoneBadge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginBottom: 8 },
  hotZoneBadgeText: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  zoneBar: { height: 3, borderRadius: 2, overflow: 'hidden', marginBottom: 8 },
  zoneBarFill: { height: 3, borderRadius: 2 },
  zoneScore: { fontSize: 28, fontWeight: '900', letterSpacing: -1 },
  zoneArea:  { fontSize: 12, fontWeight: '700', color: '#CCC', marginTop: 1 },
  zoneVenueCount: { fontSize: 11, color: '#8A8A99', marginTop: 2 },
  zoneTrendBadge: { alignSelf: 'flex-start', borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2, marginTop: 6 },
  zoneTrendText:  { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },

  // Dark Horse
  darkHorseRow: { borderRadius: 14, overflow: 'hidden' },
  darkHorseGrad: {
    flexDirection: 'row', alignItems: 'center', padding: 14,
    borderWidth: 1, borderColor: 'rgba(153,51,255,0.12)', borderRadius: 14, gap: 12,
  },
  darkHorseLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  darkHorseRank: { fontSize: 11, fontWeight: '800', color: '#444', width: 20 },
  darkHorseInfo: { flex: 1 },
  darkHorseNameRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 3 },
  darkHorseName: { fontSize: 13, fontWeight: '700', color: '#EEE', flexShrink: 1 },
  risingChip: { backgroundColor: 'rgba(153,51,255,0.15)', borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2 },
  risingChipText: { fontSize: 11, fontWeight: '900', color: '#9933FF', letterSpacing: 0.5 },
  darkHorseDnaChip: { backgroundColor: 'rgba(0,188,212,0.15)', borderRadius: 5, paddingHorizontal: 5, paddingVertical: 2 },
  darkHorseDnaText: { fontSize: 11, fontWeight: '800', color: '#00BCD4' },
  darkHorseArea: { fontSize: 11, color: '#444' },
  darkHorseRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  darkHorseScore: { fontSize: 20, fontWeight: '900', color: '#9933FF' },
  darkHorseFooter: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 2, marginTop: 4 },
  darkHorseFooterText: { fontSize: 11, color: '#333', fontStyle: 'italic' },

  // Scene Planner
  plannerCard: {
    borderRadius: 20, padding: 20, borderWidth: 0.5,
    borderColor: 'rgba(155,89,182,0.3)', overflow: 'hidden', gap: 12,
  },
  plannerGlow: {
    position: 'absolute', top: -40, right: -40, width: 140, height: 140,
    borderRadius: 70, backgroundColor: 'rgba(123,47,190,0.18)',
  },
  plannerTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  plannerIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  plannerTitle: { fontSize: 18, fontWeight: '800', color: '#FFF', marginBottom: 4 },
  plannerDesc:  { fontSize: 13, color: '#9B89A8', lineHeight: 19 },
  plannerExamples: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  exampleChip: {
    backgroundColor: 'rgba(155,89,182,0.12)', borderWidth: 0.5,
    borderColor: 'rgba(155,89,182,0.3)', paddingHorizontal: 10,
    paddingVertical: 5, borderRadius: 10,
  },
  exampleText: { fontSize: 11, color: '#9B59B6', fontStyle: 'italic' },
  plannerCta:  { flexDirection: 'row', alignItems: 'center', gap: 6 },
  plannerCtaText: { fontSize: 13, fontWeight: '700', color: '#9B59B6' },

  // Scout Leaderboard
  scoutRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#0E0E1C', borderRadius: 12, padding: 12,
    borderWidth: 0.5, borderColor: '#1A1A2A',
  },
  scoutRank:   { fontSize: 11, fontWeight: '800', color: '#333', width: 22 },
  scoutAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  scoutInfo:   { flex: 1 },
  scoutName:   { fontSize: 13, fontWeight: '700', color: '#EEE', marginBottom: 2 },
  scoutMeta:   { fontSize: 11, color: '#444' },
  scoutClout:  { alignItems: 'flex-end' },
  scoutCloutNum:   { fontSize: 14, fontWeight: '900' },
  scoutCloutLabel: { fontSize: 11, color: '#444', fontWeight: '700', letterSpacing: 1 },
  leaderboardFooter: { paddingHorizontal: 2, paddingTop: 6 },
  leaderboardFooterText: { fontSize: 11, color: '#2A2A3E', fontStyle: 'italic' },

  // Scene Mode
  modeRow: { flexDirection: 'row', gap: 10 },
  modeCard: {
    flex: 1, backgroundColor: '#0E0E1A', borderRadius: 16,
    padding: 16, borderWidth: 0.5, borderColor: '#1E1E2E',
  },
  modeCardActive: { borderColor: 'rgba(255,51,102,0.4)', backgroundColor: 'rgba(255,51,102,0.06)' },
  modeEmoji: { fontSize: 24, marginBottom: 8 },
  modeTitle: { fontSize: 13, fontWeight: '800', color: '#8A8A99', marginBottom: 6 },
  modeDesc:  { fontSize: 11, color: '#8E8AA3', lineHeight: 16 },
  modeActivePill: {
    marginTop: 10, width: 20, height: 8, borderRadius: 4,
    backgroundColor: 'rgba(255,51,102,0.2)', alignItems: 'center', justifyContent: 'center',
  },
  modeActivePillDot: { width: 8, height: 4, borderRadius: 2, backgroundColor: '#FF3366' },
});
