/**
 * The glow line (docs/design/afterglow/PLAN.md section 2): the night's live
 * energy as a ridge filled with the energy ladder, and the verdict as one line
 * of light across it. Above the ridge's average: better in memory.
 *
 * Values are 0 to 100, one per 15 minutes; null is a stretch nobody read.
 * With no readings at all it says so and draws no ridge.
 */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { ed } from '../../theme/editorial';

// The energy ladder as fills (theme/tokens.ts), Peak at the top.
const LADDER: [number, string][] = [[100, '#FFBE3B'], [85, '#FFBE3B'], [72, '#F2492E'], [55, '#E23B4E'], [40, '#B3216B'], [20, '#5B2A9E'], [0, '#2A2238']];

export function levelInk(v: number): string {
  return v >= 85 ? '#FFD27A' : v >= 65 ? '#FF6E5A' : v >= 45 ? '#FF6F7E' : '#A98BE0';
}

function smooth(p: [number, number][]): string {
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    d += ` C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c[0]},${c[1]}`;
  }
  return d;
}

export interface GlowLineProps {
  values: (number | null)[];
  height?: number;
  memory?: number | null;         // the verdict score
  memoryLabel?: string;
  average?: number | null;        // the live average, dotted
  peakAt?: string | null;         // "1:45 AM": marks the highest reading
  band?: [number, number];        // indices of your stay; the rest is dimmed
  bars?: number[];                // arrivals beneath the ridge
  ticks?: string[];
  mini?: boolean;                 // no labels, for shelf cards
  animate?: boolean;
}

