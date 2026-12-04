/**
 * CityEnergyBar — Compact city heartbeat bar for the home screen.
 * Shows: city name · live score · trend · 30-min sparkline · scout/venue counts.
 * Tap expands to fullscreen city energy dashboard.
 * Updates via Socket.IO city_energy_update event (handled in vibeStore).
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Animated, TouchableOpacity,
  Modal, StatusBar, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ed } from '../theme/editorial';
import { Ionicons } from '@expo/vector-icons';
import { CityEnergyData } from '../store/vibeStore';
import { ENERGY_COLORS, ENERGY_LABELS, ENERGY_ORDER } from '../theme/energy';

const LABEL_COLORS: Record<string, string> = Object.fromEntries(
  ENERGY_ORDER.map((k) => [ENERGY_LABELS[k], ENERGY_COLORS[k]]),
);

const TREND_ICON: Record<string, string> = {
  heating_up:   '↑',
  cooling_down: '↓',
  stable:       '→',
};

const TREND_LABEL: Record<string, string> = {
  heating_up:   'heating up',
  cooling_down: 'cooling down',
  stable:       'stable',
};

const TREND_COLOR: Record<string, string> = {
  heating_up:   '#00E676',
  cooling_down: '#FF5252',
  stable:       '#9933FF',
};

interface CityEnergyBarProps {
  pulse: CityEnergyData;
  onPress?: () => void;
}

// ── Spark bars shared ──────────────────────────────────────────────────────────
function Sparkline({ sparkline, color, big = false }: { sparkline: number[]; color: string; big?: boolean }) {
  const maxSpark = Math.max(...sparkline, 1);
  return (
    <View style={[sparkSt.wrap, big && { height: 56, gap: 4 }]}>
      {sparkline.map((val, i) => (
        <View
          key={i}
          style={[
            sparkSt.bar,
            big && { width: 10, borderRadius: 4 },
            {
              height: Math.max(3, (val / maxSpark) * (big ? 56 : 28)),
              backgroundColor: i === sparkline.length - 1 ? color : `${color}60`,
            },
          ]}
        />
      ))}
    </View>
  );
}

const sparkSt = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 32 },
  bar: { width: 6, borderRadius: 3 },
});

// ── Main component ─────────────────────────────────────────────────────────────
export default function CityEnergyBar({ pulse, onPress }: CityEnergyBarProps) {
  const pulseAnim    = useRef(new Animated.Value(0.7)).current;
  const dotAnim      = useRef(new Animated.Value(1)).current;
  const scoutsScale  = useRef(new Animated.Value(1)).current;
  const venuesScale  = useRef(new Animated.Value(1)).current;
  const [fullscreen, setFullscreen] = useState(false);

  const color = LABEL_COLORS[pulse.energy_label] ?? LABEL_COLORS.CHILL;
  // Demo energy is labelled wherever it shows. See backend services/synthetic.py.
  const isDemo = pulse.energy_source === 'demo';
  const flow = (pulse as any).flow as
    | { arrivals: number; departures: number; direction: string; window_minutes: number }
    | undefined;
  const flowLine = !flow ? null
    : flow.direction === 'filling' ? `Filling up: ${flow.arrivals} arrived in ${flow.window_minutes} min`
    : flow.direction === 'emptying' ? `Emptying out: ${flow.departures} left in ${flow.window_minutes} min`
    : flow.direction === 'steady' ? `Steady: ${flow.arrivals} in, ${flow.departures} out`
    : null;
  const trendColor = TREND_COLOR[pulse.trend] ?? '#9933FF';

  useEffect(() => {
    if (pulse.energy_score >= 65) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 0.7, duration: 800, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [pulse.energy_score]);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(dotAnim, { toValue: 0.2, duration: 900, useNativeDriver: true }),
        Animated.timing(dotAnim, { toValue: 1,   duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    Animated.sequence([
      Animated.timing(scoutsScale, { toValue: 1.15, duration: 150, useNativeDriver: true }),
      Animated.timing(scoutsScale, { toValue: 1,    duration: 150, useNativeDriver: true }),
    ]).start();
  }, [pulse.active_scouts]);

  useEffect(() => {
    Animated.sequence([
      Animated.timing(venuesScale, { toValue: 1.15, duration: 150, useNativeDriver: true }),
      Animated.timing(venuesScale, { toValue: 1,    duration: 150, useNativeDriver: true }),
    ]).start();
  }, [pulse.hot_venues]);

  const cityName   = pulse.city.charAt(0).toUpperCase() + pulse.city.slice(1);
  const sparkline  = pulse.sparkline ?? [];

  const handlePress = () => {
    setFullscreen(true);
    onPress?.();
  };

  return (
    <>
      <TouchableOpacity activeOpacity={0.85} onPress={handlePress} style={styles.wrapper}>
        <View style={[styles.card, { backgroundColor: ed.raised, borderColor: 'transparent' }]}>
          {/* Left: city + score */}
          <View style={styles.left}>
            <Text style={styles.cityName}>{cityName}</Text>
            <View style={styles.scoreRow}>
              <Animated.Text style={[styles.score, { color, opacity: pulseAnim }]}>
                {pulse.energy_score}
              </Animated.Text>
              <Text style={[styles.label, { color }]}>
                {pulse.energy_label}
              </Text>
              <Text style={[styles.trend, { color }]}>
                {TREND_ICON[pulse.trend]} {TREND_LABEL[pulse.trend]}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Animated.Text style={[styles.sub, { transform: [{ scale: scoutsScale }] }]}>
                {pulse.active_scouts}
              </Animated.Text>
              <Text style={styles.sub}>{' scouts · '}</Text>
              <Animated.Text style={[styles.sub, { transform: [{ scale: venuesScale }] }]}>
                {pulse.hot_venues ?? 0}
              </Animated.Text>
              <Text style={styles.sub}>{' venues lit'}</Text>
            </View>
            {/* Crowd flow from auto check-in: heading out or heading home.
                Shown only when there is enough movement to say which. */}
            {!!flowLine && <Text style={styles.sub}>{flowLine}</Text>}
          </View>

          {/* Right: sparkline + expand hint */}
          <View style={styles.right}>
            <Sparkline sparkline={sparkline} color={color} />
            <View style={styles.rightBottom}>
              <Text style={styles.sparkLabel}>30 min</Text>
              <Ionicons name="expand-outline" size={16} color={ed.inkFaint} />
            </View>
          </View>
        </View>
      </TouchableOpacity>

      {/* ── Fullscreen Modal ──────────────────────────────────────────────────── */}
      <Modal visible={fullscreen} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={() => setFullscreen(false)}>
        <View style={fs.container}>
          <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
          <SafeAreaView style={{ flex: 1 }}>
            {/* Header */}
            <View style={fs.header}>
              <View style={fs.headerLeft}>
                <Animated.View style={[fs.liveDot, { backgroundColor: color, opacity: dotAnim }]} />
                <Text style={fs.title}>CITY ENERGY</Text>
                <Text style={[fs.cityChip, { color }]}>{cityName}</Text>
              </View>
              <TouchableOpacity style={fs.closeBtn} onPress={() => setFullscreen(false)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                <Ionicons name="close" size={22} color={ed.ink} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={fs.content} showsVerticalScrollIndicator={false}>
              {/* Big score hero */}
              <View style={[fs.heroCard, { backgroundColor: ed.surface, borderColor: 'transparent' }]}>
                <View style={fs.heroLeft}>
                  <Animated.Text style={[fs.heroScore, { color, opacity: pulseAnim }]}>
                    {pulse.energy_score}
                  </Animated.Text>
                  <Text style={[fs.heroLabel, { color }]}>
                    {pulse.energy_label}
                  </Text>
                </View>
                <View style={fs.heroRight}>
                  <View style={[fs.trendChip, { backgroundColor: trendColor + '18', borderColor: trendColor + '40' }]}>
                    <Text style={[fs.trendIcon, { color: trendColor }]}>{TREND_ICON[pulse.trend]}</Text>
                    <Text style={[fs.trendLabel, { color: trendColor }]}>{TREND_LABEL[pulse.trend]}</Text>
                  </View>
                  <Sparkline sparkline={sparkline} color={color} big />
                  <Text style={fs.sparkLabel}>30 min activity</Text>
                </View>
              </View>

              {/* Stat grid */}
              <View style={fs.statsGrid}>
                <View style={[fs.statCard, { borderColor: 'transparent', backgroundColor: ed.surface }]}>
                  <Ionicons name="people-outline" size={18} color={ed.inkSoft} />
                  <Text style={[fs.statNum, { color: ed.ink }]}>{pulse.active_scouts}</Text>
                  <Text style={fs.statLabel}>ACTIVE SCOUTS</Text>
                </View>
                <View style={[fs.statCard, { borderColor: 'transparent', backgroundColor: ed.surface }]}>
                  <Ionicons name="flame-outline" size={18} color={ed.inkSoft} />
                  <Text style={[fs.statNum, { color: ed.ink }]}>{pulse.hot_venues ?? 0}</Text>
                  <Text style={fs.statLabel}>VENUES LIT</Text>
                </View>
                <View style={[fs.statCard, { borderColor: color + '40' }]}>
                  <Ionicons name="flash" size={18} color={color} />
                  <Text style={[fs.statNum, { color }]}>{pulse.energy_score}</Text>
                  <Text style={fs.statLabel}>CITY SCORE</Text>
                </View>
              </View>

              {/* Spark history — larger */}
              <View style={fs.section}>
                <View style={fs.sectionHeaderRow}>
                  <Text style={fs.sectionLabel}>30-MINUTE PULSE</Text>
                  <Text style={fs.sectionSub}>Real-time activity feed</Text>
                </View>
                <View style={fs.bigSparkWrap}>
                  <Sparkline sparkline={sparkline} color={color} big />
                </View>
              </View>

              {/* City mood description */}
              <View style={fs.moodCard}>
                <View style={[fs.moodDot, { backgroundColor: color }]} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[fs.moodTitle, { color }]}>
                    {pulse.energy_label === 'PEAK'    ? 'Lagos is PEAKING right now' :
                     pulse.energy_label === 'LIT'     ? 'The city is fully lit tonight' :
                     pulse.energy_label === 'WARMING' ? 'The scene is warming up' :
                     pulse.energy_label === 'CHILL'   ? 'Chill night, select spots active' :
                     'Quiet right now, early hours'}
                  </Text>
                  <Text style={fs.moodDesc}>
                    {pulse.trend === 'heating_up'   ? 'Scouts are pouring in, energy is climbing fast.' :
                     pulse.trend === 'cooling_down' ? 'Activity slowing. Peak may have passed for tonight.' :
                     'Steady crowd. Consistent energy across the city.'}
                  </Text>
                </View>
              </View>

              <View style={fs.footer}>
                <Animated.View style={[fs.footerDot, { backgroundColor: color, opacity: dotAnim }]} />
                <Text style={fs.footerText}>LIVE · Updates every 30s via VIIBE scouts on ground</Text>
              </View>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginHorizontal: 16, marginBottom: 12 },
  card: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  left: { flex: 1, gap: 3 },
  cityName: { fontSize: 11, fontWeight: '700', color: '#8F889E', letterSpacing: 0 },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  score: { fontSize: 32, fontWeight: '700', letterSpacing: -1 },
  label: { fontSize: 13, fontWeight: '700', letterSpacing: 0 },
  trend: { fontSize: 11, fontWeight: '600', opacity: 0.8 },
  sub: { fontSize: 11, color: '#8F889E', letterSpacing: 0 },
  right: { alignItems: 'flex-end', gap: 4 },
  rightBottom: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sparkLabel: { fontSize: 11, color: '#8F889E', letterSpacing: 0 },
});

