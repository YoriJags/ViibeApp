/**
 * VibeTapCard: a scout's bolt-tap record (G8, Editorial Night).
 *
 * Shows:
 *   - Tonight: taps per venue
 *   - All time: total taps + top venue
 *   - 7-night history
 *
 * The expand button opens the full contribution view.
 */
import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator, ScrollView,
  TouchableOpacity, Modal, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useVibeStore } from '../store/vibeStore';
import { ed, edType, edRadius } from '../theme/editorial';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface TonightVenue {
  venue_id: string;
  venue_name: string;
  venue_area: string;
  tap_count: number;
}

interface TapHistoryData {
  tonight: { total_taps: number; venues: TonightVenue[] };
  all_time: { total_taps: number; top_venue: { venue_name: string; tap_count: number } | null; venues_tapped: number };
  history: { date: string; total_taps: number; venue_count: number }[];
}

// The demo night: VibeDemo is at Quilox tonight (crew card), and Escape is
// the top spot of the year (Your year), so the numbers tell one story.
const dayIso = (back: number) => new Date(Date.now() - back * 86400000).toISOString().slice(0, 10);
const DEMO_DATA: TapHistoryData = {
  tonight: {
    total_taps: 17,
    venues: [
      { venue_id: 'demo_venue_quilox', venue_name: 'Quilox Nightclub', venue_area: 'Victoria Island', tap_count: 9 },
      { venue_id: 'demo_venue_escape', venue_name: 'Escape Nightclub', venue_area: 'Victoria Island', tap_count: 5 },
      { venue_id: 'demo_venue_rave',   venue_name: 'Night Shift Rave', venue_area: 'Oniru',           tap_count: 3 },
    ],
  },
  all_time: {
    total_taps: 312,
    top_venue: { venue_name: 'Escape Nightclub', tap_count: 134 },
    venues_tapped: 11,
  },
  history: [17, 24, 8, 31, 0, 19, 12].map((t, i) => ({ date: dayIso(i), total_taps: t, venue_count: t ? Math.max(1, Math.round(t / 7)) : 0 })),
};

interface Props {
  isDemoMode?: boolean;
}