export default function GlowLine({
  values, height = 180, memory, memoryLabel = 'Verdict', average, peakAt, band, bars, ticks, mini, animate = true,
}: GlowLineProps) {
  const [W, setW] = useState(0);
  // Each chart needs its own gradient ids: two on one screen must not share colours.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reveal = useRef(new Animated.Value(animate ? 0 : 1)).current;
  const fade = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!W || !animate) return;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) { reveal.setValue(1); fade.setValue(1); return; }
      Animated.sequence([
        Animated.timing(reveal, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
        Animated.timing(fade, { toValue: 1, duration: 260, useNativeDriver: true }),
      ]).start();
    });
    return () => { cancelled = true; };
  }, [W, animate, reveal, fade]);

  const H = height;
  const top = mini ? 6 : 26;
  const bottom = bars ? 44 : 6;
  const base = H - bottom;
  const y = (v: number) => top + (1 - v / 100) * (H - top - bottom);
  const x = (i: number) => (values.length > 1 ? (i / (values.length - 1)) * W : 0);

  const geo = useMemo(() => {
    if (!W) return null;
    const pts = values.map((v, i) => (v == null ? null : [x(i), y(v)] as [number, number])).filter(Boolean) as [number, number][];
    if (pts.length < 2) return { pts, line: '', area: '', peak: null as null | { i: number; v: number } };
    const line = smooth(pts);
    const area = `${line} L${pts[pts.length - 1][0]},${base} L${pts[0][0]},${base} Z`;
    let pi = -1;
    values.forEach((v, i) => { if (v != null && (pi < 0 || v > (values[pi] as number))) pi = i; });
    return { pts, line, area, peak: pi >= 0 ? { i: pi, v: values[pi] as number } : null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, values, H, bars, mini]);

  const onLayout = (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width));
  const clipW = reveal.interpolate({ inputRange: [0, 1], outputRange: [0, W || 1] });
  const label = (v: number) => (v >= 85 ? 'Peak' : 'Top');

  return (
    <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={describe(values, memory, average, peakAt)}>
      {W > 0 && geo && (
        <Animated.View style={{ width: clipW, height: H, overflow: 'hidden' }}>
        <Svg width={W} height={H}>
          <Defs>
            <LinearGradient id={`ladder${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={H}>
              {LADDER.map(([v, c]) => <Stop key={v} offset={y(v) / H} stopColor={c} />)}
            </LinearGradient>
            <LinearGradient id={`fade${uid}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000" stopOpacity="0" />
              <Stop offset="1" stopColor={ed.bg} stopOpacity="0.75" />
            </LinearGradient>
          </Defs>
          <Line x1="0" x2={W} y1={base} y2={base} stroke="rgba(255,245,222,0.10)" />
          {geo.line ? (
            <G>
              <Path d={geo.area} fill={`url(#ladder${uid})`} opacity={0.9} />
              <Path d={geo.area} fill={`url(#fade${uid})`} />
              <Path d={geo.line} fill="none" stroke={`url(#ladder${uid})`} strokeWidth={2.5} />
              {band && (
                <>
                  <Rect x="0" y="0" width={x(band[0])} height={base} fill={ed.bg} opacity={0.62} />
                  <Rect x={x(band[1])} y="0" width={W - x(band[1])} height={base} fill={ed.bg} opacity={0.62} />
                  <Line x1={x(band[0])} x2={x(band[0])} y1={top - 6} y2={base} stroke={ed.ink} strokeOpacity={0.7} strokeDasharray="2 4" />
                  <Line x1={x(band[1])} x2={x(band[1])} y1={top - 6} y2={base} stroke={ed.ink} strokeOpacity={0.7} strokeDasharray="2 4" />
                </>
              )}
              {geo.peak && peakAt && (() => {
                const px = x(geo.peak.i), py = y(geo.peak.v), c = levelInk(geo.peak.v);
                const anchor = px > W * 0.8 ? 'end' : px < W * 0.2 ? 'start' : 'middle';
                return (
                  <>
                    <Circle cx={px} cy={py} r={9} fill={c} opacity={0.25} />
                    <Circle cx={px} cy={py} r={4.5} fill={c} stroke={ed.bg} strokeWidth={2} />
                    {!mini && <SvgText x={px} y={py - 14} textAnchor={anchor} fill={c} fontSize={11} fontFamily="Inter_700Bold">{`${label(geo.peak.v)} ${Math.round(geo.peak.v)} at ${peakAt}`}</SvgText>}
                  </>
                );
              })()}
            </G>
          ) : (
            !mini && <SvgText x={W / 2} y={base - 12} textAnchor="middle" fill={ed.inkFaint} fontSize={13} fontFamily="Inter_400Regular">No live readings that night</SvgText>
          )}
          {average != null && (
            <>
              <Line x1="0" x2={W} y1={y(average)} y2={y(average)} stroke="rgba(255,245,222,0.45)" strokeWidth={2} strokeDasharray="1 5" strokeLinecap="round" />
              {!mini && <SvgText x="0" y={y(average) + 16} fill="rgba(255,245,222,0.6)" fontSize={11} fontFamily="Inter_600SemiBold">{`Live ${Math.round(average)}`}</SvgText>}
            </>
          )}
          {bars && (() => {
            const max = Math.max(1, ...bars), bw = W / bars.length;
            return bars.map((b, i) => {
              const h = Math.max(1, (b / max) * 30);
              return <Rect key={i} x={i * bw + 1.5} y={H - 6 - h} width={Math.max(1, bw - 3)} height={h} rx={1.5} fill={b === max ? 'rgba(255,245,222,0.9)' : 'rgba(255,245,222,0.32)'} />;
            });
          })()}
        </Svg>
        </Animated.View>
      )}
      {W > 0 && memory != null && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade }]}>
          <Svg width={W} height={H}>
            <Line x1="0" x2={W} y1={y(memory)} y2={y(memory)} stroke={ed.ink} strokeWidth={6} opacity={0.22} strokeLinecap="round" />
            <Line x1="0" x2={W} y1={y(memory)} y2={y(memory)} stroke={ed.ink} strokeWidth={2} />
            {!mini && <SvgText x="0" y={y(memory) - 9} fill={ed.ink} fontSize={13} fontFamily="SpaceGrotesk_700Bold">{`${memoryLabel} ${Math.round(memory)}`}</SvgText>}
          </Svg>
        </Animated.View>
      )}
      {!mini && ticks && (
        <View style={styles.ticks}>{ticks.map((t) => <Text key={t} style={styles.tick}>{t}</Text>)}</View>
      )}
    </View>
  );
}

/** Screen readers hear the night in a sentence, not a chart. */
function describe(values: (number | null)[], memory?: number | null, average?: number | null, peakAt?: string | null): string {
  const real = values.filter((v): v is number => v != null);
  if (!real.length) return memory != null ? `No live readings. Verdict ${Math.round(memory)}.` : 'No live readings that night.';
  const parts = [`Live energy across the night, highest ${Math.round(Math.max(...real))}${peakAt ? ` at ${peakAt}` : ''}`];
  if (average != null) parts.push(`average ${Math.round(average)}`);
  if (memory != null) parts.push(`verdict ${Math.round(memory)}`);
  return parts.join(', ') + '.';
}

const styles = StyleSheet.create({
  ticks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  tick: { fontSize: 11, color: ed.inkFaint, fontWeight: '500' },
});

/** The ticks for a night: start, two evenly spaced, end, in Lagos time. */
export function nightTicks(startIso?: string, endIso?: string, clock?: (iso: string) => string): string[] | undefined {
  if (!startIso || !endIso || !clock) return undefined;
  const s = new Date(startIso).getTime(), e = new Date(endIso).getTime();
  return [0, 1 / 3, 2 / 3, 1].map((f) => clock(new Date(s + f * (e - s)).toISOString()));
}
