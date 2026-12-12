/**
 * The venue page's scene module (screen plan G5): the one thing that makes
 * this kind of room worth going to, as scouts inside are rating it now.
 *
 *   club, rave, festival  The set
 *   lounge                Service
 *   concert               Crowd response
 *   block party           The crowd
 *   bar                   Atmosphere
 *
 * The answer comes from the server's scene_consensus (real scouts, last 90
 * minutes; backend/app/services/scene_consensus.py). The demo previews one
 * from the venue's own sample reading. No answers yet says so.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ed, edType, edRadius } from '../theme/editorial';
import { energy, EnergyState } from '../theme/tokens';

// The meter wears the room's own energy colour, like the orb (no brand pink).
const levelOf = (v: number): EnergyState =>
  v >= 85 ? 'peak' : v >= 65 ? 'lit' : v >= 50 ? 'charged' : v >= 35 ? 'warming' : v >= 20 ? 'chill' : 'quiet';

type Question = 'set' | 'service' | 'crowd_response' | 'movement' | 'atmosphere';

const QUESTION_FOR_TYPE: Record<string, Question> = {
  club: 'set', rave: 'set', festival: 'set', lounge: 'service',
  concert: 'crowd_response', event: 'crowd_response', block_party: 'movement', bar: 'atmosphere',
};

const QUESTIONS: Record<Question, { title: string; answers: [string, string][] }> = {
  set: { title: 'The set', answers: [['mellow', 'Mellow'], ['good_set', 'Building'], ['killing_it', 'Killing it']] },
  service: { title: 'Service', answers: [['slow_service', 'Slow'], ['decent_service', 'Decent'], ['on_point', 'On point']] },
  crowd_response: { title: 'Crowd response', answers: [['flat_crowd', 'Flat'], ['building_crowd', 'Building'], ['going_off', 'Going off']] },
  movement: { title: 'The crowd', answers: [['standing_around', 'Standing around'], ['mixed_movement', 'Mixed'], ['packed_dancing', 'Dancing']] },
  atmosphere: { title: 'Atmosphere', answers: [['quiet_atm', 'Quiet'], ['decent_atm', 'Decent'], ['loud_alive', 'Loud and alive']] },
};

const SCENE_NAME: Record<string, string> = {
  club: 'Club', rave: 'Rave', festival: 'Festival', lounge: 'Lounge', concert: 'Concert',
  event: 'Event', block_party: 'Block party', bar: 'Bar',
};

const GATE: Record<string, string> = { clear: 'Free in', slow: 'Queuing', blocked: 'Locked' };

interface Consensus { question: Question; answer: string | null; count: number; total: number; window_minutes: number }

/** The demo's preview: the sample reading decides the answer, so it agrees with the score on screen. */
function demoConsensus(venue: any, q: Question): Consensus {
  const score = venue.current_vibe_score ?? 0;
  const idx = score >= 85 ? 2 : score >= 60 ? 1 : 0;
  const total = Math.max(3, Math.min(12, Math.round((venue.total_ratings_24h ?? 20) / 6)));
  return { question: q, answer: QUESTIONS[q].answers[idx][0], count: Math.ceil(total * 0.6), total, window_minutes: 90 };
}

export default function SceneModule({ venue, isDemoMode, hasReading }: { venue: any; isDemoMode: boolean; hasReading: boolean }) {
  const q = QUESTION_FOR_TYPE[venue?.venue_type];
  if (!q) return null;
  const c: Consensus | null = isDemoMode ? demoConsensus(venue, q) : venue.scene_consensus ?? null;
  const spec = QUESTIONS[q];
  const idx = c?.answer ? spec.answers.findIndex(([k]) => k === c.answer) : -1;
  const label = idx >= 0 ? spec.answers[idx][1] : null;
  const tone = idx === 2 ? ed.gold : idx === 1 ? ed.ink : ed.inkSoft;

  const facts: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [];
  if (hasReading && venue.gate_level && q !== 'service') facts.push({ icon: 'enter-outline', text: GATE[venue.gate_level] || venue.gate_level });
  if (venue.entry_fee) facts.push({ icon: 'ticket-outline', text: venue.entry_fee });
  if (venue.music_genre) facts.push({ icon: 'musical-notes-outline', text: venue.music_genre });

  return (
    <View style={styles.card} accessibilityLabel={`${spec.title}: ${label ?? 'no answers yet'}`}>
      <Text style={edType.kicker}>{(SCENE_NAME[venue.venue_type] || 'Venue').toUpperCase()} · TONIGHT</Text>
      <View style={styles.headRow}>
        <Text style={edType.title}>{spec.title}</Text>
        {label ? <Text style={[styles.answer, { color: tone }]}>{label}</Text> : null}
      </View>

      <View style={styles.meter} accessibilityElementsHidden>
        {spec.answers.map(([k, l], i) => (
          <View key={k} style={styles.meterCol}>
            <View style={[styles.seg, i <= idx && { backgroundColor: energy[levelOf(venue.current_vibe_score ?? 0)].fill }]} />
            <Text style={[styles.segLabel, i === idx && { color: ed.ink, fontWeight: '700' }]}>{l}</Text>
          </View>
        ))}
      </View>

      <Text style={[edType.caption, { marginTop: 10 }]}>
        {c && c.total > 0
          ? `${c.count} of ${c.total} scout${c.total === 1 ? '' : 's'} say so · last ${c.window_minutes} min`
          : `No scout has rated ${spec.title.toLowerCase()} in the last 90 minutes. Rate it from inside to be the first.`}
      </Text>

      {facts.length ? (
        <View style={styles.facts}>
          {facts.map((f) => (
            <View key={f.text} style={styles.fact}>
              <Ionicons name={f.icon} size={13} color={ed.inkSoft} />
              <Text style={styles.factText}>{f.text}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16, marginTop: 16, padding: 18, borderRadius: edRadius.md,
    backgroundColor: ed.surface, borderWidth: 1, borderColor: ed.line,
  },
  headRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 4 },
  answer: { fontSize: 20, fontWeight: '700' },
  meter: { flexDirection: 'row', gap: 6, marginTop: 14 },
  meterCol: { flex: 1 },
  seg: { height: 6, borderRadius: 3, backgroundColor: ed.raised },
  segLabel: { fontSize: 11, color: ed.inkFaint, marginTop: 6 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  fact: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 28,
    borderRadius: edRadius.pill, backgroundColor: ed.raised,
  },
  factText: { fontSize: 12, fontWeight: '600', color: ed.inkSoft },
});
