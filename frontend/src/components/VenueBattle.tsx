/**
 * VenueBattle — real-time tap-off between two venues.
 *
 * Two venues go head-to-head. Tap your side. Every bolt counts.
 * 30-minute window. One tap per scout per battle.
 * Expand button opens fullscreen arena mode.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, Animated, StyleSheet,
  ActivityIndicator, Modal, Dimensions,
} from 'react-native';


const { height: SCREEN_H } = Dimensions.get('window');
import { Ionicons } from '@expo/vector-icons';
import { ed, edType, edRadius } from '../theme/editorial';
import { ENERGY_COLORS as LADDER, asEnergyState } from '../theme/energy';
import * as Haptics from 'expo-haptics';
import { useVibeStore } from '../store/vibeStore';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

// The shared ladder: a side reads in the same colour as that venue everywhere else. Peak is gold.
const energyInk = (level: string) => LADDER[asEnergyState(level)];

interface BattleVenue {
  id: string;
  name: string;
  area: string;
  energy_level: string;
  vibe_score: number;
  taps: number;
  share: number;
}

interface Battle {
  id: string;
  status: 'active' | 'ended';
  seconds_left: number;
  venue_a: BattleVenue;
  venue_b: BattleVenue;
  total_taps: number;
  winner: 'a' | 'b' | 'tie' | null;
}

const DEMO_BATTLE: Battle = {
  id: 'demo1',
  status: 'active',
  seconds_left: 847,
  // The demo city's own venues at their own sample scores (src/data/demoData.ts).
  venue_a: { id: 'demo_venue_escape', name: 'Escape Nightclub', area: 'Victoria Island', energy_level: 'peak', vibe_score: 94, taps: 143, share: 62 },
  venue_b: { id: 'demo_venue_quilox', name: 'Quilox Nightclub', area: 'Victoria Island', energy_level: 'peak', vibe_score: 87, taps: 87,  share: 38 },
  total_taps: 230,
  winner: null,
};

interface Props {
  isDemoMode?: boolean;
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// ── Shared arena content ───────────────────────────────────────────────────────
function BattleArena({
  battle,
  tapped,
  tapping,
  timeLeft,
  colorA,
  colorB,
  barAnim,
  pulseA,
  pulseB,
  onTap,
  fullscreen = false,
}: {
  battle: Battle;
  tapped: 'a' | 'b' | null;
  tapping?: boolean;
  timeLeft: number;
  colorA: string;
  colorB: string;
  barAnim: Animated.Value;
  pulseA: Animated.Value;
  pulseB: Animated.Value;
  onTap: (side: 'a' | 'b') => void;
  fullscreen?: boolean;
}) {
  const isEnded = battle.status === 'ended' || timeLeft === 0;

  return (
    <View style={fullscreen ? fs.arenaWrap : undefined}>
      {/* Arena row */}
      <View style={[styles.arenaRow, fullscreen && fs.arenaRow]}>
        {/* Venue A */}
        <Animated.View style={[styles.venueBlock, { transform: [{ scale: pulseA }] }]}>
          <TouchableOpacity
            style={[
              styles.venueTapBtn,
              fullscreen && fs.tapBtn,
              tapped === 'a' && styles.venueTapBtnOn,
            ]}
            // haptic: select (your side picked)
            onPress={() => onTap('a')}
            activeOpacity={0.7}
            disabled={!!tapped || isEnded}
            accessibilityRole="button"
            accessibilityLabel={`Back ${battle.venue_a.name}, ${battle.venue_a.taps} bolts`}
          >
            <Text style={[styles.venueTapNum, fullscreen && fs.tapNum, { color: colorA }]}>{battle.venue_a.taps}</Text>
            <Ionicons name="flash-outline" size={fullscreen ? 26 : 18} color={tapped === 'a' ? ed.pink : ed.inkSoft} />
            {!tapped && !isEnded && <Text style={styles.tapHintText}>Tap to back</Text>}
          </TouchableOpacity>
          <Text style={[styles.venueName, fullscreen && fs.venueName]} numberOfLines={2}>{battle.venue_a.name}</Text>
          <Text style={[styles.venueArea, fullscreen && fs.venueArea]}>{battle.venue_a.area}</Text>
          {tapped === 'a' && <Text style={styles.votedBadge}>Your pick</Text>}
        </Animated.View>

        {/* VS block */}
        <View style={styles.vsBlock}>
          <Text style={[styles.vsText, fullscreen && fs.vsText]}>VS</Text>
          <Text style={[styles.totalTaps, fullscreen && { fontSize: 13 }]}>
            {battle.total_taps} bolts
          </Text>
          {isEnded && battle.winner && (
            <View style={fs.winnerBadge}>
              <Text style={fs.winnerText}>
                {battle.winner === 'tie' ? 'Tie' : `${(battle.winner === 'a' ? battle.venue_a : battle.venue_b).name.split(' ')[0]} wins`}
              </Text>
            </View>
          )}
        </View>

        {/* Venue B */}
        <Animated.View style={[styles.venueBlock, { transform: [{ scale: pulseB }] }]}>
          <TouchableOpacity
            style={[
              styles.venueTapBtn,
              fullscreen && fs.tapBtn,
              tapped === 'b' && styles.venueTapBtnOn,
            ]}
            // haptic: select (your side picked)
            onPress={() => onTap('b')}
            activeOpacity={0.7}
            disabled={!!tapped || isEnded}
            accessibilityRole="button"
            accessibilityLabel={`Back ${battle.venue_b.name}, ${battle.venue_b.taps} bolts`}
          >
            <Text style={[styles.venueTapNum, fullscreen && fs.tapNum, { color: colorB }]}>{battle.venue_b.taps}</Text>
            <Ionicons name="flash-outline" size={fullscreen ? 26 : 18} color={tapped === 'b' ? ed.pink : ed.inkSoft} />
            {!tapped && !isEnded && <Text style={styles.tapHintText}>Tap to back</Text>}
          </TouchableOpacity>
          <Text style={[styles.venueName, fullscreen && fs.venueName]} numberOfLines={2}>{battle.venue_b.name}</Text>
          <Text style={[styles.venueArea, fullscreen && fs.venueArea]}>{battle.venue_b.area}</Text>
          {tapped === 'b' && <Text style={styles.votedBadge}>Your pick</Text>}
        </Animated.View>
      </View>

      {/* Progress bar */}
      <View style={[styles.progressTrack, fullscreen && fs.progressTrack]}>
        <Animated.View style={[
          styles.progressFillA,
          {
            width: barAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            backgroundColor: colorA,
          },
        ]} />
      </View>

      <View style={styles.shareRow}>
        <Text style={[styles.shareText, fullscreen && fs.shareText, { color: colorA }]}>
          {battle.venue_a.name.split(' ')[0]} {battle.venue_a.share}%
        </Text>
        <Text style={[styles.shareText, fullscreen && fs.shareText, { color: colorB }]}>
          {battle.venue_b.share}% {battle.venue_b.name.split(' ')[0]}
        </Text>
      </View>

      {!tapped && !isEnded && (
        <Text style={[styles.cta, fullscreen && fs.cta]}>Tap a venue to cast your bolt</Text>
      )}
    </View>
  );
}