const fs = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A090D' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDot: { width: 8, height: 8, borderRadius: 4 },
  title: { fontSize: 13, fontWeight: '700', color: '#FFF', letterSpacing: 0 },
  cityChip: { fontSize: 11, fontWeight: '700', letterSpacing: 0, backgroundColor: '#1D1A23', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  closeBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  content: { paddingBottom: 48 },
  heroCard: { flexDirection: 'row', alignItems: 'center', margin: 16, borderRadius: 20, borderWidth: 1, padding: 20, gap: 16 },
  heroLeft: { gap: 4 },
  heroScore: { fontSize: 64, fontWeight: '700', letterSpacing: -3, lineHeight: 66 },
  heroLabel: { fontSize: 20, fontWeight: '700', letterSpacing: 0 },
  heroRight: { flex: 1, alignItems: 'flex-end', gap: 8 },
  trendChip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  trendIcon: { fontSize: 14, fontWeight: '700' },
  trendLabel: { fontSize: 11, fontWeight: '700' },
  sparkLabel: { fontSize: 11, color: '#8F889E', letterSpacing: 0 },
  statsGrid: { flexDirection: 'row', marginHorizontal: 16, gap: 10, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 16, borderWidth: 1, padding: 14, alignItems: 'center', gap: 6 },
  statNum: { fontSize: 26, fontWeight: '700', letterSpacing: -1 },
  statLabel: { fontSize: 11, color: '#8F889E', fontWeight: '700', letterSpacing: 0, textAlign: 'center' },
  section: { marginHorizontal: 16, marginBottom: 16 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionLabel: { fontSize: 11, color: '#8F889E', fontWeight: '700', letterSpacing: 0 },
  sectionSub: { fontSize: 11, color: '#8F889E' },
  bigSparkWrap: { backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 14, padding: 16, alignItems: 'center', justifyContent: 'flex-end' },
  moodCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, marginHorizontal: 16, backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 16, borderWidth: 1, borderColor: '#1D1A23', padding: 16, marginBottom: 16 },
  moodDot: { width: 12, height: 12, borderRadius: 6, marginTop: 3 },
  moodTitle: { fontSize: 15, fontWeight: '700' },
  moodDesc: { fontSize: 13, color: '#8F889E', lineHeight: 19 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, paddingVertical: 8 },
  footerDot: { width: 6, height: 6, borderRadius: 3 },
  footerText: { fontSize: 11, color: '#8F889E', fontWeight: '700', letterSpacing: 0 },
});
