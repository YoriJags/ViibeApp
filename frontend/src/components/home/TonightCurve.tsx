/**
 * Tonight, as time.
 *
 *   TonightCurve  the city's night as a curve: solid up to now (from live
 *                 readings), dashed after (the usual shape for these rooms,
 *                 labelled as usual, never as a promise), plus a time dial.
 *   RoomLanes     rooms sorted by where they sit on their own curve at the
 *                 dial's hour: at their peak, filling up, walk straight in.
 *
 * The forward part is a shape model: each kind of room has a usual peak hour.
 * It is scaled to the room's live score and nudged by its trend. Nothing here
 * invents a reading; rooms with no reading are left out.
 */
import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image } from 'react-native';
import Svg, { Path, Circle, Line, Defs, LinearGradient as SvgGrad, Stop } from 'react-native-svg';
import { ed, edType, edRadius } from '../../theme/editorial';
import { energy, EnergyState } from '../../theme/tokens';
import { haptic } from '../../utils/haptics';
import { useVenueImage } from './HomeSections';

// Usual peak, in hours after 6 PM (so 1:30 AM = 7.5).
const PEAK_AT: Record<string, number> = {
  club: 7.5, rave: 8.5, nightclub: 7.5, lounge: 5.5, bar: 5, rooftop: 5,
  concert: 4.5, live_music: 4.5, restaurant: 2, beach: 3, festival: 5.5,
};
const WIDTH_H = 2.6;

export const DIAL = [0, 1, 2, 3] as const;
export type DialStep = typeof DIAL[number];

const levelOf = (n: number): EnergyState =>
  n >= 85 ? 'peak' : n >= 65 ? 'lit' : n >= 50 ? 'charged' : n >= 35 ? 'warming' : n >= 20 ? 'chill' : 'quiet';

/** Hours since 6 PM Lagos time, wrapping after midnight. */
export function nightHour(d = new Date()): number {
  const lagos = new Date(d.toLocaleString('en-US', { timeZone: 'Africa/Lagos' }));
  let h = lagos.getHours() + lagos.getMinutes() / 60 - 18;
  if (h < -6) h += 24;
  return Math.max(0, Math.min(12, h));
}

export function peakFor(v: any): number {
  const base = PEAK_AT[String(v?.venue_type || '').toLowerCase()] ?? 6;
  const vel = v?.vibe_velocity;
  return base + (vel === 'heating_up' ? 0.5 : vel === 'cooling_down' ? -0.5 : 0);
}

const shape = (h: number, peak: number) => Math.exp(-((h - peak) ** 2) / (2 * WIDTH_H ** 2));

/** A room's projected score at hour h, anchored on its live score now. */
export function projectRoom(v: any, now: number, h: number): number {
  const score = v?.current_vibe_score ?? 0;
  const peak = peakFor(v);
  const ratio = Math.min(2.5, shape(h, peak) / Math.max(0.05, shape(now, peak)));
  return Math.max(0, Math.min(99, score * ratio));
}

type Lane = 'peak' | 'filling' | 'walk';
function laneOf(v: any, now: number, at: number): Lane {
  const p = projectRoom(v, now, at);
  const next = projectRoom(v, now, at + 0.5);
  if (p >= 65 && next <= p + 2) return 'peak';
  if (next > p + 1) return 'filling';
  return 'walk';
}

export const fmtHour = (h: number) => {
  const t = (18 + h) % 24;
  const hr = Math.floor(t), min = Math.round((t - hr) * 60);
  const h12 = hr % 12 === 0 ? 12 : hr % 12;
  return `${h12}${min >= 30 ? ':30' : ''} ${hr >= 12 && hr < 24 ? 'PM' : 'AM'}`;
};

// ── The curve ──────────────────────────────────────────────────────────────

const W = 320, H = 110, PAD = 8, SPAN = 12;
const xOf = (h: number) => PAD + (h / SPAN) * (W - PAD * 2);
const yOf = (s: number) => H - 14 - (s / 100) * (H - 30);

function pathFor(fn: (h: number) => number, from: number, to: number) {
  const pts: string[] = [];
  for (let h = from; h <= to + 0.001; h += 0.25) pts.push(`${pts.length ? 'L' : 'M'}${xOf(h).toFixed(1)} ${yOf(fn(h)).toFixed(1)}`);
  return pts.join(' ');
}