export default function VenueBattle({ isDemoMode }: Props) {
  const getAuthHeaders = useVibeStore(s => s.getAuthHeaders);
  const [battle, setBattle] = useState<Battle | null>(null);
  const [loading, setLoading] = useState(true);
  const [tapped, setTapped] = useState<'a' | 'b' | null>(null);
  const [tapping, setTapping] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  const barAnim = useRef(new Animated.Value(0.5)).current;
  const pulseA  = useRef(new Animated.Value(1)).current;
  const pulseB  = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isDemoMode) { setBattle(DEMO_BATTLE); setTimeLeft(DEMO_BATTLE.seconds_left); setLoading(false); return; }
    fetchBattle();
  }, [isDemoMode]);

  useEffect(() => {
    if (!battle) return;
    const shareA = battle.venue_a.share / 100;
    Animated.spring(barAnim, { toValue: shareA, tension: 50, friction: 12, useNativeDriver: false }).start();
  }, [battle?.venue_a.share]);

  useEffect(() => {
    if (!battle || battle.status === 'ended') return;
    setTimeLeft(battle.seconds_left);
    const interval = setInterval(() => {
      setTimeLeft(t => { if (t <= 1) { clearInterval(interval); return 0; } return t - 1; });
    }, 1000);
    return () => clearInterval(interval);
  }, [battle?.id]);

  useEffect(() => {
    if (timeLeft === 0 && battle && battle.status !== 'ended') fetchBattle();
  }, [timeLeft]);

  const fetchBattle = async () => {
    try {
      const res = await fetch(`${API_URL}/api/battles/active`);
      if (res.ok) {
        const d = await res.json();
        setBattle(d.battle);
        if (d.battle) setTimeLeft(d.battle.seconds_left);
      }
    } catch {}
    setLoading(false);
  };

  const tap = async (side: 'a' | 'b') => {
    if (tapped || tapping || !battle) return;
    if (isDemoMode) { setTapped(side); return; }
    setTapping(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const pulse = side === 'a' ? pulseA : pulseB;
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1.15, duration: 120, useNativeDriver: true }),
      Animated.spring(pulse, { toValue: 1, tension: 80, friction: 8, useNativeDriver: true }),
    ]).start();
    try {
      const res = await fetch(`${API_URL}/api/battles/${battle.id}/tap/${side}`, {
        method: 'POST', headers: getAuthHeaders(),
      });
      if (res.ok) { const d = await res.json(); setBattle(d.battle); setTapped(side); }
      else if (res.status === 429) { setTapped(side); }
    } catch {}
    setTapping(false);
  };

  if (loading) return (
    <View style={styles.loadingCard}><ActivityIndicator size="small" color={ed.inkFaint} /></View>
  );
  if (!battle) return null;

  const isEnded = battle.status === 'ended' || timeLeft === 0;
  const colorA = energyInk(battle.venue_a.energy_level);
  const colorB = energyInk(battle.venue_b.energy_level);

  const timerLabel = isEnded
    ? (battle.winner === 'tie' ? 'Tie' : battle.winner === 'a' ? battle.venue_a.name.split(' ')[0] + ' wins' : battle.venue_b.name.split(' ')[0] + ' wins')
    : formatTime(timeLeft);

  return (
    <>
      <View style={styles.container}>
        {/* Card header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
          </View>
          <View style={styles.headerRight}>
            <View style={styles.timerPill}>
              <Ionicons name={isEnded ? 'checkmark-circle-outline' : 'time-outline'} size={14} color={isEnded ? ed.success : ed.inkSoft} />
              <Text style={[styles.timerText, { color: isEnded ? ed.success : ed.ink }]}>{isEnded ? timerLabel : `${timerLabel} left`}</Text>
            </View>
            <TouchableOpacity
              style={styles.expandBtn}
              // haptic: none (opens a sheet). Existing call kept for the helper pass.
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setFullscreen(true); }}
              accessibilityRole="button"
              accessibilityLabel="Open the battle full screen"
            >
              <Ionicons name="expand-outline" size={18} color={ed.inkSoft} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Mini arena */}
        <BattleArena
          battle={battle} tapped={tapped} timeLeft={timeLeft}
          colorA={colorA} colorB={colorB} barAnim={barAnim} pulseA={pulseA} pulseB={pulseB}
          onTap={tap}
        />
      </View>

      {/* 82% bottom-sheet modal */}
      <Modal visible={fullscreen} transparent animationType="slide" onRequestClose={() => setFullscreen(false)}>
        <View style={fs.overlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setFullscreen(false)} activeOpacity={1} />
          <View style={fs.sheet}>
            {/* Handle */}
            <View style={fs.handle} />
            {/* FS Header */}
            <View style={fs.header}>
              <View style={styles.headerLeft}>
                <Text style={fs.headerLabel}>Venue battle</Text>
              </View>
              <View style={styles.headerRight}>
                <View style={styles.timerPill}>
                  <Ionicons name={isEnded ? 'checkmark-circle-outline' : 'time-outline'} size={14} color={isEnded ? ed.success : ed.inkSoft} />
                  <Text style={[fs.timerText, { color: isEnded ? ed.success : ed.ink }]}>{timerLabel}</Text>
                </View>
                <TouchableOpacity style={fs.closeBtn} onPress={() => setFullscreen(false)} accessibilityRole="button" accessibilityLabel="Close">
                  <Ionicons name="close" size={22} color={ed.ink} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Full arena */}
            <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20 }}>
              <BattleArena
                battle={battle} tapped={tapped} timeLeft={timeLeft}
                colorA={colorA} colorB={colorB} barAnim={barAnim} pulseA={pulseA} pulseB={pulseB}
                onTap={tap} fullscreen
              />
            </View>

            {/* Footer */}
            <View style={fs.footer}>
              <Text style={fs.footerText}>The city decides the winner · {battle.total_taps} bolts cast</Text>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: ed.surface, borderRadius: edRadius.md, padding: 16, marginHorizontal: 16, marginTop: 0,
  },
  loadingCard: {
    marginHorizontal: 16, marginTop: 0, padding: 20, alignItems: 'center',
    backgroundColor: ed.surface, borderRadius: edRadius.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timerPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: ed.raised, borderRadius: edRadius.pill, paddingHorizontal: 12, height: 32,
  },
  timerText: { fontSize: 13, fontWeight: '600' },
  expandBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: ed.raised,
    justifyContent: 'center', alignItems: 'center',
  },
  arenaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  venueBlock: { flex: 1, alignItems: 'center', gap: 4 },
  venueTapBtn: {
    width: '100%', borderRadius: edRadius.md, backgroundColor: ed.raised,
    paddingVertical: 14, alignItems: 'center', gap: 4,
  },
  venueTapBtnOn: { backgroundColor: ed.pinkSoft },
  venueTapNum: { fontSize: 28, fontWeight: '700', lineHeight: 32 },
  tapHintText: { fontSize: 12, fontWeight: '600', color: ed.inkSoft },
  venueName: { fontSize: 13, fontWeight: '600', color: ed.ink, textAlign: 'center', lineHeight: 18, marginTop: 4 },
  venueArea: { fontSize: 12, color: ed.inkFaint, textAlign: 'center' },
  votedBadge: { fontSize: 12, fontWeight: '700', color: ed.pink },
  vsBlock: { alignItems: 'center', gap: 4 },
  vsText: { fontSize: 15, fontWeight: '700', color: ed.inkSoft },
  totalTaps: { fontSize: 12, color: ed.inkFaint },
  progressTrack: { height: 6, backgroundColor: ed.raised, borderRadius: 3, overflow: 'hidden', marginBottom: 8 },
  progressFillA: { height: 6, borderRadius: 3 },
  shareRow: { flexDirection: 'row', justifyContent: 'space-between' },
  shareText: { fontSize: 13, fontWeight: '700' },
  cta: { fontSize: 13, color: ed.inkSoft, textAlign: 'center', marginTop: 10 },
});

