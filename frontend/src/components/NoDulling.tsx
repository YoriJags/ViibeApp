/**
 * NoDulling — One-tap pulse drop bar.
 * Shows when user is near a venue (isNearby=true).
 * Tap to drop a pulse on that venue — adds to its 24h rating count.
 * "No dulling" = Nigerian slang for "don't slack / don't hold back".
 *
 * This is a lightweight quick-action strip, NOT the full rating modal.
 * Pressing it fires a lightweight +1 pulse call and shows a celebration flash.
 */
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ed, edRadius } from '../theme/editorial';
import { ENERGY_COLORS, ENERGY_LABELS, asEnergyState } from '../theme/energy';
import { rollVariableReward, RewardType } from './VariableRewardOverlay';

interface Props {
  venueName: string;
  venueId: string;
  // The venue's ENERGY state. This badge sits beside the venue name, so it has
  // to be the thing a person would assume it is. It used to be fed from the
  // 24h rating count, which meant "ELECTRIC" could mean "sixty ratings".
  energyLevel: 'quiet' | 'chill' | 'warming' | 'charged' | 'lit' | 'peak';
  onDrop: (venueId: string) => Promise<void>; // caller fires the API call
  onFullRate?: () => void;                     // open the full RateVibeModal
  onVariableReward?: (type: RewardType) => void; // parent fires animation
  disabled?: boolean;                          // already dropped a pulse this session
}

// The shared ladder: the nearby room reads in its own energy colour. Peak is gold.


export default function NoDulling({ venueName, venueId, energyLevel, onDrop, onFullRate, onVariableReward, disabled }: Props) {
  const [dropped, setDropped] = useState(false);
  const [loading, setLoading] = useState(false);

  // Flash animation on successful drop
  const flashOpacity = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const tierState = asEnergyState(energyLevel);
  const tierColor = ENERGY_COLORS[tierState];
  const tierLabel = ENERGY_LABELS[tierState].charAt(0) + ENERGY_LABELS[tierState].slice(1).toLowerCase();

  const handleDrop = async () => {
    if (dropped || loading || disabled) return;
    setLoading(true);

    // Scale feedback
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.94, duration: 80, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 150, friction: 8, useNativeDriver: true }),
    ]).start();

    try {
      await onDrop(venueId);
      setDropped(true);

      // Roll variable reward — fire callback if something hit
      const reward = rollVariableReward();
      if (reward && onVariableReward) onVariableReward(reward);

      // Flash celebration
      Animated.sequence([
        Animated.timing(flashOpacity, { toValue: 0.18, duration: 120, useNativeDriver: true }),
        Animated.timing(flashOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start();
    } catch {
      // Fail silently — pulse drop is best-effort
    } finally {
      setLoading(false);
    }
  };

  const isActionable = !dropped && !disabled && !loading;

  return (
    <Animated.View style={[styles.wrap, { transform: [{ scale: scaleAnim }] }]}>
      <View style={styles.container}>
        {/* Flash overlay on drop */}
        <Animated.View
          style={[
            StyleSheet.absoluteFillObject,
            styles.flashOverlay,
            { backgroundColor: tierColor, opacity: flashOpacity, borderRadius: 14 },
          ]}
          pointerEvents="none"
        />

        {/* Location pin */}
        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={14} color={ed.inkSoft} />
          <Text style={styles.nearbyText}>You're nearby</Text>
          <View style={styles.tierPill}>
            <View style={[styles.tierDot, { backgroundColor: tierColor }]} />
            <Text style={[styles.tierText, { color: tierColor }]}>{tierLabel}</Text>
          </View>
        </View>

        <View style={styles.mainRow}>
          {/* Venue label */}
          <View style={styles.venueWrap}>
            <Text style={styles.venueName} numberOfLines={1}>{venueName}</Text>
            <Text style={styles.cta}>
              {dropped ? 'Pulse dropped. Thanks for the read.' : 'Drop a pulse, no dulling'}
            </Text>
          </View>

          {/* Action buttons */}
          <View style={styles.actions}>
            {/* Quick pulse drop */}
            <TouchableOpacity
              style={[styles.dropBtn, !isActionable && styles.dropBtnDone]}
              // haptic: tap (primary), success once the pulse lands
              onPress={handleDrop}
              disabled={!isActionable}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={isActionable ? `Drop a pulse at ${venueName}` : 'Pulse dropped'}
            >
              {isActionable ? (
                <View style={[styles.dropBtnGradient, { backgroundColor: ed.ink }]}>
                  <Ionicons name="flash-outline" size={16} color={ed.bg} />
                  <Text style={[styles.dropBtnText, { color: ed.bg }]}>Pulse</Text>
                </View>
              ) : (
                <View style={styles.dropBtnGradient}>
                  <Ionicons name="checkmark" size={16} color={ed.success} />
                  <Text style={[styles.dropBtnText, { color: ed.success }]}>Done</Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Full rate — secondary */}
            {onFullRate && (
              <TouchableOpacity
                style={styles.rateBtn}
                onPress={onFullRate}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Full rating"
              >
                <Ionicons name="star-outline" size={18} color={ed.ink} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: 16, marginBottom: 12, borderRadius: edRadius.md, overflow: 'hidden', backgroundColor: ed.surface },
  container: { paddingHorizontal: 16, paddingVertical: 14 },
  flashOverlay: { zIndex: 0 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  nearbyText: { fontSize: 13, fontWeight: '600', color: ed.inkSoft },
  tierPill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: 4 },
  tierDot: { width: 8, height: 8, borderRadius: 4 },
  tierText: { fontSize: 13, fontWeight: '700' },
  mainRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  venueWrap: { flex: 1 },
  venueName: { fontSize: 15, fontWeight: '700', color: ed.ink, marginBottom: 2 },
  cta: { fontSize: 13, color: ed.inkFaint },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dropBtn: { borderRadius: edRadius.pill, overflow: 'hidden' },
  dropBtnDone: { backgroundColor: ed.raised },
  dropBtnGradient: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, height: 44, borderRadius: edRadius.pill,
  },
  dropBtnText: { fontSize: 15, fontWeight: '700', color: ed.ink },
  rateBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: ed.raised,
    alignItems: 'center', justifyContent: 'center',
  },
});
