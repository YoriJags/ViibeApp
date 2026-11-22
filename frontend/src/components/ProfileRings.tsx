/**
 * Profile rings (Direction 2's live rings, used on Profile as decided 21 Nov):
 * level progress, streak, accuracy, with clout above. Replaces the stats grid
 * and the separate progress card.
 *
 * Levels follow the status the server stores on the user (services/vibe.py):
 *   regular  10 readings
 *   scout    20 readings at 70% accuracy
 *   elite    50 readings at 80% accuracy
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { ed, edType, edRadius } from '../theme/editorial';

const LEVELS = [
  { key: 'regular', label: 'Regular', ratings: 10, accuracy: 0 },
  { key: 'scout', label: 'Scout', ratings: 20, accuracy: 70 },
  { key: 'elite', label: 'Elite', ratings: 50, accuracy: 80 },
];
const ORDER = ['newbie', 'regular', 'scout', 'elite'];
const STREAK_MILESTONES = [3, 7, 14, 30];

function Ring({ value, color, size = 92, stroke = 8, children }: {
  value: number; color: string; size?: number; stroke?: number; children: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={ed.raised} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none"
          strokeDasharray={`${c * v} ${c}`} strokeLinecap="round" rotation={-90} origin={`${size / 2}, ${size / 2}`} />
      </Svg>
      {children}
    </View>
  );
}

export default function ProfileRings({ clout, ratings, accuracy, status, streak }: {
  clout: number; ratings: number; accuracy: number; status: string; streak: number;
}) {
  const idx = Math.max(0, ORDER.indexOf(status || 'newbie'));
  const next = LEVELS[idx] ?? null;   // LEVELS[0] is the step after newbie
  const levelProgress = next
    ? Math.min(ratings / next.ratings, next.accuracy ? accuracy / next.accuracy : 1)
    : 1;
  const levelHint = next
    ? [
        ratings < next.ratings ? `${next.ratings - ratings} more readings` : null,
        next.accuracy && accuracy < next.accuracy ? `${next.accuracy}% accuracy` : null,
      ].filter(Boolean).join(' and ') + ` to ${next.label}`
    : 'Top level reached';
  const milestone = STREAK_MILESTONES.find((m) => m > streak) ?? null;
  const statusLabel = (status || 'newbie').charAt(0).toUpperCase() + (status || 'newbie').slice(1);

  return (
    <View style={styles.card}>
      <View style={styles.cloutRow}>
        <View>
          <Text style={edType.kicker}>CLOUT</Text>
          <Text style={styles.clout}>{clout.toLocaleString()}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={edType.kicker}>READINGS</Text>
          <Text style={styles.side}>{ratings.toLocaleString()}</Text>
        </View>
      </View>

      <View style={styles.rings}>
        <View style={styles.ringCol}>
          <Ring value={levelProgress} color={ed.pink}>
            <Text style={styles.ringBig}>{statusLabel}</Text>
          </Ring>
          <Text style={styles.ringLabel}>Level</Text>
        </View>
        <View style={styles.ringCol}>
          <Ring value={milestone ? streak / milestone : 1} color={ed.gold}>
            <Text style={styles.ringNum}>{streak}</Text>
            <Text style={styles.ringUnit}>{streak === 1 ? 'night' : 'nights'}</Text>
          </Ring>
          <Text style={styles.ringLabel}>{milestone ? `Streak · next ${milestone}` : 'Streak'}</Text>
        </View>
        <View style={styles.ringCol}>
          <Ring value={accuracy / 100} color={ed.success}>
            <Text style={styles.ringNum}>{Math.round(accuracy)}%</Text>
          </Ring>
          <Text style={styles.ringLabel}>Accuracy</Text>
        </View>
      </View>

      <Text style={[edType.caption, { textAlign: 'center', marginTop: 12, color: ed.inkSoft }]}>{levelHint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16, marginTop: 16, padding: 18, borderRadius: edRadius.md,
    backgroundColor: ed.surface, borderWidth: 1, borderColor: ed.line,
  },
  cloutRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  clout: { fontSize: 36, lineHeight: 40, fontWeight: '700', color: ed.gold, letterSpacing: -1 },
  side: { fontSize: 22, fontWeight: '700', color: ed.ink },
  rings: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 },
  ringCol: { alignItems: 'center', flex: 1 },
  ringBig: { fontSize: 14, fontWeight: '800', color: ed.ink },
  ringNum: { fontSize: 22, fontWeight: '700', color: ed.ink },
  ringUnit: { fontSize: 11, color: ed.inkFaint, marginTop: -2 },
  ringLabel: { fontSize: 12, color: ed.inkSoft, marginTop: 8, textAlign: 'center' },
});
