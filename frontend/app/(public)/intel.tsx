/**
 * Intel Screen: VIIBE's scene intelligence hub (G8, Editorial Night).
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useVibeStore } from '../../src/store/vibeStore';
import VibePlusModal from '../../src/components/VibePlusModal';
import ErrorBoundary from '../../src/components/ErrorBoundary';
import VibeIntelCarousel from '../../src/components/VibeIntelCarousel';
import ScoutProfileSheet, { ScoutRef } from '../../src/components/ScoutProfileSheet';
import {
  DEMO_VENUES,
  DEMO_DARK_HORSES,
} from '../../src/data/demoData';
import { energyColor, energyStateFor, asEnergyState } from '../../src/theme/energy';
import { ed, edType, edRadius } from '../../src/theme/editorial';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// ─── Helpers ──────────────────────────────────────────────────────────────────

// The server's area pulse may still send the old words (electric, popping);
// asEnergyState maps electric to peak, and popping reads as lit.
function zoneColor(state: string) {
  if (state === 'popping') return energyColor('lit');
  return energyColor(asEnergyState(state));
}

const TIER: Record<string, { label: string; icon: string }> = {
  legend:  { label: 'Legend',  icon: 'trophy-outline' },
  icon:    { label: 'Icon',    icon: 'star-outline' },
  elite:   { label: 'Elite',   icon: 'flash-outline' },
  regular: { label: 'Scout',   icon: 'eye-outline' },
};
const tierOf = (t: string) => TIER[t] ?? TIER.regular;

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionLabel({ label, sub }: { label: string; sub?: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={edType.title}>{label}</Text>
      {sub && <Text style={[edType.caption, { marginTop: 3 }]}>{sub}</Text>}
    </View>
  );
}

function EmptyState({ icon, text, sub }: { icon: string; text: string; sub?: string }) {
  return (
    <View style={s.emptyWrap}>
      <Ionicons name={icon as any} size={26} color={ed.inkFaint} />
      <Text style={edType.label}>{text}</Text>
      {sub && <Text style={[edType.caption, { textAlign: 'center' }]}>{sub}</Text>}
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
      : <EmptyState icon="map-outline" text="Loading areas" />;
  }

  return (
    <View style={s.zonesGrid}>
      {zones.map((z, i) => {
        const col = zoneColor(z.state);
        return (
          // haptic: none (navigation)
          <TouchableOpacity
            key={z.area}
            style={s.zoneCard}
            onPress={() => onZonePress(z.area)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={`${z.area}, ${z.avg_score}, ${z.venue_count} venues${i === 0 ? ', hottest area' : ''}`}
          >
            <Text style={s.zoneKicker}>{i === 0 ? 'Hottest' : ' '}</Text>
            <Text style={[s.zoneScore, { color: col }]}>{z.avg_score}</Text>
            <View style={s.zoneBar}>
              <View style={[s.zoneBarFill, { width: `${z.avg_score}%` as any, backgroundColor: col }]} />
            </View>
            <Text style={s.zoneArea} numberOfLines={1}>{z.area}</Text>
            <Text style={edType.caption}>
              {z.venue_count} {z.venue_count === 1 ? 'venue' : 'venues'}{z.trending === 'rising' ? ' · rising' : ''}
            </Text>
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
    <View style={s.list}>
      {darkHorses.map((v: any, i: number) => {
        const score = Math.round(v.current_vibe_score);
        return (
          // haptic: none (navigation)
          <TouchableOpacity key={v.id} style={[s.row, i > 0 && s.rowLine]} onPress={() => onVenuePress(v.id)} activeOpacity={0.78}
            accessibilityRole="button" accessibilityLabel={`${v.name}, ${v.area}, ${score}, climbing`}>
            <Text style={s.rank}>{i + 1}</Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={edType.bodyStrong} numberOfLines={1}>{v.name}</Text>
              <Text style={edType.caption} numberOfLines={1}>
                {v.area} · <Text style={{ color: ed.success }}>climbing</Text>
                {v._dnaMatch !== null && v._dnaMatch >= 60 ? ` · ${v._dnaMatch}% your taste` : ''}
              </Text>
            </View>
            <Text style={[s.rowScore, { color: energyColor(energyStateFor(score)) }]}>{score}</Text>
            <Ionicons name="chevron-forward" size={16} color={ed.inkFaint} />
          </TouchableOpacity>
        );
      })}
      <Text style={[edType.caption, s.listFoot]}>Spotted early from the first readings. The crowd hasn't arrived yet.</Text>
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
      : <EmptyState icon="trophy-outline" text="Loading scouts" />;
  }

  return (
    <View style={s.list}>
      {scouts.map((scout, i) => {
        const tier = tierOf(scout.scout_status);
        const cityLabel = String(scout.city || '').charAt(0).toUpperCase() + String(scout.city || '').slice(1);
        return (
          // haptic: none (opens a sheet)
          <TouchableOpacity key={scout.username} style={[s.row, i > 0 && s.rowLine]} activeOpacity={0.8} accessibilityRole="button"
            accessibilityLabel={`Number ${i + 1}, ${scout.username}, ${tier.label}, ${scout.clout_points} clout`}
            onPress={() => onScoutPress({ user_id: scout.user_id, username: scout.username,
              clout_points: scout.clout_points, tier: scout.scout_status })}>
            <Text style={[s.rank, i === 0 && { color: ed.gold }]}>{i + 1}</Text>
            <View style={s.avatar}>
              <Ionicons name={tier.icon as any} size={16} color={i === 0 ? ed.gold : ed.inkSoft} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={edType.bodyStrong} numberOfLines={1}>{scout.username}</Text>
              <Text style={edType.caption} numberOfLines={1}>{tier.label} · {scout.ratings_count} readings · {cityLabel}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={s.clout}>{scout.clout_points.toLocaleString()}</Text>
              <Text style={edType.caption}>clout</Text>
            </View>
          </TouchableOpacity>
        );
      })}
      <Text style={[edType.caption, s.listFoot]}>Last 24 hours, real readings only. Tap a scout for their profile.</Text>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function IntelScreen() {
  const router   = useRouter();
  const isDemoMode  = useVibeStore(s => s.isDemoMode);
  const selectedCity = useVibeStore(s => s.selectedCity);
  const venues   = useVibeStore(s => s.venues);
  const vibeDNA     = useVibeStore(s => s.vibeDNA);

  const [showVibePlus, setShowVibePlus] = useState(false);
  const [scout, setScout] = useState<ScoutRef | null>(null);
  // Rooms with a real reading, for the insight cards (scouts live, anything in the demo).
  const [readRooms, setReadRooms] = useState<any[]>([]);

  const city = (selectedCity as string) ?? 'lagos';
  const cityName = city.charAt(0).toUpperCase() + city.slice(1);

  useEffect(() => {
    if (isDemoMode) { setReadRooms(require('../../src/data/demoData').DEMO_TRENDING.venues); return; }
    fetch(`${API_URL}/api/trending/${city}`)
      .then((r) => r.json())
      .then((d) => setReadRooms((d?.venues ?? []).filter((t: any) =>
        t.venue?.energy_source === 'scouts' && (t.venue?.current_vibe_score ?? 0) > 0)))
      .catch(() => setReadRooms([]));
  }, [city, isDemoMode]);

  const goVenue = (id: string) => {
    // haptic: none (navigation). Existing call kept for the helper pass to remove.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/venue/${id}`);
  };

  return (
    <SafeAreaView style={s.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
        {/* Header */}
        <View style={s.header}>
          <Text style={edType.kicker}>{cityName} · scene intelligence</Text>
          <Text style={[edType.hero, { marginTop: 6 }]}>Intel</Text>
          <Text style={[edType.body, { marginTop: 6 }]}>Which areas are alive, what is climbing, and who is reading it.</Text>
        </View>

        {/* City zones */}
        <View style={s.section}>
          <SectionLabel label="City zones" sub="Which neighbourhoods are alive right now" />
          <ErrorBoundary label="CityZones">
            <CityZones
              city={city}
              isDemoMode={isDemoMode}
              onZonePress={(area) => {
                // haptic: none (navigation). Existing call kept for the helper pass to remove.
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                // Navigate to explore, filter by area; for now just go home
                router.push('/');
              }}
            />
          </ErrorBoundary>
        </View>

        {/* The night so far (moved from Tonight) */}
        {readRooms.length > 0 ? (
          <View style={s.section}>
            <SectionLabel label="The night so far" sub="What the readings say" />
            <ErrorBoundary label="VibeIntelCarousel">
              <VibeIntelCarousel venues={readRooms} city={city} isWeekend={[5, 6].includes(new Date().getDay())} />
            </ErrorBoundary>
          </View>
        ) : null}

        {/* Dark horse */}
        <View style={s.section}>
          <SectionLabel label="Dark horses" sub="Heating up before the crowd arrives" />
          <ErrorBoundary label="DarkHorse">
            <DarkHorse venues={venues} isDemoMode={isDemoMode} onVenuePress={goVenue} vibeDNA={vibeDNA} />
          </ErrorBoundary>
        </View>

        {/* Scout leaderboard */}
        <View style={s.section}>
          <SectionLabel label="Scout leaderboard" sub="Most active scouts in your city, last 24 hours" />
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
  container: { flex: 1, backgroundColor: ed.bg },
  scroll:  { paddingTop: 16 },
  header:  { paddingHorizontal: 20, marginBottom: 28 },
  section: { paddingHorizontal: 20, marginBottom: 32 },

  emptyWrap: { alignItems: 'center', paddingVertical: 24, gap: 6, backgroundColor: ed.surface, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, paddingHorizontal: 20 },

  // City zones
  zonesGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  zoneCard: {
    width: '48%', borderRadius: edRadius.md, padding: 14, minHeight: 118,
    backgroundColor: ed.surface, borderWidth: 1, borderColor: ed.line,
  },
  zoneKicker: { fontSize: 11, fontWeight: '700', color: ed.gold, marginBottom: 4 },
  zoneScore: { fontSize: 30, lineHeight: 34, fontWeight: '700', letterSpacing: -0.8 },
  zoneBar: { height: 3, borderRadius: 2, overflow: 'hidden', marginVertical: 8, backgroundColor: ed.line },
  zoneBarFill: { height: 3, borderRadius: 2 },
  zoneArea:  { ...edType.label, fontSize: 14 },

  // Lists (dark horses, scouts)
  list: { backgroundColor: ed.surface, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 60 },
  rowLine: { borderTopWidth: 1, borderTopColor: ed.line },
  rank: { fontSize: 16, fontWeight: '700', color: ed.inkSoft, width: 18 },
  rowScore: { fontSize: 22, fontWeight: '700' },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: ed.raised, alignItems: 'center', justifyContent: 'center' },
  clout: { fontSize: 16, fontWeight: '700', color: ed.ink },
  listFoot: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: ed.line },
});
