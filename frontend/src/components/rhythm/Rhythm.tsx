/**
 * R1 Your rhythm, and R3 the morning after.
 *
 *   YourRhythm   Profile card: when you usually go out and head home, your
 *                night, and your last nights drawn on a 6 PM to 6 AM strip.
 *   RhythmNudge  Home, near your usual hour: rooms rising for you.
 *   MorningAfter Home, in the day: last night's rooms, your reading next to
 *                how each one really peaked, then one room to try tonight.
 *
 * Everything comes from the person's own readings (/me/rhythm,
 * /me/night-tomorrow). Below three nights nothing is claimed; the card invites
 * instead. Demo mode uses the demo venues, shaped like the live response.
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ed, edType, edRadius } from '../../theme/editorial';
import { energy, EnergyState } from '../../theme/tokens';
import { useVibeStore } from '../../store/vibeStore';
import { haptic } from '../../utils/haptics';
import { fmtHour, nightHour, peakFor, projectRoom } from '../home/TonightCurve';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';
const SPAN = 12;

const levelOf = (n: number): EnergyState =>
  n >= 85 ? 'peak' : n >= 65 ? 'lit' : n >= 50 ? 'charged' : n >= 35 ? 'warming' : n >= 20 ? 'chill' : 'quiet';

export interface Rhythm {
  ready: boolean; nights: number; nights_needed: number;
  usual_out_hour: number | null; usual_home_hour: number | null;
  top_night: string | null; top_types: string[];
  recent: { night: string; first_hour: number; last_hour: number; rooms: number }[];
}
interface NightRoom {
  venue_id: string; name: string; venue_type?: string; area?: string;
  your_first_hour: number; your_score: number | null;
  peak_score: number | null; peak_hour: number | null;
}

const DEMO_RHYTHM: Rhythm = {
  ready: true, nights: 9, nights_needed: 0, usual_out_hour: 4.75, usual_home_hour: 8.5,
  top_night: 'Friday', top_types: ['club', 'lounge'],
  recent: [
    { night: 'd1', first_hour: 5, last_hour: 9, rooms: 2 },
    { night: 'd2', first_hour: 4.5, last_hour: 7.5, rooms: 1 },
    { night: 'd3', first_hour: 5.5, last_hour: 10, rooms: 3 },
    { night: 'd4', first_hour: 3.5, last_hour: 6, rooms: 1 },
    { night: 'd5', first_hour: 4.75, last_hour: 8.5, rooms: 2 },
  ],
};
const DEMO_NIGHT: NightRoom[] = [
  { venue_id: 'demo_venue_escape', name: 'Escape Nightclub', venue_type: 'club', area: 'Victoria Island',
    your_first_hour: 5.2, your_score: 71, peak_score: 92, peak_hour: 7.4 },
  { venue_id: 'demo_venue_shiro', name: 'Shiro Lagos', venue_type: 'lounge', area: 'Victoria Island',
    your_first_hour: 3.8, your_score: 58, peak_score: 66, peak_hour: 4.6 },
];

function useMe<T>(path: string, demo: T): T | null {
  const isDemoMode = useVibeStore((s) => s.isDemoMode);
  const getAuthHeaders = useVibeStore((s) => s.getAuthHeaders);
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    if (isDemoMode) { setData(demo); return; }
    let live = true;
    fetch(`${API_URL}/api${path}`, { headers: getAuthHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (live) setData(d); })
      .catch(() => { if (live) setData(null); });
    return () => { live = false; };
  }, [isDemoMode, path]); // eslint-disable-line react-hooks/exhaustive-deps
  return data;
}

export const useRhythm = () => useMe<Rhythm>('/me/rhythm', DEMO_RHYTHM);

// ── R1 Profile card ────────────────────────────────────────────────────────

export function YourRhythm() {
  const r = useRhythm();
  if (!r) return null;
  if (!r.ready) {
    return (
      <View style={s.card}>
        <Text style={s.kicker}>Your rhythm</Text>
        <Text style={s.title}>Rate rooms on {r.nights_needed} more {r.nights_needed === 1 ? 'night' : 'nights'} and VIIBE learns when you go out.</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 12 }}>
          {[0, 1, 2].map((i) => <View key={i} style={[s.pip, i < r.nights && { backgroundColor: ed.ink }]} />)}
        </View>
      </View>
    );
  }
  return (
    <View style={s.card} accessibilityLabel={`Your rhythm. Out around ${fmtHour(r.usual_out_hour!)}, home near ${fmtHour(r.usual_home_hour!)}.`}>
      <Text style={s.kicker}>Your rhythm</Text>
      <Text style={s.title}>You usually go out around {fmtHour(r.usual_out_hour!)} and head home near {fmtHour(r.usual_home_hour!)}.</Text>
      {r.top_night ? <Text style={s.sub}>{r.top_night}s are your night. Built from {r.nights} nights of your readings.</Text> : null}
      <View style={{ marginTop: 14 }}>
        <View style={{ gap: 6 }}>
          {r.recent.slice(0, 6).map((n) => (
            <View key={n.night} style={s.strip}>
              <View style={[s.bar, { left: `${(n.first_hour / SPAN) * 100}%`, width: `${Math.max(2, ((n.last_hour - n.first_hour) / SPAN) * 100)}%` }]} />
            </View>
          ))}
          <View style={[s.usual, { left: `${(r.usual_out_hour! / SPAN) * 100}%` }]} />
        </View>
        <View style={s.axis}>
          {['6 PM', '12 AM', '6 AM'].map((l) => <Text key={l} style={s.axisT}>{l}</Text>)}
        </View>
      </View>
    </View>
  );
}

// ── R1 Home nudge ──────────────────────────────────────────────────────────

/** Near your usual hour: the rooms of your kind rising over the next hour. */
export function RhythmNudge({ rooms, onPress }: { rooms: any[]; onPress: (v: any) => void }) {
  const r = useRhythm();
  const now = nightHour();
  if (!r?.ready || r.usual_out_hour == null) return null;
  const until = r.usual_out_hour - now;
  if (until > 1.5 || until < -1) return null;
  const pick = rooms
    .filter((v) => (v?.current_vibe_score ?? 0) > 0 && (!r.top_types.length || r.top_types.includes(v.venue_type)))
    .map((v) => ({ v, next: projectRoom(v, now, now + 1) }))
    .filter((x) => x.next > (x.v.current_vibe_score ?? 0))
    .sort((a, b) => b.next - a.next)
    .slice(0, 2);
  if (!pick.length) return null;
  return (
    <View style={[s.card, { marginTop: 16 }]}>
      <Text style={s.kicker}>{until > 0.2 ? `Your usual time is ${fmtHour(r.usual_out_hour)}` : "It's your usual time"}</Text>
      <Text style={s.title}>Rooms like yours rising in the next hour</Text>
      {pick.map(({ v, next }) => (
        <TouchableOpacity key={v.id} style={s.row} onPress={() => { haptic.tap(); onPress(v); }} accessibilityRole="button">
          <Text style={s.rowName} numberOfLines={1}>{v.name}</Text>
          <Text style={[s.rowMeta, { color: energy[levelOf(next)].fill }]}>{Math.round(v.current_vibe_score)} to about {Math.round(next)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ── R3 Morning after ───────────────────────────────────────────────────────

function verdict(room: NightRoom) {
  if (room.peak_hour == null || room.peak_score == null) return 'No peak was recorded for this room.';
  const gap = room.peak_hour - room.your_first_hour;
  const when = `It peaked at ${Math.round(room.peak_score)} near ${fmtHour(room.peak_hour)}`;
  if (gap > 0.4) return `${when}. You were in early.`;
  if (gap < -0.4) return `${when}, before you rated it.`;
  return `${when}. You caught it at the top.`;
}

/** Daytime only: closes last night, opens the next one. */
export function MorningAfter({ rooms, onPress }: { rooms: any[]; onPress: (v: any) => void }) {
  const isDemoMode = useVibeStore((s) => s.isDemoMode);
  const data = useMe<{ night: string | null; rooms: NightRoom[] }>('/me/night-tomorrow', { night: 'demo', rooms: DEMO_NIGHT });
  const r = useRhythm();
  const lagosHour = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Lagos' })).getHours();
  const daytime = lagosHour >= 6 && lagosHour < 18;
  if (!data?.rooms?.length || (!daytime && !isDemoMode)) return null;

  const been = new Set(data.rooms.map((x) => x.venue_id));
  const types = r?.top_types?.length ? r.top_types : data.rooms.map((x) => x.venue_type).filter(Boolean) as string[];
  const at = r?.usual_out_hour ?? 5;
  const next = rooms
    .filter((v) => !been.has(v.id) && (!types.length || types.includes(v.venue_type)))
    .map((v) => ({ v, score: projectRoom(v, nightHour(), at + 1.5) }))
    .sort((a, b) => b.score - a.score)[0];

  return (
    <View style={[s.card, { marginTop: 16 }]}>
      <Text style={s.kicker}>Last night</Text>
      {data.rooms.slice(0, 3).map((room) => (
        <TouchableOpacity key={room.venue_id} style={s.night}
          onPress={() => { const v = rooms.find((x) => x.id === room.venue_id); if (v) { haptic.tap(); onPress(v); } }}>
          <Text style={s.rowName}>{room.name}</Text>
          <Text style={s.sub}>
            {room.your_score != null ? `You read it ${Math.round(room.your_score)} at ${fmtHour(room.your_first_hour)}. ` : ''}{verdict(room)}
          </Text>
        </TouchableOpacity>
      ))}
      {next ? (
        <TouchableOpacity style={s.next} onPress={() => { haptic.tap(); onPress(next.v); }} accessibilityRole="button">
          <View style={{ flex: 1 }}>
            <Text style={[edType.caption, { color: ed.bg, opacity: 0.7 }]}>Tonight, try</Text>
            <Text style={[s.rowName, { color: ed.bg }]} numberOfLines={1}>{next.v.name}</Text>
          </View>
          <Text style={[edType.caption, { color: ed.bg, fontWeight: '700' }]}>Usually peaks near {fmtHour(peakFor(next.v))}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// ── R2 Called it ───────────────────────────────────────────────────────────

interface CalledIt {
  count: number; graded: number;
  recent: { venue_id: string; name: string; your_score: number; room_then: number; room_peak: number; minutes_ahead: number }[];
}
const DEMO_CALLED: CalledIt = {
  count: 4, graded: 11,
  recent: [
    { venue_id: 'demo_venue_escape', name: 'Escape Nightclub', your_score: 86, room_then: 61, room_peak: 92, minutes_ahead: 70 },
    { venue_id: 'demo_venue_quilox', name: 'Quilox Nightclub', your_score: 80, room_then: 58, room_peak: 84, minutes_ahead: 45 },
  ],
};

const ahead = (m: number) => (m >= 90 ? `${Math.round(m / 60 * 2) / 2} hours` : `${m} minutes`);

/** Profile: rooms this person read high before the crowd caught up. */
export function CalledItCard() {
  const d = useMe<CalledIt>('/me/called-it', DEMO_CALLED);
  if (!d) return null;
  return (
    <View style={s.card} accessibilityLabel={`Called it ${d.count} times`}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Text style={s.big}>{d.count}</Text>
        <Text style={s.kicker}>Called it</Text>
      </View>
      {d.count ? (
        <>
          <Text style={s.sub}>Rooms you read high before the crowd caught up.</Text>
          {d.recent.slice(0, 3).map((h, i) => (
            <View key={h.venue_id + i} style={s.night}>
              <Text style={s.rowName}>{h.name}</Text>
              <Text style={s.sub}>You said {h.your_score} when it read {h.room_then}. It hit {h.room_peak}, {ahead(h.minutes_ahead)} later.</Text>
            </View>
          ))}
        </>
      ) : (
        <Text style={s.sub}>Rate a room high before it fills. When the crowd gets there, VIIBE credits you.</Text>
      )}
    </View>
  );
}

// ── R4 Crew memory ─────────────────────────────────────────────────────────

interface CrewNight {
  crew: string | null; night: string | null; out?: string[]; members?: number;
  first_hour?: number; last_hour?: number; readings?: number;
  rooms?: { venue_id: string; name: string; who: string[]; together: boolean;
    crew_avg: number | null; peak_score: number | null; first_hour: number }[];
}
const DEMO_CREW_NIGHT: CrewNight = {
  crew: 'Lagos Night Owls', night: 'demo', out: ['AdaObi', 'TundeWave', 'VibeDemo'], members: 4,
  first_hour: 4.25, last_hour: 9.1, readings: 14,
  rooms: [
    { venue_id: 'demo_venue_shiro', name: 'Shiro Lagos', who: ['AdaObi', 'VibeDemo'], together: true, crew_avg: 62, peak_score: 66, first_hour: 4.25 },
    { venue_id: 'demo_venue_escape', name: 'Escape Nightclub', who: ['AdaObi', 'TundeWave', 'VibeDemo'], together: true, crew_avg: 84, peak_score: 92, first_hour: 6.5 },
    { venue_id: 'demo_venue_quilox', name: 'Quilox Nightclub', who: ['TundeWave'], together: false, crew_avg: 78, peak_score: 87, first_hour: 8.2 },
  ],
};

const names = (w: string[]) => (w.length <= 2 ? w.join(' and ') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`);

/** Crew screen: last night as the crew lived it. Members only, two or more out. */
export function CrewNightCard({ onVenue }: { onVenue: (id: string) => void }) {
  const d = useMe<CrewNight>('/crews/me/last-night', DEMO_CREW_NIGHT);
  if (!d?.night || !d.rooms?.length) return null;
  const best = [...d.rooms].filter((r) => r.together).sort((a, b) => (b.crew_avg ?? 0) - (a.crew_avg ?? 0))[0];
  return (
    <View style={[s.card, { marginHorizontal: 0 }]} accessibilityLabel={`Last night with ${d.crew}`}>
      <Text style={s.kicker}>Last night, together</Text>
      <Text style={s.title}>
        {names(d.out ?? [])} were out from {fmtHour(d.first_hour!)} to {fmtHour(d.last_hour!)}.
      </Text>
      {best ? <Text style={s.sub}>The room of the night was {best.name}: the crew read it {best.crew_avg}{best.peak_score != null ? ` and it peaked at ${best.peak_score}` : ''}.</Text> : null}
      <View style={{ marginTop: 12 }}>
        {d.rooms.map((r) => (
          <TouchableOpacity key={r.venue_id} style={s.stop} onPress={() => { haptic.tap(); onVenue(r.venue_id); }} accessibilityRole="button">
            <Text style={s.stopTime}>{fmtHour(r.first_hour)}</Text>
            <View style={[s.stopDot, r.together && { backgroundColor: energy.peak.fill }]} />
            <View style={{ flex: 1 }}>
              <Text style={s.rowName} numberOfLines={1}>{r.name}</Text>
              <Text style={s.sub} numberOfLines={2}>{r.together ? names(r.who) : `${r.who[0]} alone`}{r.crew_avg != null ? `, read ${r.crew_avg}` : ''}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={[s.sub, { marginTop: 10, opacity: 0.7 }]}>Only your crew can see this. Built from {d.readings} readings.</Text>
    </View>
  );
}

// ── R5 Your month ──────────────────────────────────────────────────────────

interface Month {
  month: string; ready: boolean; nights: number; rooms?: number; readings?: number;
  top_night?: string | null; top_area?: string | null;
  favourite?: { venue_id: string; name: string; nights: number } | null;
  usual_out_hour?: number; latest?: { hour: number; night: string };
  highest?: { name: string; score: number } | null;
}
const DEMO_MONTH: Month = {
  month: 'December 2026', ready: true, nights: 7, rooms: 5, readings: 31,
  top_night: 'Friday', top_area: 'Victoria Island',
  favourite: { venue_id: 'demo_venue_escape', name: 'Escape Nightclub', nights: 4 },
  usual_out_hour: 4.75, latest: { hour: 10.5, night: '2026-12-05' },
  highest: { name: 'Quilox Nightclub', score: 94 },
};

const weekday = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });

/** Profile: this month, in a few lines, from your own readings only. */
export function MonthCard() {
  const d = useMe<Month>('/me/month', DEMO_MONTH);
  if (!d) return null;
  if (!d.ready) {
    return (
      <View style={s.card}>
        <Text style={s.kicker}>Your {d.month.split(' ')[0]}</Text>
        <Text style={s.sub}>Two nights out this month and VIIBE shows you how your {d.month.split(' ')[0]} went.</Text>
      </View>
    );
  }
  const lines = [
    d.top_night && d.top_area ? `${d.top_night}s in ${d.top_area} were your thing.` : d.top_night ? `${d.top_night}s were your night.` : null,
    d.favourite && d.favourite.nights > 1 ? `${d.favourite.name} had you ${d.favourite.nights} nights.` : null,
    d.usual_out_hour != null ? `You were usually out by ${fmtHour(d.usual_out_hour)}${d.latest ? `. Latest: ${fmtHour(d.latest.hour)} on a ${weekday(d.latest.night)} night.` : '.'}` : null,
    d.highest ? `The highest you read was ${d.highest.name}, at ${d.highest.score}.` : null,
  ].filter(Boolean) as string[];
  return (
    <View style={s.card} accessibilityLabel={`Your ${d.month}`}>
      <Text style={s.kicker}>Your {d.month}</Text>
      <Text style={s.title}>{d.nights} nights out, {d.rooms} {d.rooms === 1 ? 'room' : 'rooms'}.</Text>
      <View style={{ marginTop: 8, gap: 6 }}>
        {lines.map((l) => <Text key={l} style={[edType.body, { color: ed.ink }]}>{l}</Text>)}
      </View>
      <Text style={[s.sub, { marginTop: 10, opacity: 0.7 }]}>From your {d.readings} readings this month.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  big: { fontSize: 36, fontWeight: '800', color: energy.peak.fill },
  stop: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  stopTime: { ...edType.caption, color: ed.inkSoft, width: 62 },
  stopDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: ed.inkSoft },
  card: { marginHorizontal: 20, marginTop: 20, padding: 16, borderRadius: edRadius.md, backgroundColor: ed.raised },
  kicker: { ...edType.caption, color: ed.inkSoft },
  title: { ...edType.title, color: ed.ink, fontSize: 18, lineHeight: 24, marginTop: 4 },
  sub: { ...edType.caption, color: ed.inkSoft, marginTop: 4 },
  pip: { flex: 1, height: 4, borderRadius: 2, backgroundColor: ed.line },
  strip: { height: 8, borderRadius: 4, backgroundColor: ed.line, position: 'relative', overflow: 'visible' },
  bar: { position: 'absolute', top: 0, bottom: 0, borderRadius: 4, backgroundColor: ed.inkSoft },
  usual: { position: 'absolute', top: -4, bottom: -4, width: 2, borderRadius: 1, backgroundColor: energy.peak.fill },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  axisT: { ...edType.caption, color: ed.inkSoft, opacity: 0.7, fontSize: 11 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: ed.line, marginTop: 8 },
  rowName: { ...edType.body, color: ed.ink, fontWeight: '700', flexShrink: 1 },
  rowMeta: { ...edType.caption, fontWeight: '700' },
  night: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: ed.line, marginTop: 8 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: edRadius.md, backgroundColor: ed.ink },
});
