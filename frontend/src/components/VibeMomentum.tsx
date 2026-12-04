/**
 * VibeMomentum — Crowd Velocity + Vibe Decay signal for a venue.
 *
 * Two signals in one compact strip:
 *   LEFT  — Crowd Velocity: ↑ rising | → flat | ↓ falling (based on 10-min check-in rate delta)
 *   RIGHT — Freshness:      FRESH | COOLING | COLD  (decay since last activity)
 *
 * Sits between EmojiPulse and the utility stats row on the venue detail page.
 */
import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ed, edType, edRadius } from '../theme/editorial';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

type Velocity  = 'rising' | 'flat' | 'falling';
type Freshness = 'fresh' | 'cooling' | 'cold';

interface MomentumData {
  velocity:          Velocity;
  velocity_pct:      number;
  checkins_last_10m: number;
  is_decaying:       boolean;
  decay_minutes:     number;
  decay_points:      number;
  freshness:         Freshness;
}

// Demo data covers a variety of states
const DEMO: MomentumData = {
  velocity: 'rising', velocity_pct: 67,
  checkins_last_10m: 5, is_decaying: false,
  decay_minutes: 0, decay_points: 0, freshness: 'fresh',
};

const VELOCITY_CONFIG: Record<Velocity, { icon: string; color: string; label: string }> = {
  rising:  { icon: 'trending-up',   color: ed.success, label: 'Rising' },
  flat:    { icon: 'remove',        color: ed.inkSoft, label: 'Steady' },
  falling: { icon: 'trending-down', color: ed.danger,  label: 'Slowing' },
};

const FRESHNESS_CONFIG: Record<Freshness, { color: string; label: string }> = {
  fresh:   { color: ed.success, label: 'Fresh' },
  cooling: { color: ed.gold,    label: 'Cooling' },
  cold:    { color: ed.inkSoft, label: 'Cold' },
};

/** "Quiet 207061+ min" said nothing a person can read. Minutes, hours, then days. */
function quietFor(mins: number): string {
  if (mins < 60) return `${mins} min`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h`;
  const d = Math.floor(mins / 1440);
  return `${d} day${d === 1 ? '' : 's'}`;
}

interface Props {
  venueId:    string;
  isDemoMode?: boolean;
}

export default function VibeMomentum({ venueId, isDemoMode }: Props) {
  const [data, setData] = useState<MomentumData | null>(null);

  const fetch_data = useCallback(async () => {
    if (isDemoMode) { setData(DEMO); return; }
    try {
      const res = await fetch(`${API_URL}/api/venues/${venueId}/momentum`);
      if (res.ok) setData(await res.json());
    } catch {}
  }, [venueId, isDemoMode]);

  useEffect(() => {
    fetch_data();
    const t = setInterval(fetch_data, 2 * 60 * 1000); // refresh every 2 min
    return () => clearInterval(t);
  }, [fetch_data]);

  if (!data) return null;

  // Both keys come from the server. An unrecognised value must degrade, not
  // crash the venue screen.
  const vc = VELOCITY_CONFIG[data.velocity] ?? VELOCITY_CONFIG.flat;
  const fc = FRESHNESS_CONFIG[data.freshness] ?? FRESHNESS_CONFIG.cold;
  if (!vc || !fc) return null;

  return (
    <View style={styles.wrap}>
      {/* Crowd velocity */}
      <View style={styles.cell}>
        <Text style={styles.cellLabel}>Crowd velocity</Text>
        <View style={styles.valueRow}>
          <Ionicons name={vc.icon as any} size={18} color={vc.color} />
          <Text style={[styles.value, { color: vc.color }]}>{vc.label}</Text>
          {data.velocity_pct !== 0 && (
            <Text style={[styles.pct, { color: vc.color }]}>
              {data.velocity_pct > 0 ? '+' : ''}{data.velocity_pct}%
            </Text>
          )}
        </View>
        <Text style={styles.cellSub}>
          {data.checkins_last_10m > 0
            ? `${data.checkins_last_10m} check-in${data.checkins_last_10m !== 1 ? 's' : ''} in the last 10 min`
            : 'No recent check-ins'}
        </Text>
      </View>

      <View style={styles.divider} />

      {/* Freshness */}
      <View style={styles.cell}>
        <Text style={styles.cellLabel}>Freshness</Text>
        <View style={styles.valueRow}>
          <View style={[styles.dot, { backgroundColor: fc.color }]} />
          <Text style={[styles.value, { color: fc.color }]}>{fc.label}</Text>
        </View>
        <Text style={styles.cellSub}>
          {data.is_decaying
            ? `No activity for ${quietFor(data.decay_minutes)}${data.decay_points ? ` · ${data.decay_points} pts off` : ''}`
            : 'Activity in the last 45 min'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: ed.surface,
    borderRadius: edRadius.md,
  },
  cell: { flex: 1, padding: 16, gap: 4 },
  cellLabel: { ...edType.kicker },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  value: { fontSize: 15, fontWeight: '700' },
  pct: { fontSize: 13, fontWeight: '600' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cellSub: { fontSize: 12, lineHeight: 16, color: ed.inkFaint },
  divider: { width: 1, backgroundColor: ed.line, marginVertical: 14 },
});
