/**
 * ScoutHeatChip — compact heat level strip for the home feed header.
 * Always visible above the explore feed. Taps through to profile.
 * This is the persistent signal that "you are in a game worth playing."
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ed, edRadius } from '../theme/editorial';
import { useRouter } from 'expo-router';
import { useVibeStore } from '../store/vibeStore';
import { DEMO_HEAT } from './ScoutHeatCard';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const LEVEL_ICONS: Record<string, string> = {
  shadow: 'eye-off', rising: 'trending-up', scene_maker: 'star', hot: 'flame', vibe_god: 'flash',
};

export default function ScoutHeatChip() {
  const router         = useRouter();
  const user           = useVibeStore(s => s.user);
  const getAuthHeaders = useVibeStore(s => s.getAuthHeaders);
  const isDemoMode     = useVibeStore(s => s.isDemoMode);

  const [heat, setHeat] = useState(isDemoMode ? DEMO_HEAT : null);
  const barAnim  = useRef(new Animated.Value(isDemoMode ? DEMO_HEAT.heat_progress : 0)).current;
  const glowAnim = useRef(new Animated.Value(0.6)).current;
  const bumpAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isDemoMode) { setHeat(DEMO_HEAT); return; }
    if (!user?.id) return;
    fetch(`${API_URL}/api/users/${user.id}/heat`, { headers: getAuthHeaders() })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setHeat(data); })
      .catch(() => {});
  }, [user?.id, isDemoMode]);

  const _level    = (heat as any)?.heat_level ?? 'cold';
  const _progress = (heat as any)?.heat_progress ?? 0;

  useEffect(() => {
    if (!heat) return;
    Animated.spring(barAnim, { toValue: _progress, tension: 60, friction: 12, useNativeDriver: false }).start();
    Animated.sequence([
      Animated.timing(bumpAnim, { toValue: 1.06, duration: 150, useNativeDriver: true }),
      Animated.spring(bumpAnim, { toValue: 1, tension: 200, friction: 6, useNativeDriver: true }),
    ]).start();
  }, [_level]);

  // Glow pulse for hot/on_fire
  useEffect(() => {
    if (!heat || !['hot', 'on_fire', 'vibe_god'].includes(_level)) { glowAnim.setValue(0.7); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(glowAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(glowAnim, { toValue: 0.4, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [_level]);

  if (!heat) return null;

  // The backend emits heat_ keys; aura_ aliases remain only for old clients.
  const d         = heat as any;
  const color     = d.heat_color ?? d.heat_color ?? '#3A3A4E';
  const label     = (d.heat_label ?? d.heat_label ?? 'Cold') as string;
  const level     = (d.heat_level ?? d.heat_level ?? 'cold') as string;
  const progress  = (d.heat_progress ?? d.heat_progress ?? 0) as number;
  const iconName  = (LEVEL_ICONS[level] ?? 'star') as any;
  const pct       = Math.round(progress * 100);

  return (
    <TouchableOpacity
      onPress={() => router.push('/(public)/profile')}
      activeOpacity={0.8}
      style={styles.wrapper}
      accessibilityRole="button"
      accessibilityLabel={`Tonight's heat: ${label}, ${pct}%. Open profile`}
    >
      <Animated.View style={[styles.chip, { transform: [{ scale: bumpAnim }] }]}>
        {/* Icon */}
        <Animated.View style={[styles.iconWrap, { backgroundColor: color + '20', opacity: glowAnim }]}>
          <Ionicons name={iconName} size={13} color={color} />
        </Animated.View>

        {/* Label */}
        <View style={styles.textBlock}>
          <Text style={[styles.levelName, { color }]} numberOfLines={1}>{label}</Text>
          <Text style={styles.subLabel} numberOfLines={1}>Tonight's heat</Text>
        </View>

        {/* Mini progress bar */}
        <View style={styles.barTrack}>
          <Animated.View style={[styles.barFill, {
            width: barAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            backgroundColor: color,
          }]} />
        </View>

        {/* Pct */}
        <Text style={styles.pctText}>{pct}%</Text>

        <Ionicons name="chevron-forward" size={16} color={ed.inkFaint} />
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrapper:   { marginHorizontal: 16, marginTop: 6, marginBottom: 2 },
  chip:      {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56,
    backgroundColor: ed.raised, borderRadius: edRadius.md,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  iconWrap:  { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  // flexShrink 0, not flex 0: with flex 0 Android could squeeze the block to
  // one glyph wide and the label rendered as a column of letters.
  textBlock: { flexShrink: 0 },
  levelName: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  subLabel:  { fontSize: 12, lineHeight: 16, color: ed.inkFaint },
  barTrack:  { flex: 1, minWidth: 24, height: 4, backgroundColor: ed.surface, borderRadius: 2, overflow: 'hidden' },
  barFill:   { height: 4, borderRadius: 2 },
  pctText:   { fontSize: 13, fontWeight: '600', color: ed.inkSoft },
});
