/**
 * Tonight: where to go, ranked (screen plan G1, PLAN.md).
 *
 *   Header      the city's reading in one line; LIVE only when scouts read it
 *   Legend      the six energy states in one line; "What these mean" opens the guide
 *   Ranked      the Viibe Exchange: rooms with a real reading, best first
 *   Sponsored   Pulse Drop venues, labelled as paid, with Rate
 *   Links       top scouts and the city's areas live on Intel now
 *
 * In live mode a room is ranked only when scouts produced its score. A quiet
 * night says so instead of ranking zeros.
 */
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useVibeStore } from '../../src/store/vibeStore';
import EnergyLevelGuide from '../../src/components/EnergyLevelGuide';
import VibeMarket, { VibeMarketVenue } from '../../src/components/VibeMarket';
import TrendingShelves from '../../src/components/afterglow/TrendingShelves';
import { ed, edType, edRadius } from '../../src/theme/editorial';
import { ENERGY_COLORS, ENERGY_LABELS, ENERGY_ORDER, energyStateFor, asEnergyState } from '../../src/theme/energy';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface TrendingVenue {
  venue: {
    id: string; name: string; area: string; current_vibe_score: number;
    coordinates: { lat: number; lng: number }; spotlight_until?: string; energy_source?: string;
    venue_type?: string;
  };
  rank: number;
  trending_score: number;
  energy_percent: number;
  check_in_velocity: number;
  scout_count: number;
  trend: 'up' | 'down' | 'stable';
  last_rating: string | null;
}

interface TrendingData {
  city: string;
  venues: TrendingVenue[];
  sponsored?: TrendingVenue[];
  last_updated: string;
}

