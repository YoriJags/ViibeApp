/**
 * VenueIntentBar
 * Three-tap intent signal for any venue type (clubs, lounges, raves, restaurants, events, etc.)
 *
 * Enroute  → confirmed, heading there
 * Maybe    → still deciding
 * Pass     → not tonight
 *
 * Also shows Follow toggle.
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVibeStore } from '../store/vibeStore';
import { ed, edType, edRadius } from '../theme/editorial';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

type Intent = 'enroute' | 'maybe' | 'pass' | null;

interface IntentCounts {
  enroute: number;
  maybe: number;
  pass: number;
}

interface Props {
  venueId: string;
  venueName?: string;
}

// Pink marks the choice you made (the thing you tapped); the other two stay ink.
const INTENT_CONFIG = {
  enroute: { label: "I'm heading there", shortLabel: 'Heading', icon: 'navigate-outline' as const },
  maybe:   { label: 'Still deciding',    shortLabel: 'Maybe',   icon: 'time-outline' as const },
  pass:    { label: 'Not tonight',       shortLabel: 'Pass',    icon: 'moon-outline' as const },
};

export default function VenueIntentBar({ venueId, venueName }: Props) {
  const { setDeyRoad, cancelDeyRoad, followVenue, unfollowVenue, getAuthHeaders, isDemoMode } = useVibeStore();

  const [activeIntent, setActiveIntent] = useState<Intent>(null);
  const [counts, setCounts] = useState<IntentCounts>({ enroute: 0, maybe: 0, pass: 0 });
  const [isFollowing, setIsFollowing] = useState(false);
  const [loadingIntent, setLoadingIntent] = useState(false);
  const [loadingFollow, setLoadingFollow] = useState(false);
  const [initialised, setInitialised] = useState(false);

  // Scale animations for tap feedback
  const scaleAnims = {
    enroute: new Animated.Value(1),
    maybe: new Animated.Value(1),
    pass: new Animated.Value(1),
  };

  useEffect(() => {
    fetchStatus();
  }, [venueId]);

  const fetchStatus = async () => {
    if (isDemoMode) {
      setCounts({ enroute: 4, maybe: 2, pass: 1 });
      setInitialised(true);
      return;
    }
    try {
      const headers = getAuthHeaders();
      const [countRes, statusRes] = await Promise.all([
        fetch(`${API_URL}/api/venues/${venueId}/heading-count`),
        fetch(`${API_URL}/api/venues/${venueId}/follow-status`, { headers }),
      ]);
      if (countRes.ok) {
        const c = await countRes.json();
        setCounts({ enroute: c.enroute ?? 0, maybe: c.maybe ?? 0, pass: c.pass ?? 0 });
      }
      if (statusRes.ok) {
        const s = await statusRes.json();
        setIsFollowing(s.following ?? false);
      }
    } catch { /* ignore */ }
    setInitialised(true);
  };

  const animateTap = (intent: keyof typeof scaleAnims) => {
    Animated.sequence([
      Animated.timing(scaleAnims[intent], { toValue: 0.88, duration: 80, useNativeDriver: true }),
      Animated.timing(scaleAnims[intent], { toValue: 1, duration: 150, useNativeDriver: true }),
    ]).start();
  };

  const handleIntent = async (intent: Intent) => {
    if (!intent || loadingIntent) return;
    animateTap(intent);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    setLoadingIntent(true);
    if (activeIntent === intent) {
      // Toggle off
      await cancelDeyRoad(venueId);
      setActiveIntent(null);
      setCounts(prev => ({ ...prev, [intent]: Math.max(0, prev[intent] - 1) }));
    } else {
      // Switch or set
      const prev = activeIntent;
      setActiveIntent(intent);
      if (prev) {
        setCounts(c => ({ ...c, [prev]: Math.max(0, c[prev] - 1) }));
      }
      const newEnroute = await setDeyRoad(venueId, intent);
      setCounts(c => ({ ...c, [intent]: c[intent] + 1, enroute: intent === 'enroute' ? newEnroute : c.enroute }));
    }
    setLoadingIntent(false);
  };

  const handleFollow = async () => {
    if (loadingFollow) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLoadingFollow(true);
    if (isFollowing) {
      await unfollowVenue(venueId);
      setIsFollowing(false);
    } else {
      await followVenue(venueId);
      setIsFollowing(true);
    }
    setLoadingFollow(false);
  };

  if (!initialised) return null;

  const headingCount = counts.enroute + counts.maybe;

  return (
    <View style={styles.container}>
      {/* Header row: social proof + follow */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerLabel}>Scene plans</Text>
          {headingCount > 0 && (
            <Text style={styles.socialProof}>
              {counts.enroute > 0 ? `${counts.enroute} heading here` : ''}
              {counts.enroute > 0 && counts.maybe > 0 ? ' · ' : ''}
              {counts.maybe > 0 ? `${counts.maybe} deciding` : ''}
            </Text>
          )}
        </View>
        <TouchableOpacity
          style={[styles.followBtn, isFollowing && styles.followBtnActive]}
          // haptic: toggle (alerts on or off)
          onPress={isDemoMode ? () => setIsFollowing(f => !f) : handleFollow}
          disabled={loadingFollow}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={isFollowing ? 'Alerts on for this venue. Tap to turn off' : 'Get alerts for this venue'}
        >
          {loadingFollow ? (
            <ActivityIndicator size="small" color={isFollowing ? ed.pink : ed.inkSoft} />
          ) : (
            <>
              <Ionicons
                name={isFollowing ? 'notifications' : 'notifications-outline'}
                size={15}
                color={isFollowing ? ed.pink : ed.ink}
              />
              <Text style={[styles.followBtnText, isFollowing && styles.followBtnTextActive]}>
                {isFollowing ? 'Alerts on' : 'Get alerts'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Intent taps */}
      <View style={styles.intentRow}>
        {(Object.keys(INTENT_CONFIG) as Intent[]).map((intent) => {
          if (!intent) return null;
          const cfg = INTENT_CONFIG[intent];
          const isActive = activeIntent === intent;
          return (
            <Animated.View key={intent} style={{ transform: [{ scale: scaleAnims[intent] }], flex: 1 }}>
              <TouchableOpacity
                style={[styles.intentBtn, isActive && styles.intentBtnActive]}
                // haptic: select (one plan picked)
                onPress={() => handleIntent(intent)}
                disabled={loadingIntent}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={`${cfg.label}${counts[intent] > 0 ? `, ${counts[intent]}` : ''}`}
              >
                <Ionicons name={cfg.icon} size={20} color={isActive ? ed.pink : ed.ink} />
                <Text style={[styles.intentLabel, isActive && { color: ed.ink }]}>
                  {cfg.shortLabel}
                </Text>
                {counts[intent] > 0 && (
                  <View style={styles.countBadge}>
                    <Text style={[styles.countText, isActive && { color: ed.pink }]}>
                      {counts[intent]}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: ed.surface,
    borderRadius: edRadius.md,
    marginHorizontal: 16,
    marginVertical: 12,
    padding: 18,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  headerLeft: { flex: 1 },
  headerLabel: { ...edType.kicker, marginBottom: 4 },
  socialProof: { fontSize: 13, color: ed.success, fontWeight: '600' },
  followBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    height: 44, paddingHorizontal: 14, borderRadius: edRadius.pill, backgroundColor: ed.raised,
  },
  followBtnActive: { backgroundColor: ed.pinkSoft },
  followBtnText: { fontSize: 13, fontWeight: '600', color: ed.ink },
  followBtnTextActive: { color: ed.pink },
  intentRow: { flexDirection: 'row', gap: 6 },
  intentBtn: {
    alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 72,
    paddingVertical: 10, borderRadius: edRadius.sm, backgroundColor: ed.raised,
  },
  intentBtnActive: { backgroundColor: ed.pinkSoft },
  intentLabel: { fontSize: 13, fontWeight: '600', color: ed.inkSoft },
  countBadge: { minWidth: 18, alignItems: 'center' },
  countText: { fontSize: 12, fontWeight: '700', color: ed.inkSoft },
});
