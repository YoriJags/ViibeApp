/**
 * ScoutPressureChip — "X scouts heading here" social pressure indicator.
 * Shows on venue detail page. Pulls heading_count from I Dey Road data.
 * Creates urgency: if others are going, you should too.
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { ed, edRadius } from '../theme/editorial';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface Props {
  venueId: string;
  isDemoMode?: boolean;
  style?: any;
}

export default function ScoutPressureChip({ venueId, isDemoMode, style }: Props) {
  const [count, setCount] = useState(0);
  const [enrouteCount, setEnrouteCount] = useState(0);
  const dotPulse = useRef(new Animated.Value(0.4)).current;

  // Dot pulse animation
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(dotPulse, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(dotPulse, {
          toValue: 0.4,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const fetchCount = async () => {
    if (isDemoMode) {
      setCount(7);
      setEnrouteCount(3);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/venues/${venueId}/heading-count`);
      if (!res.ok) return;
      const data = await res.json();
      // People on the way, and people who said they might come.
      setCount((data.enroute ?? 0) + (data.maybe ?? 0));
      setEnrouteCount(data.enroute ?? 0);
    } catch {
      // Silently fail — endpoint may not exist yet
    }
  };

  useEffect(() => {
    fetchCount();
    const interval = setInterval(fetchCount, 60000);
    return () => clearInterval(interval);
  }, [venueId, isDemoMode]);

  if (count === 0) return null;

  const plural = count !== 1 ? 's' : '';
  const showEnroute = enrouteCount > 0 && count > enrouteCount;

  return (
    <View style={[styles.container, style]}>
      <View style={styles.row}>
        <Animated.View style={[styles.dot, { opacity: dotPulse }]} />
        <Text style={styles.label}>
          {count} scout{plural} heading here
        </Text>
      </View>
      {showEnroute && (
        <Text style={styles.enroute}>{enrouteCount} on the way, the rest deciding</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    justifyContent: 'center',
    backgroundColor: ed.surface,
    borderRadius: edRadius.md,
    paddingHorizontal: 16,
    minHeight: 48,
    paddingVertical: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: ed.success },
  label: { fontSize: 15, fontWeight: '600', color: ed.ink },
  enroute: { fontSize: 13, color: ed.inkFaint, marginTop: 2, marginLeft: 16 },
});
