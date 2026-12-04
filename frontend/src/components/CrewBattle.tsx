/**
 * CrewBattle: cross-venue tap-off between two crews (G8, Editorial Night).
 *
 * Captain issues a challenge to another crew by invite code.
 * All members tap for their side. Rate-limited to 1 tap per 5 seconds.
 * 30-minute battle. Winner crew earns bragging rights + clout bonus.
 *
 * States:
 *   no battle  → "Challenge a crew" for the captain, "No active battle" for members
 *   pending    → challenger sees "Waiting for acceptance", opponent sees "Accept" button
 *   active     → live tap arena with real-time taps & countdown
 *   ended      → result card showing winner/loser/tie
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, Animated, StyleSheet,
  Modal, TextInput, ActivityIndicator, Dimensions, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import haptic from '../utils/haptics';
import { useVibeStore } from '../store/vibeStore';
import { ed, edType, edRadius } from '../theme/editorial';

const { height: SCREEN_H } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

interface BattleSide {
  id: string;
  name: string;
  venue_name: string;
  taps: number;
  share: number;
}

interface CrewBattleData {
  id: string;
  status: 'pending' | 'active' | 'ended';
  seconds_left: number | null;
  crew_a: BattleSide;
  crew_b: BattleSide;
  total_taps: number;
  winner: 'a' | 'b' | 'tie' | null;
}

interface Props {
  crewId: string;
  crewName: string;
  isCaptain: boolean;
  isDemoMode?: boolean;
}

// ── Demo data ─────────────────────────────────────────────────────────────────
// Side a is the demo crew (Lagos Night Owls, captain checked in at Quilox, as in
// DEMO_CREW); side b is Night Wolves at Escape. Both venues are in demoData.
function demoBattle(crewName: string): CrewBattleData {
  return {
    id: 'demo-battle-1',
    status: 'active',
    seconds_left: 912,
    crew_a: { id: 'demo_crew_001', name: crewName || 'Lagos Night Owls', venue_name: 'Quilox Nightclub', taps: 47, share: 61 },
    crew_b: { id: 'demo_crew_wolves', name: 'Night Wolves', venue_name: 'Escape Nightclub', taps: 30, share: 39 },
    total_taps: 77,
    winner: null,
  };
}

export default function CrewBattle({ crewId, crewName, isCaptain, isDemoMode }: Props) {
  const getAuthHeaders = useVibeStore(s => s.getAuthHeaders);

  const [battle, setBattle] = useState<CrewBattleData | null>(null);
  const [mySide, setMySide] = useState<'a' | 'b' | null>(null);
  const [loading, setLoading] = useState(true);
  const [tapping, setTapping] = useState(false);
  const [tapCooldown, setTapCooldown] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showChallenge, setShowChallenge] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [challenging, setChallenging] = useState(false);
  const [accepting, setAccepting] = useState(false);

  // Animations
  const myPulse  = useRef(new Animated.Value(1)).current;
  const oppPulse = useRef(new Animated.Value(1)).current;
  const barAnim  = useRef(new Animated.Value(0.5)).current;

  // Cooldown ticker
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchBattle = useCallback(async () => {
    if (isDemoMode) {
      // Keep demo taps across the 8-second poll, like the server would.
      setBattle(b => b ?? demoBattle(crewName));
      setMySide('a');
      setTimeLeft(t => t || 912);
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/crew-battles/active`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const d = await res.json();
        setBattle(d.battle);
        setMySide(d.my_side ?? null);
        if (d.battle?.seconds_left) setTimeLeft(d.battle.seconds_left);
      }
    } catch {}
    setLoading(false);
  }, [isDemoMode, getAuthHeaders, crewName]);

  // Initial load + poll every 8 seconds
  useEffect(() => {
    fetchBattle();
    const interval = setInterval(fetchBattle, 8_000);
    return () => clearInterval(interval);
  }, [fetchBattle]);

  // Countdown timer
  useEffect(() => {
    if (battle?.status !== 'active' || !battle.seconds_left) return;
    const interval = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(interval); fetchBattle(); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [battle?.id, battle?.status]);

  // Bar animation on share change
  useEffect(() => {
    if (!battle) return;
    const shareA = (mySide === 'a' ? battle.crew_a.share : battle.crew_b.share) / 100;
    Animated.spring(barAnim, { toValue: shareA, tension: 50, friction: 12, useNativeDriver: false }).start();
  }, [battle?.crew_a.taps, battle?.crew_b.taps, mySide]);

  const tapPulseAnim = (anim: Animated.Value) => {
    Animated.sequence([
      Animated.timing(anim, { toValue: 1.14, duration: 100, useNativeDriver: true }),
      Animated.spring(anim,  { toValue: 1, tension: 80, friction: 8, useNativeDriver: true }),
    ]).start();
  };

  const handleTap = async () => {
    if (!battle || tapping || tapCooldown > 0) return;
    haptic.tap();
    if (isDemoMode) {
      tapPulseAnim(myPulse);
      setBattle(b => {
        if (!b) return b;
        const a = b.crew_a.taps + 1;
        const total = b.total_taps + 1;
        const share = Math.round((a / total) * 100);
        return { ...b, crew_a: { ...b.crew_a, taps: a, share }, crew_b: { ...b.crew_b, share: 100 - share }, total_taps: total };
      });
      startCooldown();
      return;
    }
    setTapping(true);
    tapPulseAnim(myPulse);
    try {
      const res = await fetch(`${API_URL}/api/crew-battles/${battle.id}/tap`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const d = await res.json();
      if (res.ok) {
        setBattle(d.battle);
        setMySide(d.my_side);
        startCooldown();
      } else if (res.status === 429) {
        startCooldown();
      } else {
        Alert.alert('Error', d.detail || 'Tap failed');
      }
    } catch {}
    setTapping(false);
  };

  const startCooldown = () => {
    setTapCooldown(5);
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    cooldownRef.current = setInterval(() => {
      setTapCooldown(c => {
        if (c <= 1) { clearInterval(cooldownRef.current!); return 0; }
        return c - 1;
      });
    }, 1000);
  };

  const handleChallenge = async () => {
    const code = inviteInput.trim().toUpperCase();
    if (code.length < 4) { Alert.alert('Enter the enemy crew\'s invite code'); return; }
    setChallenging(true);
    try {
      const res = await fetch(`${API_URL}/api/crew-battles/challenge`, {
        method: 'POST',
        headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ invite_code: code }),
      });
      const d = await res.json();
      if (res.ok) {
        haptic.success();
        setBattle(d.battle);
        setMySide('a');
        setShowChallenge(false);
        setInviteInput('');
      } else {
        Alert.alert('Challenge failed', d.detail || 'Unknown error');
      }
    } catch { Alert.alert('Network error'); }
    setChallenging(false);
  };

  const handleAccept = async () => {
    if (!battle) return;
    setAccepting(true);
    try {
      const res = await fetch(`${API_URL}/api/crew-battles/${battle.id}/accept`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const d = await res.json();
      if (res.ok) {
        haptic.success();
        setBattle(d.battle);
      } else {
        Alert.alert('Error', d.detail);
      }
    } catch {}
    setAccepting(false);
  };

  if (loading) return (
    <View style={styles.loadingCard}><ActivityIndicator size="small" color={ed.inkSoft} /></View>
  );

  // ── No active battle ────────────────────────────────────────────────────────
  if (!battle) {
    return (
      <>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={edType.kicker}>Crew battle</Text>
          </View>
          <View style={styles.noBattleWrap}>
            <Text style={edType.bodyStrong}>No battle on</Text>
            {isCaptain && (
              // haptic: none (opens a sheet)
              <TouchableOpacity
                style={styles.challengeBtn}
                onPress={() => setShowChallenge(true)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Challenge a crew"
              >
                <Ionicons name="flash-outline" size={16} color={ed.ink} />
                <Text style={styles.challengeBtnText}>Challenge a crew</Text>
              </TouchableOpacity>
            )}
            {!isCaptain && (
              <Text style={styles.noBattleSub}>Your captain can issue a challenge</Text>
            )}
          </View>
        </View>

        <ChallengeModal
          visible={showChallenge}
          inviteInput={inviteInput}
          onChangeInput={setInviteInput}
          onChallenge={handleChallenge}
          onClose={() => { setShowChallenge(false); setInviteInput(''); }}
          loading={challenging}
        />
      </>
    );
  }

  const mySideData  = mySide === 'a' ? battle.crew_a : battle.crew_b;
  const oppSideData = mySide === 'a' ? battle.crew_b : battle.crew_a;
  const isEnded = battle.status === 'ended' || timeLeft === 0;
  const isPending = battle.status === 'pending';
  const iAmChallenged = isPending && mySide === 'b';

  const myTapShare = barAnim;
  const oppTapShare = barAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  const winnerName =
    battle.winner === 'tie' ? 'A tie'
    : `${battle.winner === mySide ? mySideData.name : oppSideData.name} won`;
  const winnerColor = battle.winner === mySide ? ed.success : battle.winner === 'tie' ? ed.gold : ed.inkSoft;

  return (
    <>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={edType.kicker}>Crew battle</Text>
          <View style={styles.statusPill}>
            {isPending ? (
              <Text style={styles.statusText}>Waiting</Text>
            ) : isEnded ? (
              <Text style={styles.statusText}>Ended</Text>
            ) : (
              <>
                <Ionicons name="time-outline" size={12} color={ed.inkSoft} />
                <Text style={styles.statusText}>{formatTime(timeLeft)} left</Text>
              </>
            )}
          </View>
        </View>

        {/* Pending: accept challenge */}
        {isPending && iAmChallenged && (
          <View style={styles.acceptWrap}>
            <Text style={styles.acceptTitle}>{oppSideData.name} challenged your crew</Text>
            <Text style={styles.acceptSub}>{oppSideData.venue_name} vs {mySideData.venue_name}</Text>
            {/* haptic: success when accepted */}
            <TouchableOpacity
              style={styles.acceptBtn}
              onPress={handleAccept}
              disabled={accepting}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Accept the battle"
            >
              {accepting ? <ActivityIndicator size="small" color={ed.bg} /> : (
                <Text style={styles.acceptBtnText}>Accept the battle</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {isPending && !iAmChallenged && (
          <View style={styles.waitingWrap}>
            <ActivityIndicator size="small" color={ed.inkSoft} />
            <Text style={styles.waitingText}>Waiting for {oppSideData.name} to accept</Text>
          </View>
        )}

        {/* Active / Ended: arena */}
        {!isPending && (
          <>
            {/* Venue labels */}
            <View style={styles.venueRow}>
              <Text style={styles.venueLabel} numberOfLines={1}>{mySideData.venue_name}</Text>
              <Text style={styles.vsSmall}>vs</Text>
              <Text style={[styles.venueLabel, { textAlign: 'right' }]} numberOfLines={1}>{oppSideData.venue_name}</Text>
            </View>

            {/* Tap counts */}
            <View style={styles.tapsRow}>
              <Animated.View style={{ flex: 1, transform: [{ scale: myPulse }] }}>
                {/* haptic: tap */}
                <TouchableOpacity
                  style={[styles.tapBlock, !isEnded && styles.tapBlockLive]}
                  onPress={handleTap}
                  disabled={isEnded || tapping || tapCooldown > 0}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={isEnded ? `${mySideData.name}, ${mySideData.taps} taps` : `Tap for ${mySideData.name}`}
                >
                  <Text style={styles.tapCount}>{mySideData.taps}</Text>
                  <Text style={styles.tapCrewName}>{mySideData.name}</Text>
                  {!isEnded && (
                    <View style={styles.tapCta}>
                      {tapCooldown > 0 ? (
                        <Text style={styles.cooldownText}>{tapCooldown}s</Text>
                      ) : (
                        <>
                          <Ionicons name="flash" size={12} color={ed.bg} />
                          <Text style={styles.tapCtaText}>Tap</Text>
                        </>
                      )}
                    </View>
                  )}
                </TouchableOpacity>
              </Animated.View>

              <Text style={styles.vsText}>vs</Text>

              <Animated.View style={{ flex: 1, transform: [{ scale: oppPulse }] }}>
                <View style={styles.tapBlock}>
                  <Text style={styles.tapCount}>{oppSideData.taps}</Text>
                  <Text style={styles.tapCrewName}>{oppSideData.name}</Text>
                </View>
              </Animated.View>
            </View>

            {/* Progress bar */}
            <View style={styles.progressTrack}>
              <Animated.View style={[
                styles.progressFillMine,
                { width: myTapShare.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
              ]} />
            </View>

            <View style={styles.shareRow}>
              <Text style={styles.shareText}>{mySideData.share}%</Text>
              <Text style={[styles.shareText, { textAlign: 'right', color: ed.inkFaint }]}>{oppSideData.share}%</Text>
            </View>

            {/* Result */}
            {isEnded && battle.winner && (
              <View style={styles.resultBadge}>
                <Text style={[styles.resultText, { color: winnerColor }]}>{winnerName}</Text>
              </View>
            )}
          </>
        )}
      </View>

      <ChallengeModal
        visible={showChallenge}
        inviteInput={inviteInput}
        onChangeInput={setInviteInput}
        onChallenge={handleChallenge}
        onClose={() => { setShowChallenge(false); setInviteInput(''); }}
        loading={challenging}
      />
    </>
  );
}

// ── Challenge modal ────────────────────────────────────────────────────────────
function ChallengeModal({
  visible, inviteInput, onChangeInput, onChallenge, onClose, loading,
}: {
  visible: boolean;
  inviteInput: string;
  onChangeInput: (v: string) => void;
  onChallenge: () => void;
  onClose: () => void;
  loading: boolean;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={modal.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} activeOpacity={1} />
        <View style={modal.sheet}>
          <View style={modal.handle} />
          <Text style={modal.title}>Challenge a crew</Text>
          <Text style={modal.sub}>Enter the other crew's invite code. Your captain's check-in is your base.</Text>
          <TextInput
            style={modal.input}
            placeholder="Invite code, e.g. ABC123"
            placeholderTextColor={ed.inkFaint}
            accessibilityLabel="The other crew's invite code"
            value={inviteInput}
            onChangeText={v => onChangeInput(v.toUpperCase())}
            autoCapitalize="characters"
            maxLength={8}
          />
          {/* haptic: success when sent */}
          <TouchableOpacity
            style={[modal.btn, loading && { opacity: 0.6 }]}
            onPress={onChallenge}
            disabled={loading}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Send challenge"
          >
            {loading
              ? <ActivityIndicator size="small" color={ed.bg} />
              : <Text style={modal.btnText}>Send challenge</Text>
            }
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// Styles (G8 Editorial Night)
const card = { backgroundColor: ed.surface, borderRadius: edRadius.md, borderWidth: 1, borderColor: ed.line, marginTop: 12 } as const;

const styles = StyleSheet.create({
  container: { ...card, padding: 16 },
  loadingCard: { ...card, padding: 20, alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: edRadius.pill, paddingHorizontal: 10, height: 26, backgroundColor: ed.raised },
  statusText: { fontSize: 12, fontWeight: '600', color: ed.inkSoft },

  noBattleWrap: { alignItems: 'center', paddingVertical: 8, gap: 10 },
  noBattleSub: { ...edType.caption, textAlign: 'center' },
  challengeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44,
    borderWidth: 1, borderColor: ed.lineStrong, borderRadius: edRadius.pill, paddingHorizontal: 18,
  },
  challengeBtnText: { fontSize: 14, fontWeight: '600', color: ed.ink },

  acceptWrap: { alignItems: 'center', gap: 6, paddingVertical: 4 },
  acceptTitle: { ...edType.bodyStrong, textAlign: 'center' },
  acceptSub: { ...edType.caption, textAlign: 'center' },
  acceptBtn: {
    minHeight: 48, justifyContent: 'center', alignItems: 'center',
    backgroundColor: ed.ink, borderRadius: edRadius.pill, paddingHorizontal: 24, marginTop: 8,
  },
  acceptBtnText: { fontSize: 15, fontWeight: '700', color: ed.bg },

  waitingWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, justifyContent: 'center' },
  waitingText: { ...edType.caption },

  venueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 6 },
  venueLabel: { flex: 1, fontSize: 13, color: ed.inkSoft, fontWeight: '600' },
  vsSmall: { fontSize: 12, color: ed.inkFaint, fontWeight: '600' },

  tapsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  tapBlock: {
    flex: 1, borderWidth: 1, borderColor: ed.line, borderRadius: edRadius.md,
    paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', gap: 4, backgroundColor: ed.bg,
  },
  tapBlockLive: { borderColor: ed.lineStrong },
  tapCount: { fontSize: 32, fontWeight: '700', color: ed.ink, lineHeight: 36 },
  tapCrewName: { fontSize: 12, color: ed.inkSoft, fontWeight: '600', textAlign: 'center' },
  tapCta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, height: 28, paddingHorizontal: 14, borderRadius: edRadius.pill, backgroundColor: ed.ink },
  tapCtaText: { fontSize: 13, fontWeight: '700', color: ed.bg },
  cooldownText: { fontSize: 13, fontWeight: '600', color: ed.bg },
  vsText: { fontSize: 14, fontWeight: '600', color: ed.inkFaint },

  progressTrack: { height: 4, backgroundColor: ed.raised, borderRadius: 2, overflow: 'hidden', marginBottom: 6 },
  progressFillMine: { height: 4, borderRadius: 2, backgroundColor: ed.ink },
  shareRow: { flexDirection: 'row', justifyContent: 'space-between' },
  shareText: { fontSize: 12, fontWeight: '700', color: ed.ink },

  resultBadge: { marginTop: 12, borderRadius: edRadius.pill, backgroundColor: ed.raised, height: 36, alignItems: 'center', justifyContent: 'center' },
  resultText: { fontSize: 14, fontWeight: '700' },
});

const modal = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: ed.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: ed.line, padding: 24, paddingBottom: 40 },
  handle: { width: 40, height: 4, backgroundColor: ed.lineStrong, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  title: { ...edType.title, marginBottom: 6 },
  sub: { ...edType.caption, marginBottom: 20 },
  input: {
    height: 56, backgroundColor: ed.bg, borderWidth: 1, borderColor: ed.lineStrong, borderRadius: edRadius.md,
    paddingHorizontal: 16, fontSize: 18, fontWeight: '700', color: ed.ink, letterSpacing: 3,
    marginBottom: 16, textAlign: 'center',
  },
  btn: { height: 52, borderRadius: edRadius.pill, backgroundColor: ed.ink, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '700', color: ed.bg },
});
