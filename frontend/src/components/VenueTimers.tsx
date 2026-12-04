/**
 * VenueTimers — the two consumer countdowns.
 *
 *   PeakCountdown      "PEAKS IN ~40 MIN"     when should I be there
 *   FreshnessCountdown "READING EXPIRES 4:12" how long we still stand behind this
 *
 * Both stay silent when the backend has nothing honest to say: no forecast,
 * no timer. That is the creed applied to the clock.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ed, edRadius } from '../theme/editorial';

/** How long a reading is treated as current before it goes stale. */
export const READING_LIFESPAN_MINUTES = 15;

export interface PeakForecast {
  state: 'peaking_now' | 'building';
  minutes_to_peak: number;
  peak_hour: number;
  label: string;
}

export function PeakCountdown({ forecast }: { forecast?: PeakForecast | null }) {
  if (!forecast) return null;              // we do not know, so we say nothing
  const peaking = forecast.state === 'peaking_now';
  const color = ed.gold;

  return (
    <View style={styles.chip}>
      <Ionicons name={peaking ? 'flame-outline' : 'time-outline'} size={14} color={color} />
      <Text style={[styles.chipLabel, { color }]}>{forecast.label}</Text>
      {!peaking && (
        <Text style={styles.chipSub}>
          {forecast.minutes_to_peak >= 60 ? 'get moving' : 'good time to leave'}
        </Text>
      )}
    </View>
  );
}

/**
 * Counts the current reading down to expiry, ticking every second.
 * `lastRatedMinsAgo` comes from the API at load; we advance it locally.
 */
export function FreshnessCountdown({ lastRatedMinsAgo }: { lastRatedMinsAgo?: number | null }) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (lastRatedMinsAgo === null || lastRatedMinsAgo === undefined) {
      setSecondsLeft(null);
      return;
    }
    const total = Math.round((READING_LIFESPAN_MINUTES - lastRatedMinsAgo) * 60);
    setSecondsLeft(total);
    if (total <= 0) return;

    const t = setInterval(() => {
      setSecondsLeft(prev => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);
    return () => clearInterval(t);
  }, [lastRatedMinsAgo]);

  if (secondsLeft === null) return null;

  if (secondsLeft <= 0) {
    return (
      <View style={styles.expiredRow}>
        <Ionicons name="alert-circle-outline" size={14} color={ed.inkFaint} />
        <Text style={styles.expiredText}>Reading expired. It needs a fresh check from inside.</Text>
      </View>
    );
  }

  const mm = Math.floor(secondsLeft / 60);
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const urgent = secondsLeft < 180;

  return (
    <View style={styles.expiredRow}>
      <Ionicons name="hourglass-outline" size={14} color={urgent ? ed.gold : ed.inkFaint} />
      <Text style={[styles.expiredText, urgent && { color: ed.gold }]}>
        Reading expires in {mm}:{ss}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: ed.goldSoft,
    borderRadius: edRadius.pill,
    minHeight: 32,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipLabel: { fontSize: 13, fontWeight: '700' },
  chipSub:   { fontSize: 12, color: ed.inkSoft },
  expiredRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  expiredText: { fontSize: 13, color: ed.inkFaint, flexShrink: 1 },
});