function timeAgo(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`;
}

export default function TonightScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { selectedCity, isDemoMode, cityEnergy } = useVibeStore();
  const [data, setData] = useState<TrendingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const cityName = selectedCity.charAt(0).toUpperCase() + selectedCity.slice(1);

  const fetchData = async () => {
    if (isDemoMode) {
      const { DEMO_TRENDING } = require('../../src/data/demoData');
      setData(DEMO_TRENDING);
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/trending/${selectedCity}`);
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { setLoading(true); fetchData(); }, [selectedCity, isDemoMode]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [selectedCity, isDemoMode]);

  // A score counts only when it came from a reading: scouts live, anything in the demo.
  const read = (t: TrendingVenue) => (t.venue.current_vibe_score ?? t.energy_percent) > 0
    && (isDemoMode || t.venue.energy_source === 'scouts');

  const ranked = useMemo((): VibeMarketVenue[] => (data?.venues || []).filter(read).map((item) => ({
    id: item.venue.id,
    name: item.venue.name,
    area: item.venue.area,
    current_vibe_score: item.venue.current_vibe_score ?? item.energy_percent,
    vibe_velocity: item.trend === 'up' ? 'heating_up' : item.trend === 'down' ? 'cooling_down' : 'stable',
    signal_count: item.scout_count,
    is_featured: !!(item.venue.spotlight_until && new Date(item.venue.spotlight_until) > new Date()),
    venue_type: item.venue.venue_type,
  })), [data, isDemoMode]);

  const sponsored = data?.sponsored || [];

  // The city line: the demo's reading, or the live one only when scouts made it.
  const city = isDemoMode
    ? (() => { const p = require('../../src/data/demoData').DEMO_CITY_PULSE; return { score: p.energy_score, state: asEnergyState(p.energy_label) }; })()
    : cityEnergy?.energy_source === 'scouts' && cityEnergy.energy_score > 0
      ? { score: Math.round(cityEnergy.energy_score), state: asEnergyState(cityEnergy.energy_label) }
      : null;

  if (loading) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={ed.inkSoft} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ed.inkSoft} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.gutter}>
          <View style={styles.headTop}>
            <Text style={edType.kicker}>TONIGHT · {cityName.toUpperCase()}</Text>
            {city && (isDemoMode || ranked.length > 0) ? (
              <View style={styles.live}><View style={styles.liveDot} /><Text style={styles.liveText}>{isDemoMode ? 'DEMO' : 'LIVE'}</Text></View>
            ) : null}
          </View>
          <Text style={[edType.hero, { marginTop: 6 }]}>Where to go</Text>
          <Text style={[edType.body, { marginTop: 6 }]}>
            {city
              ? <>{cityName} is <Text style={{ color: ENERGY_COLORS[city.state], fontWeight: '700' }}>{ENERGY_LABELS[city.state].charAt(0) + ENERGY_LABELS[city.state].slice(1).toLowerCase()} · {city.score}</Text>. Ranked by what scouts in the room are reading.</>
              : 'No rooms read yet tonight. The first readings show up here, ranked.'}
          </Text>
          {data?.last_updated && ranked.length > 0 ? (
            <Text style={[edType.caption, { marginTop: 4 }]}>Updated {timeAgo(data.last_updated)}</Text>
          ) : null}
        </View>

        {/* Legend */}
        <View style={[styles.gutter, styles.legend]}>
          {ENERGY_ORDER.map((s) => (
            <View key={s} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: ENERGY_COLORS[s] }]} />
              <Text style={styles.legendText}>{ENERGY_LABELS[s].charAt(0) + ENERGY_LABELS[s].slice(1).toLowerCase()}</Text>
            </View>
          ))}
        </View>
        <Text style={[edType.label, styles.gutter, { color: ed.inkFaint, marginTop: 6 }]} onPress={() => setShowGuide(!showGuide)}
          accessibilityRole="button">
          {showGuide ? 'Hide' : 'What these mean'}
        </Text>
        {showGuide ? <View style={{ marginTop: 8 }}><EnergyLevelGuide /></View> : null}

        {/* Ranked */}
        {failed && !isDemoMode ? (
          <View style={[styles.gutter, styles.empty]}>
            <Ionicons name="cloud-offline-outline" size={28} color={ed.inkFaint} />
            <Text style={[edType.bodyStrong, { marginTop: 10 }]}>Couldn't reach VIIBE</Text>
            <Text style={[edType.caption, { marginTop: 4 }]}>Pull down to try again.</Text>
          </View>
        ) : ranked.length > 0 ? (
          <View style={{ marginTop: 24 }}>
            <VibeMarket
              venues={ranked}
              cityName={cityName}
              cityScore={city?.score ?? 0}
              cityLabel={city ? ENERGY_LABELS[city.state] : 'QUIET'}
              onVenuePress={(id) => router.push(`/venue/${id}`)}
            />
          </View>
        ) : (
          <View style={[styles.gutter, styles.empty]}>
            <Ionicons name="moon-outline" size={28} color={ed.inkFaint} />
            <Text style={[edType.bodyStrong, { marginTop: 10 }]}>Nothing ranked yet</Text>
            <Text style={[edType.caption, { marginTop: 4, textAlign: 'center' }]}>
              Rooms appear here the moment scouts inside them read the energy.
            </Text>
          </View>
        )}

        {/* Last week's events, by the verdicts of people who were inside. Nothing when there are none. */}
        <TrendingShelves city={selectedCity} />

        {/* Sponsored */}
        {sponsored.length > 0 ? (
          <View style={[styles.gutter, { marginTop: 28 }]}>
            <View style={styles.sponsoredHead}>
              <Text style={edType.title}>Pulse Drop</Text>
              <Text style={[edType.kicker, { color: ed.gold }]}>SPONSORED</Text>
            </View>
            <Text style={[edType.caption, { marginBottom: 10 }]}>Venues paying for attention tonight. 2× clout for a reading inside.</Text>
            {sponsored.map((item) => {
              const has = read(item);
              const st = energyStateFor(item.venue.current_vibe_score ?? item.energy_percent);
              return (
                <TouchableOpacity key={item.venue.id} style={styles.sponsored} activeOpacity={0.85}
                  onPress={() => router.push(`/venue/${item.venue.id}`)} accessibilityRole="button">
                  <View style={{ flex: 1 }}>
                    <Text style={edType.bodyStrong} numberOfLines={1}>{item.venue.name}</Text>
                    <Text style={edType.caption} numberOfLines={1}>{item.venue.area}</Text>
                  </View>
                  {has ? (
                    <Text style={[styles.sponsoredScore, { color: ENERGY_COLORS[st] }]}>{Math.round(item.venue.current_vibe_score ?? item.energy_percent)}</Text>
                  ) : <Text style={edType.caption}>No reading yet</Text>}
                  <TouchableOpacity style={styles.rate} onPress={() => router.push(`/venue/${item.venue.id}?openRateModal=true`)}
                    accessibilityRole="button" accessibilityLabel={`Rate ${item.venue.name}`}>
                    <Text style={styles.rateText}>Rate</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}

        {/* Links */}
        <View style={[styles.gutter, { marginTop: 28 }]}>
          <TouchableOpacity style={styles.link} onPress={() => router.push('/(public)/intel')} accessibilityRole="button">
            <Ionicons name="trophy-outline" size={18} color={ed.inkSoft} />
            <View style={{ flex: 1 }}>
              <Text style={edType.bodyStrong}>Top scouts and the city's areas</Text>
              <Text style={edType.caption}>On Intel</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ed.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  gutter: { paddingHorizontal: 20 },
  headTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 26, borderRadius: edRadius.pill, backgroundColor: ed.raised },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: ed.success },
  liveText: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, color: ed.ink },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 18 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 12, color: ed.inkSoft },
  empty: { alignItems: 'center', paddingVertical: 48 },
  sponsoredHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sponsored: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 10,
    borderRadius: edRadius.md, backgroundColor: ed.surface, borderWidth: 1, borderColor: 'rgba(255,190,59,0.35)',
  },
  sponsoredScore: { fontSize: 24, fontWeight: '700' },
  rate: { paddingHorizontal: 16, height: 44, borderRadius: edRadius.pill, backgroundColor: ed.gold, justifyContent: 'center' },
  rateText: { fontSize: 13, fontWeight: '700', color: ed.bg },
  link: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16,
    borderRadius: edRadius.md, backgroundColor: ed.surface, borderWidth: 1, borderColor: ed.line,
  },
});
