/**
 * WeekendCard: Friday 6PM+ and Saturday only. Dismissable per session.
 * Editorial Night (G8): a quiet surface, no gradient, no emoji. The city's
 * energy shows only when there is a reading behind it.
 */
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ed, edType, edRadius } from '../theme/editorial';
import { ENERGY_COLORS, energyStateFor } from '../theme/energy';

interface WeekendCardProps {
  onDismiss: () => void;
  /** The city's live energy score, or null when there is no reading. */
  pulseScore: number | null;
  onExplore: () => void;
}

export default function WeekendCard({ onDismiss, pulseScore, onExplore }: WeekendCardProps) {
  const day = new Date().getDay();
  const isFriday = day === 5;

  const label    = isFriday ? 'Friday' : 'Weekend';
  const headline = isFriday ? "It's Friday. No dulling tonight." : 'Saturday night. Lagos is yours.';
  const subline  = isFriday
    ? 'The weekend starts now. Find your spot before the queues build.'
    : 'Find the room that is going off and claim your moment.';

  return (
    <View style={styles.card}>
      <TouchableOpacity style={styles.closeBtn} onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Dismiss">
        <Ionicons name="close" size={18} color={ed.inkFaint} />
      </TouchableOpacity>

      <View style={styles.topRow}>
        <Text style={styles.labelText}>{label}</Text>
        {pulseScore != null && (
          <View style={styles.energyRow}>
            <View style={[styles.energyDot, { backgroundColor: ENERGY_COLORS[energyStateFor(pulseScore)] }]} />
            <Text style={styles.energyText}>City energy {pulseScore}</Text>
          </View>
        )}
      </View>

      <Text style={styles.headline}>{headline}</Text>
      <Text style={styles.subline}>{subline}</Text>

      <TouchableOpacity style={styles.cta} onPress={onExplore} activeOpacity={0.75} accessibilityRole="button">
        <Text style={styles.ctaText}>See what's on tonight</Text>
        <Ionicons name="arrow-forward" size={16} color={ed.ink} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: edRadius.md,
    backgroundColor: ed.raised,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    position: 'relative',
  },
  closeBtn: { position: 'absolute', top: 4, right: 4, zIndex: 5, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  labelText: { ...edType.kicker, color: ed.gold },
  energyRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  energyDot: { width: 8, height: 8, borderRadius: 4 },
  energyText: { fontSize: 13, color: ed.inkSoft },
  headline: { ...edType.title, marginBottom: 6, paddingRight: 32 },
  subline: { ...edType.body, marginBottom: 12 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44 },
  ctaText: { fontSize: 15, color: ed.ink, fontWeight: '600' },
});