// Fullscreen-specific overrides
const fs = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    height: SCREEN_H * 0.82, backgroundColor: ed.bg,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden',
  },
  handle: { width: 40, height: 4, backgroundColor: ed.lineStrong, borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: ed.line,
  },
  headerLabel: { ...edType.title },
  timerText: { fontSize: 15, fontWeight: '600' },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: ed.raised, justifyContent: 'center', alignItems: 'center' },
  arenaWrap: { paddingVertical: 20 },
  arenaRow: { gap: 16, marginBottom: 32 },
  tapBtn: { paddingVertical: 36, borderRadius: 20 },
  tapNum: { fontSize: 44, lineHeight: 48 },
  venueName: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  venueArea: { fontSize: 13 },
  vsText: { fontSize: 20, fontWeight: '700' },
  progressTrack: { height: 8, borderRadius: 4, marginBottom: 10, marginHorizontal: 0 },
  shareText: { fontSize: 15, fontWeight: '700' },
  cta: { fontSize: 15, color: ed.inkSoft, textAlign: 'center', marginTop: 16 },
  winnerBadge: { marginTop: 8, backgroundColor: 'rgba(123,216,143,0.12)', borderRadius: edRadius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  winnerText: { fontSize: 12, fontWeight: '700', color: ed.success },
  footer: { paddingVertical: 16, alignItems: 'center', borderTopWidth: 1, borderTopColor: ed.line },
  footerText: { fontSize: 13, color: ed.inkFaint },
});
