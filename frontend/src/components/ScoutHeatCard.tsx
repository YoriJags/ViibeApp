/**
 * Tonight's Heat — nightly scout heat card.
 * Resets at 5AM. Every night is a clean slate.
 * Cold, moving, hot, on fire. G8: flat surface, ink and gold.
 *
 * "On Fire" ceremony fires via HeatLevelUp (repurposed).
 * StreakCelebration still fires at streak milestones.
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVibeStore } from '../store/vibeStore';
import HeatLevelUp from './HeatLevelUp';
import { ed, edType, edRadius } from '../theme/editorial';
import StreakCelebration from './StreakCelebration';

const STREAK_MILESTONES = [3, 7, 14, 30];
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const HEAT_LEVELS = ['cold', 'moving', 'hot', 'on_fire'];
const HEAT_ICONS: Record<string, string> = {
  cold: 'moon', moving: 'trending-up', hot: 'flame', on_fire: 'flash',
};
const HEAT_PERKS: Record<string, string[]> = {
  moving: ['You showed up. That matters.'],
  hot:     ['You\'re in the scene tonight.', 'Hot Nights count +1'],
  on_fire: ['The scene feels you.', 'Hot Nights count +1', 'Scout radar visibility boost'],
};

interface HeatState {
  heat_score: number;
  heat_level: string;
  heat_label: string;
  heat_color: string;
  heat_progress: number;
  pts_to_next: number;
  next_level_label: string | null;
  checkins_tonight: number;
  ratings_tonight: number;
  bolts_tonight: number;
  hot_nights: number;
  streak_days: number;
}

export const DEMO_HEAT: HeatState = {
  heat_score: 14,
  heat_level: 'hot',
  heat_label: 'Hot',
  heat_color: '#FFBE3B',
  heat_progress: 0.27,
  pts_to_next: 11,
  next_level_label: 'On Fire',
  checkins_tonight: 2,
  ratings_tonight: 1,
  bolts_tonight: 4,
  hot_nights: 12,
  streak_days: 7,   // the same 7-night streak as the rings and DEMO_STREAK
};

interface Props { userId?: string; isDemoMode?: boolean; }

export default function ScoutHeatCard({ userId, isDemoMode }: Props) {
  const getAuthHeaders = useVibeStore(s => s.getAuthHeaders);
  const [heat, setHeat]               = useState<HeatState | null>(isDemoMode ? DEMO_HEAT : null);
  const [showOnFire, setShowOnFire]   = useState(false);
  const [showStreak, setShowStreak]   = useState(false);
  const prevLevel  = useRef<string | null>(null);
  // The demo opens mid-streak: no milestone ceremony on every visit.
  const prevStreak = useRef<number>(isDemoMode ? DEMO_HEAT.streak_days : 0);
  const barAnim    = useRef(new Animated.Value(isDemoMode ? DEMO_HEAT.heat_progress : 0)).current;

  useEffect(() => {
    if (!heat) return;
    Animated.spring(barAnim, { toValue: heat.heat_progress, tension: 60, friction: 12, useNativeDriver: false }).start();

    // On Fire detection — fire ceremony when first hitting on_fire tonight
    if (prevLevel.current !== null && prevLevel.current !== heat.heat_level) {
      const oldIdx = HEAT_LEVELS.indexOf(prevLevel.current);
      const newIdx = HEAT_LEVELS.indexOf(heat.heat_level);
      if (newIdx > oldIdx && heat.heat_level === 'on_fire') {
        setShowOnFire(true);
      }
    }
    prevLevel.current = heat.heat_level;

    // Streak milestones
    const streak = heat.streak_days;
    if (STREAK_MILESTONES.includes(streak) && streak > prevStreak.current) {
      setShowStreak(true);
    }
    prevStreak.current = streak;
  }, [heat?.heat_progress, heat?.heat_level, heat?.streak_days]);

  const fetchHeat = useCallback(async () => {
    if (isDemoMode) { setHeat(DEMO_HEAT); return; }
    try {
      const url = userId
        ? `${API_URL}/api/users/${userId}/heat`
        : `${API_URL}/api/me/heat`;
      const res = await fetch(url, { headers: getAuthHeaders() });
      if (res.ok) setHeat(await res.json());
    } catch {}
  }, [userId, isDemoMode]);

  useEffect(() => { fetchHeat(); }, []);

  if (!heat) return null;

  const isOnFire   = heat.heat_level === 'on_fire';
  const levelIdx   = HEAT_LEVELS.indexOf(heat.heat_level);
  // Heat is not an energy reading, so it keeps to the ink and gold of the
  // system: gold once you are Hot, ink below that.
  const color      = levelIdx >= 2 ? ed.gold : ed.inkSoft;
  const iconName   = ((HEAT_ICONS[heat.heat_level] ?? 'flame') + '-outline') as any;

  return (
    <>
      <View style={styles.container} accessibilityLabel={`Tonight's heat: ${heat.heat_label}`}>

        {/* Header row */}
        <View style={styles.headerRow}>
          <View style={styles.iconCircle}>
            <Ionicons name={iconName} size={18} color={color} />
          </View>

          <View style={styles.titleBlock}>
            <Text style={edType.kicker}>Tonight's heat</Text>
            <Text style={[styles.levelLabel, { color: levelIdx >= 2 ? ed.gold : ed.ink }]}>{heat.heat_label}</Text>
          </View>

          <View style={styles.hotNightsBadge}>
            <Text style={styles.hotNightsNum}>{heat.hot_nights}</Text>
            <Text style={edType.caption}>hot nights</Text>
          </View>
        </View>

        {/* Level steps */}
        <View style={styles.stepsRow}>
          {HEAT_LEVELS.map((lvl, i) => (
            <View key={lvl} style={[styles.step, { backgroundColor: i <= levelIdx ? color : ed.line }]} />
          ))}
        </View>

        {/* Progress bar */}
        <View style={styles.barTrack}>
          <Animated.View style={[styles.barFill, {
            width: barAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            backgroundColor: color,
          }]} />
        </View>

        {/* Progress hint */}
        {heat.next_level_label && heat.pts_to_next > 0 ? (
          <Text style={styles.progressHint}>
            {heat.pts_to_next} pts to <Text style={{ color: ed.ink, fontWeight: '700' }}>{heat.next_level_label}</Text>
          </Text>
        ) : isOnFire ? (
          <Text style={[styles.progressHint, { color: ed.gold }]}>The scene feels you.</Text>
        ) : (
          <Text style={styles.progressHint}>Check in, rate, tap the bolt to heat up.</Text>
        )}

        {/* Heat stats */}
        <View style={styles.statsRow}>
          <Text style={styles.stat}><Text style={styles.statNum}>{heat.checkins_tonight}</Text> check-ins</Text>
          <Text style={styles.stat}><Text style={styles.statNum}>{heat.ratings_tonight}</Text> ratings</Text>
          <Text style={styles.stat}><Text style={styles.statNum}>{heat.bolts_tonight}</Text> bolts</Text>
          {heat.streak_days > 0 && (
            <Text style={styles.stat}><Text style={styles.statNum}>{heat.streak_days}</Text> night streak</Text>
          )}
        </View>

      </View>

      {/* On Fire ceremony */}
      <HeatLevelUp
        visible={showOnFire}
        newLevel="on_fire"
        newLabel="On Fire"
        color="#FF3366"
        perks={HEAT_PERKS['on_fire']}
        onDismiss={() => setShowOnFire(false)}
      />

      {/* Streak celebration */}
      <StreakCelebration
        visible={showStreak}
        streakDays={heat.streak_days}
        onDismiss={() => setShowStreak(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container:    {
    backgroundColor: ed.surface, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line,
    padding: 16, marginHorizontal: 16, marginTop: 12,
  },
  headerRow:    { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 12 },
  iconCircle:   { width: 36, height: 36, borderRadius: 18, backgroundColor: ed.raised, justifyContent: 'center', alignItems: 'center' },
  titleBlock:   { flex: 1, gap: 2 },
  levelLabel:   { fontSize: 20, lineHeight: 24, fontWeight: '700' },
  hotNightsBadge: { alignItems: 'flex-end' },
  hotNightsNum:  { fontSize: 20, lineHeight: 24, fontWeight: '700', color: ed.ink },
  stepsRow:     { flexDirection: 'row', gap: 4, marginBottom: 10 },
  step:         { flex: 1, height: 4, borderRadius: 2 },
  barTrack:     { height: 2, backgroundColor: ed.line, borderRadius: 1, marginBottom: 8, overflow: 'hidden' },
  barFill:      { height: 2, borderRadius: 1 },
  progressHint: { ...edType.caption, fontSize: 13, color: ed.inkSoft, marginBottom: 12 },
  statsRow:     { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  stat:         { fontSize: 13, color: ed.inkFaint },
  statNum:      { fontSize: 15, fontWeight: '700', color: ed.ink },
});
