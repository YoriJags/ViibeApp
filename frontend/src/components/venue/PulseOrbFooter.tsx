/**
 * The venue footer (docs/design/actions, direction C): a glossy orb that wears
 * the room's own energy colour, ringed by the reading. "I'm here" on the left,
 * "Go" on the right. Gloss only when a reading can be given; a blocked orb is
 * matte glass and says why. No pink, by the founder's call.
 *
 * Motion: the ring fills to the reading and the meter rises on open, one sweep
 * of light crosses the orb, a press sinks it, a blocked press shakes it, and a
 * check-in pings once. Reduce motion skips all of it.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { ed } from '../../theme/editorial';
import { energy, EnergyState } from '../../theme/tokens';
import { energyStateFor } from '../../theme/energy';
import haptic from '../../utils/haptics';

export type ReadState =
  | { kind: 'ready' }
  | { kind: 'signedout' }
  | { kind: 'far'; meters?: number }
  | { kind: 'limit'; nextAt?: string; frac?: number }; // frac: share of the wait still to go

type Props = {
  score: number | null;              // null: no reading yet
  capacity?: string | null;
  read: ReadState;
  showHere: boolean;                 // check-in offered here
  checkedIn: boolean;
  checkinLoading: boolean;
  onHere: () => void;
  onRead: () => void;                // the screen decides what a press does
  onGo: () => void;
  bottomInset: number;
};

// Gloss bodies per level: light top, the ladder fill, a darker foot.
const BODY: Record<EnergyState, [string, string, string]> = {
  peak: ['#FFE3A3', '#FFBE3B', '#E59A12'],
  lit: ['#FFA27A', '#F2492E', '#D9420B'],
  charged: ['#FF8A97', '#E23B4E', '#B82536'],
  warming: ['#E268A6', '#B3216B', '#8A1350'],
  chill: ['#9A6CE0', '#5B2A9E', '#431D7A'],
  quiet: ['#7D72A0', '#4A3F66', '#362E4D'],
};
const PEARL: [string, string, string] = ['#FFFBF0', '#E9DEC6', '#C9BB9E']; // no reading yet: neutral, not a level
const RING = 92, R = 42, CIRC = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export default function PulseOrbFooter(p: Props) {
  const level = p.score == null ? null : energyStateFor(p.score, p.capacity);
  const on = p.read.kind === 'ready';
  const body = level ? BODY[level] : PEARL;
  const darkInk = level === 'peak' || level === 'lit' || level === null;
  const ringColor = p.read.kind === 'limit' ? 'rgba(255,245,222,0.5)' : level ? energy[level].fill : '#8E7FA6';
  const ringFrac = p.read.kind === 'limit' ? (p.read.frac ?? 0) : on && p.score != null ? p.score / 100 : 0;

  const [reduce, setReduce] = useState(false);
  const fill = useRef(new Animated.Value(0)).current;
  const sheen = useRef(new Animated.Value(-1)).current;
  const press = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const ping = useRef(new Animated.Value(0)).current;
  const bars = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;

  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {}); }, []);

  // Open: the ring fills to the reading, the meter rises, then one sweep of light.
  useEffect(() => {
    if (reduce) { fill.setValue(ringFrac); bars.forEach((b) => b.setValue(1)); return; }
    fill.setValue(0); bars.forEach((b) => b.setValue(0)); sheen.setValue(-1);
    Animated.parallel([
      Animated.timing(fill, { toValue: ringFrac, duration: 900, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.stagger(70, bars.map((b) => Animated.spring(b, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }))),
    ]).start(() => {
      if (on) Animated.timing(sheen, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  }, [ringFrac, on, reduce]);

  // A check-in that lands pings once from the green dot.
  const wasIn = useRef(p.checkedIn);
  useEffect(() => {
    if (p.checkedIn && !wasIn.current) {
      haptic.success();
      if (!reduce) { ping.setValue(0); Animated.timing(ping, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }
    }
    wasIn.current = p.checkedIn;
  }, [p.checkedIn, reduce]);

  const sink = (to: number) => { if (!reduce) Animated.timing(press, { toValue: to, duration: 100, useNativeDriver: true }).start(); };
  const pressOrb = () => {
    if (on) haptic.tap();
    else {
      haptic.warn();
      if (!reduce) {
        shake.setValue(0);
        Animated.sequence([-6, 6, -4, 3, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 70, useNativeDriver: true }))).start();
      }
    }
    p.onRead();
  };

  const label = p.read.kind === 'signedout' ? 'Sign in to read'
    : p.read.kind === 'far' ? 'Get closer'
    : p.read.kind === 'limit' ? 'Read twice today'
    : p.score == null ? 'Be the first' : 'Read the room';
  const sub = p.read.kind === 'far' ? (p.read.meters ? `${p.read.meters >= 1000 ? (p.read.meters / 1000).toFixed(1) + ' km' : Math.round(p.read.meters) + ' m'} away` : 'You need to be inside')
    : p.read.kind === 'limit' ? (p.read.nextAt ? `Next at ${p.read.nextAt}` : 'Back tomorrow')
    : p.read.kind === 'signedout' ? ''
    : p.score == null ? 'No reading yet' : `The room reads ${Math.round(p.score)}`;
  const blockedIcon = p.read.kind === 'signedout' ? 'person-outline' : p.read.kind === 'far' ? 'location-outline' : 'time-outline';

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(p.bottomInset, 12) + 14 }]} pointerEvents="box-none">
      <LinearGradient colors={['rgba(10,9,13,0)', 'rgba(10,9,13,0.94)', ed.bg]} locations={[0, 0.38, 0.64]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <View style={styles.row}>
        {p.showHere ? (
          <Pressable onPress={() => { haptic.toggle(); p.onHere(); }} disabled={p.checkinLoading} style={styles.chip}
            accessibilityRole="button" accessibilityLabel={p.checkedIn ? 'Checked in. Tap to check out' : "I'm here. Check in"}>
            {p.checkinLoading ? <ActivityIndicator size="small" color={ed.ink} />
              : p.checkedIn ? (
                <View style={styles.dotWrap}>
                  <Animated.View style={[styles.ping, { opacity: ping.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }), transform: [{ scale: ping.interpolate({ inputRange: [0, 1], outputRange: [1, 3] }) }] }]} />
                  <View style={styles.dotIn} />
                </View>
              ) : <View style={styles.radar}><View style={styles.radarDot} /></View>}
            <Text style={styles.chipText}>{p.checkinLoading ? 'Checking' : p.checkedIn ? 'Checked in' : "I'm here"}</Text>
          </Pressable>
        ) : <View style={styles.spacer} />}

        <Pressable onPress={() => { haptic.tap(); p.onGo(); }} style={styles.chip} accessibilityRole="button" accessibilityLabel="Get directions">
          <Ionicons name="navigate-outline" size={17} color={ed.ink} />
          <Text style={styles.chipText}>Go</Text>
        </Pressable>
      </View>

      <View style={[styles.orbCol, { bottom: Math.max(p.bottomInset, 12) + 8 }]} pointerEvents="box-none">
        <Animated.View style={{ transform: [{ translateX: shake }, { scale: press }] }}>
          <Pressable onPressIn={() => sink(0.96)} onPressOut={() => sink(1)} onPress={pressOrb}
            accessibilityRole="button" accessibilityLabel={`${label}${sub ? `. ${sub}` : ''}`} style={styles.ring}>
            <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
              <Circle cx={46} cy={46} r={R} stroke="rgba(255,245,222,0.10)" strokeWidth={4} fill="none" />
              {ringFrac > 0 && (
                <AnimatedCircle cx={46} cy={46} r={R} stroke={ringColor} strokeWidth={4} fill="none" strokeLinecap="round"
                  strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={fill.interpolate({ inputRange: [0, 1], outputRange: [CIRC, 0] })}
                  transform="rotate(-90 46 46)" />
              )}
            </Svg>
            {on ? (
              <View style={[styles.orb, { shadowColor: body[1] }]}>
                <LinearGradient colors={body} locations={[0, 0.52, 1]} style={[StyleSheet.absoluteFill, styles.round]} />
                {/* the specular band, then one sweep of light */}
                <LinearGradient colors={darkInk ? ['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.04)'] : ['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.01)']} style={styles.shine} />
                <Animated.View pointerEvents="none" style={[styles.sweep, { transform: [{ translateX: sheen.interpolate({ inputRange: [-1, 1], outputRange: [-80, 90] }) }, { skewX: '-20deg' }] }]}>
                  <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.38)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
                </Animated.View>
                <View style={styles.meter}>
                  {[10, 16, 24].map((h, i) => (
                    <Animated.View key={i} style={[styles.bar, {
                      height: Math.round(h * Math.max(0.4, (p.score ?? 60) / 100)),
                      backgroundColor: darkInk ? '#1A1206' : '#fff',
                      transform: [{ scaleY: bars[i] }],
                    }]} />
                  ))}
                </View>
              </View>
            ) : (
              <View style={[styles.orb, styles.matte]}>
                <Ionicons name={blockedIcon as any} size={22} color={ed.ink} />
              </View>
            )}
          </Pressable>
        </Animated.View>
        <Text style={styles.orbLabel} numberOfLines={1}>{label}</Text>
        <Text style={styles.orbSub} numberOfLines={1}>{sub || ' '}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 170, justifyContent: 'flex-end', paddingHorizontal: 20 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  chip: { height: 46, minWidth: 92, paddingHorizontal: 14, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: 'rgba(255,245,222,0.07)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.12)' },
  chipText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 14, color: ed.ink },
  spacer: { minWidth: 92 },
  radar: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: 'rgba(255,245,222,0.55)', alignItems: 'center', justifyContent: 'center' },
  radarDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: ed.ink },
  dotWrap: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  dotIn: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#4BE08A' },
  ping: { position: 'absolute', width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#4BE08A' },
  orbCol: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  orb: { width: RING - 18, height: RING - 18, borderRadius: (RING - 18) / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    shadowOpacity: 0.7, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 10 },
  round: { borderRadius: (RING - 18) / 2 },
  matte: { backgroundColor: 'rgba(255,245,222,0.07)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)', elevation: 0, shadowOpacity: 0 },
  shine: { position: 'absolute', top: 3, left: '12%', right: '12%', height: '40%', borderTopLeftRadius: 40, borderTopRightRadius: 40, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  sweep: { position: 'absolute', top: 0, bottom: 0, width: 30 },
  meter: { flexDirection: 'row', alignItems: 'flex-end', gap: 3.5, height: 26 },
  bar: { width: 5.5, borderRadius: 3 },
  orbLabel: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 13, color: ed.ink, marginTop: 6 },
  orbSub: { fontFamily: 'Inter_500Medium', fontSize: 11, color: ed.inkFaint, marginTop: 1 },
});