// ── 7-night bars ────────────────────────────────────────────────────────────
function SparkRow({ history, big = false }: { history: TapHistoryData['history']; big?: boolean }) {
  const spark = history.slice(0, 7).reverse();
  const sparkMax = Math.max(...spark.map(d => d.total_taps), 1);
  return (
    <View style={[sparkSt.row, big && { height: 96 }]}>
      {spark.map((day, i) => {
        const pct = day.total_taps / sparkMax;
        const isToday = i === spark.length - 1;
        return (
          <View key={day.date} style={sparkSt.col}>
            {big && <Text style={[sparkSt.count, isToday && { color: ed.ink }]}>{day.total_taps}</Text>}
            <View style={sparkSt.barWrap}>
              <View style={[
                sparkSt.bar,
                {
                  height: `${Math.max(pct * 100, 4)}%` as any,
                  backgroundColor: isToday ? ed.gold : day.total_taps > 0 ? ed.lineStrong : ed.line,
                },
              ]} />
            </View>
            <Text style={[sparkSt.label, isToday && { color: ed.ink }]}>
              {isToday ? 'Now' : new Date(day.date + 'T12:00:00Z').toLocaleDateString('en', { weekday: 'narrow' })}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const sparkSt = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 56, marginBottom: 12 },
  col: { flex: 1, alignItems: 'center', height: '100%' },
  barWrap: { flex: 1, justifyContent: 'flex-end', width: '100%' },
  bar: { width: '100%', borderRadius: 3, minHeight: 3 },
  label: { fontSize: 11, color: ed.inkFaint, fontWeight: '600', marginTop: 4 },
  count: { fontSize: 11, color: ed.inkFaint, fontWeight: '700', marginBottom: 2 },
});

// ── Tonight by venue ────────────────────────────────────────────────────────
function VenueRows({ venues, totalTaps }: { venues: TonightVenue[]; totalTaps: number }) {
  return (
    <View style={{ gap: 10 }}>
      {venues.map((v) => {
        const share = totalTaps > 0 ? v.tap_count / totalTaps : 0;
        return (
          <View key={v.venue_id}>
            <View style={rowSt.top}>
              <Text style={rowSt.name} numberOfLines={1}>{v.venue_name}</Text>
              <Text style={rowSt.num}>{v.tap_count}</Text>
            </View>
            <View style={rowSt.track}>
              <View style={[rowSt.fill, { width: `${share * 100}%` as any }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const rowSt = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 5 },
  name: { ...edType.label, flex: 1 },
  num: { fontSize: 15, fontWeight: '700', color: ed.ink },
  track: { height: 3, borderRadius: 2, backgroundColor: ed.line, overflow: 'hidden' },
  fill: { height: 3, borderRadius: 2, backgroundColor: ed.inkSoft },
});

// ── Main ────────────────────────────────────────────────────────────────────
export default function VibeTapCard({ isDemoMode }: Props) {
  const getAuthHeaders = useVibeStore(s => s.getAuthHeaders);
  const [data, setData] = useState<TapHistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (isDemoMode) { setData(DEMO_DATA); setLoading(false); return; }
    fetch(`${API_URL}/api/me/tap-history`, { headers: getAuthHeaders() })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [isDemoMode]);

  if (loading) {
    return (
      <View style={[styles.container, styles.loading]}>
        <ActivityIndicator size="small" color={ed.inkSoft} />
        <Text style={edType.caption}>Loading your taps</Text>
      </View>
    );
  }

  if (!data) return null;

  return (
    <>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={edType.kicker}>Viibe taps</Text>
            <Text style={styles.allTime}>{data.all_time.total_taps.toLocaleString()} <Text style={edType.caption}>all time</Text></Text>
          </View>
          {/* haptic: none (opens a view) */}
          <TouchableOpacity style={styles.expandBtn} onPress={() => setFullscreen(true)}
            accessibilityRole="button" accessibilityLabel="Open your tap history">
            <Ionicons name="expand-outline" size={18} color={ed.inkSoft} />
          </TouchableOpacity>
        </View>

        <SparkRow history={data.history} />

        {data.tonight.total_taps > 0 && (
          <>
            <View style={styles.divider} />
            <Text style={styles.subhead}>Tonight · {data.tonight.total_taps} taps</Text>
            <VenueRows venues={data.tonight.venues} totalTaps={data.tonight.total_taps} />
          </>
        )}

        <View style={styles.divider} />
        <Text style={edType.caption}>
          {data.all_time.venues_tapped} venues
          {data.all_time.top_venue ? ` · most at ${data.all_time.top_venue.venue_name} (${data.all_time.top_venue.tap_count})` : ''}
        </Text>
      </View>

      {/* ── Full view ─────────────────────────────────────────────────────── */}
      <Modal visible={fullscreen} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={() => setFullscreen(false)}>
        <View style={fs.container}>
          <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
          <SafeAreaView style={{ flex: 1 }}>
            <View style={fs.header}>
              <Text style={fs.title}>Viibe taps</Text>
              <TouchableOpacity style={fs.closeBtn} onPress={() => setFullscreen(false)}
                accessibilityRole="button" accessibilityLabel="Close">
                <Ionicons name="close" size={20} color={ed.ink} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={fs.content} showsVerticalScrollIndicator={false}>
              <View style={fs.heroRow}>
                {[
                  { n: data.all_time.total_taps.toLocaleString(), l: 'Total bolts' },
                  { n: String(data.all_time.venues_tapped), l: 'Venues' },
                  { n: String(data.tonight.total_taps), l: 'Tonight' },
                ].map((h) => (
                  <View key={h.l} style={fs.heroCard}>
                    <Text style={fs.heroNum}>{h.n}</Text>
                    <Text style={edType.caption}>{h.l}</Text>
                  </View>
                ))}
              </View>

              <View style={fs.section}>
                <Text style={fs.sectionLabel}>Last 7 nights</Text>
                <SparkRow history={data.history} big />
              </View>

              {data.tonight.total_taps > 0 && (
                <View style={fs.section}>
                  <Text style={fs.sectionLabel}>Tonight · {data.tonight.total_taps} bolts</Text>
                  <VenueRows venues={data.tonight.venues} totalTaps={data.tonight.total_taps} />
                </View>
              )}

              {data.all_time.top_venue && (
                <View style={fs.section}>
                  <Text style={fs.sectionLabel}>Your spot</Text>
                  <View style={fs.card}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={edType.bodyStrong}>{data.all_time.top_venue.venue_name}</Text>
                      <Text style={edType.caption}>Your most bolted venue</Text>
                    </View>
                    <Text style={fs.heroNum}>{data.all_time.top_venue.tap_count}</Text>
                  </View>
                </View>
              )}

              <View style={[fs.section, fs.card, { flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}>
                <Text style={edType.label}>How your bolts work</Text>
                <Text style={edType.caption}>Every tap adds to the venue's pulse.</Text>
                <Text style={edType.caption}>Tapping faster gives your signal more weight.</Text>
                <Text style={edType.caption}>1 in 10 is a critical hit, 1 in 50 a surge, 1 in 200 a decisive voice.</Text>
              </View>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: ed.surface, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, padding: 16, marginHorizontal: 16, marginTop: 12 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  allTime: { fontSize: 20, lineHeight: 26, fontWeight: '700', color: ed.ink, marginTop: 2 },
  expandBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginTop: -8, marginRight: -10 },
  divider: { height: 1, backgroundColor: ed.line, marginVertical: 12 },
  subhead: { ...edType.label, color: ed.inkSoft, marginBottom: 10 },
});

const fs = StyleSheet.create({
  container: { flex: 1, backgroundColor: ed.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 8 },
  title: { ...edType.title },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: ed.raised, justifyContent: 'center', alignItems: 'center' },
  content: { paddingBottom: 48 },
  heroRow: { flexDirection: 'row', marginHorizontal: 20, marginVertical: 16, gap: 10 },
  heroCard: { flex: 1, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface, padding: 14, gap: 2 },
  heroNum: { fontSize: 24, lineHeight: 28, fontWeight: '700', color: ed.ink },
  section: { marginHorizontal: 20, marginBottom: 24 },
  sectionLabel: { ...edType.label, color: ed.inkSoft, marginBottom: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: ed.surface, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, padding: 16 },
});
