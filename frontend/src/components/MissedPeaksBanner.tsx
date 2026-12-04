/**
 * MissedPeaksBanner — "You Missed It" anti-FOMO card.
 * Appears on home feed when a venue you follow hit peak while you weren't there.
 * Fetches from GET /api/notifications/missed-peaks (auth required).
 * Demo: shows a static example.
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ENERGY_COLORS, energyStateFor } from '../theme/energy';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

interface MissedPeak {
  venue_id: string;
  venue_name: string;
  area: string;
  peak_score: number;
  message: string;
}

const DEMO_MISSED: MissedPeak[] = [
  // Agrees with the demo list: Escape is at 94 now, Quilox (87 now) touched 91 earlier.
  { venue_id: 'demo_venue_escape', venue_name: 'Escape Nightclub', area: 'Victoria Island', peak_score: 94, message: 'Hit 94 while you were away' },
  { venue_id: 'demo_venue_quilox', venue_name: 'Quilox Nightclub', area: 'Victoria Island', peak_score: 91, message: 'Hit 91 earlier tonight' },
];

interface Props {
  authToken?: string;
  isDemoMode?: boolean;
  onVenuePress?: (venueId: string) => void;
}

export default function MissedPeaksBanner({ authToken, isDemoMode, onVenuePress }: Props) {
  const [missed, setMissed] = useState<MissedPeak[]>([]);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isDemoMode) {
      setMissed(DEMO_MISSED);
      return;
    }
    if (!authToken) return;
    fetch(`${API_URL}/api/notifications/missed-peaks`, {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then(r => r.json())
      .then(d => { if (d.missed?.length) setMissed(d.missed); })
      .catch(() => {});
  }, [authToken, isDemoMode]);

  if (dismissed || missed.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.labelRow}>
          <Ionicons name="time-outline" size={14} color="#8F889E" />
          <Text style={styles.label}>You missed these</Text>
        </View>
        <TouchableOpacity onPress={() => setDismissed(true)} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Dismiss">
          <Ionicons name="close" size={18} color="#8F889E" />
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {missed.map(item => (
          <TouchableOpacity
            key={item.venue_id}
            style={styles.missedCard}
            onPress={() => onVenuePress?.(item.venue_id)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`${item.venue_name}, peaked at ${item.peak_score}`}
          >
            <View style={styles.scoreRow}>
              <Text style={[styles.peak, { color: ENERGY_COLORS[energyStateFor(item.peak_score)] }]}>{item.peak_score}</Text>
              <Ionicons name="trending-up" size={16} color="#8F889E" />
            </View>
            <Text style={styles.venueName} numberOfLines={1}>{item.venue_name}</Text>
            <Text style={styles.area} numberOfLines={1}>{item.area}</Text>
            <Text style={styles.message} numberOfLines={2}>{item.message}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginHorizontal: 16, marginBottom: 14, paddingTop: 4, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: '#C9C2D6' },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { paddingBottom: 4, gap: 8 },
  missedCard: { width: 150, backgroundColor: '#1D1A23', borderRadius: 16, padding: 14 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  peak: { fontSize: 28, lineHeight: 32, fontWeight: '700' },
  venueName: { fontSize: 13, fontWeight: '600', color: '#FFF5DE', marginBottom: 1 },
  area: { fontSize: 12, color: '#8F889E', marginBottom: 6 },
  message: { fontSize: 12, color: '#C9C2D6', lineHeight: 16 },
});
