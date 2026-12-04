/**
 * EmojiPulse — frictionless one-tap ambient reactions on a venue.
 *
 * 5 emojis: fire / music / sleep / dead / bottle
 * 30-minute rolling window counts shown live.
 * One tap locks in your read. Cooldown resets hourly (server enforced).
 *
 * "No rating, no effort — just your gut in one tap."
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, Animated,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { ed, edType, edRadius } from '../theme/editorial';
import { useVibeStore } from '../store/vibeStore';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// The reaction vocabulary. Keys are the server's; the faces are Ionicons
// with a word, so the row reads the same on every phone (no emoji as UI).
const EMOJIS: { key: string; icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { key: 'fire',   icon: 'flame-outline',         label: 'Fire' },
  { key: 'music',  icon: 'musical-notes-outline', label: 'Live' },
  { key: 'sleep',  icon: 'moon-outline',          label: 'Dead' },
  { key: 'dead',   icon: 'skull-outline',         label: 'Cooked' },
  { key: 'bottle', icon: 'wine-outline',          label: 'VIP' },
];

const DEMO_COUNTS: Record<string, number> = {
  fire: 14, music: 6, sleep: 1, dead: 3, bottle: 9,
};

interface Props {
  venueId: string;
  isDemoMode?: boolean;
}

export default function EmojiPulse({ venueId, isDemoMode }: Props) {
  const getAuthHeaders = useVibeStore(s => s.getAuthHeaders);

  const [counts, setCounts]     = useState<Record<string, number>>({});
  const [myEmoji, setMyEmoji]   = useState<string | null>(null);
  const [loading, setLoading]   = useState(true);
  const [sending, setSending]   = useState(false);

  // Per-emoji bounce animations
  const bounceAnims = useRef(
    Object.fromEntries(EMOJIS.map(e => [e.key, new Animated.Value(1)]))
  ).current;

  const fetchCounts = useCallback(async () => {
    if (isDemoMode) {
      setCounts(DEMO_COUNTS);
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/venues/${venueId}/emoji-pulse`);
      if (res.ok) {
        const data = await res.json();
        setCounts(data.counts ?? {});
      }
    } catch {}
    setLoading(false);
  }, [venueId, isDemoMode]);

  useEffect(() => {
    fetchCounts();
    // Refresh every 90 seconds
    const interval = setInterval(fetchCounts, 90_000);
    return () => clearInterval(interval);
  }, [fetchCounts]);

  const handleTap = async (emojiKey: string) => {
    if (sending) return;
    // haptic: select (one reaction picked)
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Bounce animation
    Animated.sequence([
      Animated.spring(bounceAnims[emojiKey], { toValue: 1.45, useNativeDriver: true, tension: 300, friction: 5 }),
      Animated.spring(bounceAnims[emojiKey], { toValue: 1,    useNativeDriver: true, tension: 200, friction: 8 }),
    ]).start();

    // Optimistic update
    const prev = myEmoji;
    const isToggle = myEmoji === emojiKey;

    setCounts(c => {
      const next = { ...c };
      if (prev && prev !== emojiKey) next[prev] = Math.max(0, (next[prev] ?? 0) - 1);
      if (isToggle) {
        next[emojiKey] = Math.max(0, (next[emojiKey] ?? 0) - 1);
      } else {
        next[emojiKey] = (next[emojiKey] ?? 0) + 1;
      }
      return next;
    });
    setMyEmoji(isToggle ? null : emojiKey);

    if (isDemoMode) return;

    setSending(true);
    try {
      await fetch(`${API_URL}/api/venues/${venueId}/emoji-pulse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ emoji: emojiKey }),
      });
    } catch {}
    setSending(false);
  };

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <Text style={edType.kicker}>Pulse</Text>
        <Text style={styles.totalPill}>
          {total > 0 ? `${total} reaction${total === 1 ? '' : 's'} · last 30 min` : 'One tap, your gut read'}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator color={ed.inkFaint} size="small" style={{ marginVertical: 10 }} />
      ) : (
        <View style={styles.emojiRow}>
          {EMOJIS.map(e => {
            const count  = counts[e.key] ?? 0;
            const active = myEmoji === e.key;
            return (
              <TouchableOpacity
                key={e.key}
                onPress={() => handleTap(e.key)}
                activeOpacity={0.75}
                style={[styles.emojiBtn, active && styles.emojiBtnOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${e.label}${count > 0 ? `, ${count}` : ''}`}
              >
                <Animated.View style={{ transform: [{ scale: bounceAnims[e.key] }] }}>
                  <Ionicons name={e.icon} size={20} color={active ? ed.pink : ed.ink} />
                </Animated.View>
                <Text style={[styles.btnLabel, active && { color: ed.ink }]}>{e.label}</Text>
                <Text style={[styles.count, active && { color: ed.pink }]}>{count > 0 ? count : ' '}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: ed.surface,
    borderRadius: edRadius.md,
    padding: 18,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  totalPill: { fontSize: 13, color: ed.inkFaint },
  emojiRow: { flexDirection: 'row', gap: 6 },
  emojiBtn: {
    flex: 1,
    alignItems: 'center',
    minHeight: 72,
    paddingVertical: 10,
    borderRadius: edRadius.sm,
    backgroundColor: ed.raised,
    gap: 4,
  },
  emojiBtnOn: { backgroundColor: ed.pinkSoft },
  btnLabel: { fontSize: 11, fontWeight: '600', color: ed.inkSoft },
  count: { fontSize: 12, fontWeight: '700', color: ed.inkSoft },
});