export function TonightCurve({ rooms, dial, onDial, cityName }: {
  rooms: any[]; dial: DialStep; onDial: (d: DialStep) => void; cityName: string;
}) {
  const now = nightHour();
  const live = rooms.filter((v) => (v?.current_vibe_score ?? 0) > 0);
  const city = (h: number) => live.length ? live.reduce((a, v) => a + projectRoom(v, now, h), 0) / live.length : 0;
  const nowScore = city(now);
  const at = Math.min(SPAN, now + dial);
  const atScore = city(at);
  const cityPeakH = useMemo(() => {
    let best = now, bv = -1;
    for (let h = now; h <= SPAN; h += 0.25) { const s = city(h); if (s > bv) { bv = s; best = h; } }
    return best;
  }, [live.length, now]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!live.length) return null;
  const lvl = levelOf(atScore);
  const rising = cityPeakH - now > 0.4;
  const headline = dial === 0
    ? (rising ? `${cityName} is ${energy[levelOf(nowScore)].label.toLowerCase()} and still climbing.` : `${cityName} is ${energy[levelOf(nowScore)].label.toLowerCase()} right now.`)
    : `By ${fmtHour(at)}, ${cityName} usually reads ${energy[lvl].label.toLowerCase()}.`;
  const sub = rising ? `Rooms like these usually peak near ${fmtHour(cityPeakH)}.` : 'Most rooms are past their usual peak.';

  return (
    <View style={s.wrap} accessibilityLabel={`${headline} ${sub}`}>
      <Text style={s.headline}>{headline}</Text>
      <Text style={[edType.caption, { color: ed.inkSoft, marginTop: 4 }]}>{sub}</Text>

      <View style={{ marginTop: 12 }}>
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
          <Defs>
            <SvgGrad id="tc" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor={energy.chill.fill} />
              <Stop offset="0.5" stopColor={energy.charged.fill} />
              <Stop offset="1" stopColor={energy.peak.fill} />
            </SvgGrad>
          </Defs>
          <Line x1={PAD} x2={W - PAD} y1={yOf(65)} y2={yOf(65)} stroke={ed.line} strokeWidth={1} strokeDasharray="2 4" />
          {now > 0.3 ? <Path d={pathFor(city, 0, now)} stroke={ed.inkSoft} strokeOpacity={0.25} strokeWidth={2} fill="none" strokeDasharray="4 5" /> : null}
          <Path d={pathFor(city, now, SPAN)} stroke="url(#tc)" strokeOpacity={0.9} strokeWidth={2.5} fill="none" strokeDasharray="5 5" strokeLinecap="round" />
          <Line x1={xOf(now)} x2={xOf(now)} y1={8} y2={H - 14} stroke={ed.ink} strokeOpacity={0.35} strokeWidth={1} />
          <Circle cx={xOf(now)} cy={yOf(nowScore)} r={5} fill={energy[levelOf(nowScore)].fill} stroke={ed.bg} strokeWidth={2} />
          {dial > 0 ? <Circle cx={xOf(at)} cy={yOf(atScore)} r={5} fill={ed.bg} stroke={ed.ink} strokeWidth={2} /> : null}
        </Svg>
        <View style={s.axis}>
          {['6 PM', '9 PM', '12 AM', '3 AM', '6 AM'].map((l) => <Text key={l} style={s.axisT}>{l}</Text>)}
        </View>
      </View>

      <View style={s.dial} accessibilityRole="tablist">
        {DIAL.map((d) => {
          const on = d === dial;
          return (
            <TouchableOpacity key={d} style={[s.dialStep, on && s.dialOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}
              onPress={() => { haptic.select(); onDial(d); }}>
              <Text style={[s.dialT, on && { color: ed.bg }]}>{d === 0 ? 'Now' : fmtHour(Math.min(SPAN, now + d))}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={[edType.caption, { color: ed.inkSoft, opacity: 0.7, marginTop: 8 }]}>The dot is the live reading. The dashed line is how nights like this usually go.</Text>
    </View>
  );
}

// ── Lanes ──────────────────────────────────────────────────────────────────

const LANES: { key: Lane; title: string; hint: string }[] = [
  { key: 'peak', title: 'At their peak', hint: 'Go now' },
  { key: 'filling', title: 'Filling up', hint: 'Go within the hour' },
  { key: 'walk', title: 'Walk straight in', hint: 'Quiet door, easy table' },
];

function RoomSpark({ v, now, at }: { v: any; now: number; at: number }) {
  const sw = 64, sh = 22;
  const x = (h: number) => (h / SPAN) * sw;
  const y = (sc: number) => sh - 2 - (sc / 100) * (sh - 4);
  let d = '';
  for (let h = 0; h <= SPAN; h += 0.5) d += `${d ? 'L' : 'M'}${x(h).toFixed(1)} ${y(projectRoom(v, now, h)).toFixed(1)}`;
  const sc = projectRoom(v, now, at);
  return (
    <Svg width={sw} height={sh}>
      <Path d={d} stroke={ed.inkSoft} strokeOpacity={0.6} strokeWidth={1.5} fill="none" />
      <Circle cx={x(at)} cy={y(sc)} r={3} fill={energy[levelOf(sc)].fill} />
    </Svg>
  );
}

function RoomCard({ v, now, at, onPress }: { v: any; now: number; at: number; onPress: () => void }) {
  const img = useVenueImage(v);
  const sc = Math.round(projectRoom(v, now, at));
  const lv = levelOf(sc);
  const peakH = peakFor(v);
  const note = peakH > at + 0.3 ? `Usually peaks near ${fmtHour(peakH)}` : peakH > at - 0.5 ? 'Around its usual peak' : 'Past its usual peak';
  return (
    <TouchableOpacity style={s.room} onPress={onPress} activeOpacity={0.9}
      accessibilityRole="button" accessibilityLabel={`${v.name}, ${energy[lv].label} ${sc}. ${note}`}>
      <Image source={{ uri: img }} style={s.roomImg} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.roomName} numberOfLines={1}>{v.name}</Text>
        <Text style={[edType.caption, { color: ed.inkSoft }]} numberOfLines={1}>{note}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
          <View style={[s.badge, { backgroundColor: energy[lv].fill }]}>
            <Text style={[s.badgeT, { color: ed.bg }]}>{energy[lv].label} {sc}</Text>
          </View>
          <RoomSpark v={v} now={now} at={at} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

export function RoomLanes({ rooms, dial, onPress }: { rooms: any[]; dial: DialStep; onPress: (v: any) => void }) {
  const now = nightHour();
  const at = Math.min(SPAN, now + dial);
  const live = rooms.filter((v) => (v?.current_vibe_score ?? 0) > 0);
  const lanes = useMemo(() => {
    const out: Record<Lane, any[]> = { peak: [], filling: [], walk: [] };
    live.forEach((v) => out[laneOf(v, now, at)].push(v));
    (Object.keys(out) as Lane[]).forEach((k) => out[k].sort((a, b) => projectRoom(b, now, at) - projectRoom(a, now, at)));
    return out;
  }, [live.length, dial]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!live.length) return null;
  return (
    <View style={{ marginTop: 8 }}>
      {LANES.map((l) => lanes[l.key].length ? (
        <View key={l.key} style={{ marginTop: 18 }}>
          <View style={s.laneHead}>
            <Text style={edType.title}>{l.title}</Text>
            <Text style={[edType.caption, { color: ed.inkSoft }]}>{l.hint}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
            {lanes[l.key].slice(0, 8).map((v) => <RoomCard key={v.id} v={v} now={now} at={at} onPress={() => onPress(v)} />)}
          </ScrollView>
        </View>
      ) : null)}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginHorizontal: 20, marginTop: 20, padding: 16, borderRadius: edRadius.md, backgroundColor: ed.raised },
  headline: { ...edType.title, color: ed.ink, fontSize: 20, lineHeight: 26 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
  axisT: { ...edType.caption, color: ed.inkSoft, opacity: 0.7, fontSize: 11 },
  dial: { flexDirection: 'row', gap: 6, marginTop: 12 },
  dialStep: { flex: 1, paddingVertical: 8, borderRadius: edRadius.pill, borderWidth: 1, borderColor: ed.line, alignItems: 'center' },
  dialOn: { backgroundColor: ed.ink, borderColor: ed.ink },
  dialT: { ...edType.caption, color: ed.ink, fontWeight: '700' },
  laneHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 10 },
  room: { width: 260, flexDirection: 'row', gap: 10, padding: 10, borderRadius: edRadius.md, backgroundColor: ed.raised, alignItems: 'center' },
  roomImg: { width: 64, height: 64, borderRadius: 12, backgroundColor: ed.line },
  roomName: { ...edType.body, color: ed.ink, fontWeight: '700' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: edRadius.pill },
  badgeT: { fontSize: 11, fontWeight: '800' },
});
