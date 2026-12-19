/**
 * Your night (docs/design/afterglow, E1): the shareable card. The night's
 * ridge with your stay picked out, the moment you were there for, how long
 * you stayed, your verdict and the room's. Only true figures, from the record.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ed, edType, edSpace, edRadius } from '../../src/theme/editorial';
import GlowLine, { nightTicks } from '../../src/components/afterglow/GlowLine';
import { shareCard } from '../../src/components/afterglow/shareCard';
import { Afterglow, MyVerdict, OVERALL_LABEL, clock, dayDate, getAfterglow, getMyVerdict } from '../../src/services/afterglow';

function indexAt(timeline: Afterglow['timeline'], iso: string): number {
  const t = new Date(iso).getTime();
  let best = 0;
  timeline.forEach((p, i) => { if (new Date(p.at).getTime() <= t) best = i; });
  return best;
}

function duration(fromIso: string, toIso: string): string {
  const mins = Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60000));
  const h = Math.floor(mins / 60), m = mins % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}

export default function NightCard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const card = useRef<View>(null);
  const [me, setMe] = useState<MyVerdict | null>(null);
  const [glow, setGlow] = useState<Afterglow | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([getMyVerdict(String(id)), getAfterglow(String(id))])
      .then(([m, g]) => { setMe(m); setGlow(g); })
      .catch(() => setFailed(true));
  }, [id]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!me || !glow) {
    return <View style={[styles.screen, styles.center]}>
      {failed ? <Text style={edType.body}>VIIBE could not load your night.</Text> : <ActivityIndicator color={ed.ink} />}
    </View>;
  }

  const ev = me.event;
  const tl = glow.timeline;
  const values = tl.map((p) => p.average);
  const band: [number, number] | undefined = me.inside_since && tl.length
    ? [indexAt(tl, me.inside_since), indexAt(tl, me.inside_until || me.inside_since)] : undefined;
  const atLeast = me.stay_basis === 'readings';   // first to last reading: they may have stayed longer

  // The highest real reading while you were inside.
  const inBand = band ? tl.slice(band[0], band[1] + 1).filter((p) => p.average != null) : [];
  const best = inBand.reduce<{ v: number; at: string } | null>(
    (b, p) => (!b || (p.average as number) > b.v ? { v: p.average as number, at: p.at } : b), null);
  const nightPeak = glow.live?.peak;
  const thereForPeak = !!best && nightPeak != null && Math.round(best.v) >= Math.round(nightPeak) && best.v >= 85;

  const facts: [string, string][] = [];
  if (best) facts.push(thereForPeak ? ['I was there for', `The peak, ${Math.round(best.v)}`] : ['Highest while I was in', `${Math.round(best.v)} at ${clock(best.at)}`]);
  if (me.inside_since && me.inside_until) facts.push([atLeast ? 'Time inside, at least' : 'Time inside', duration(me.inside_since, me.inside_until)]);
  if (me.verdict) facts.push(['My verdict', OVERALL_LABEL[me.verdict.overall]]);

  const shareText = `My night at ${ev.name}${me.verdict ? `: ${OVERALL_LABEL[me.verdict.overall]}` : ''}. On VIIBE.`;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}>
        <View ref={card} collapsable={false} style={[styles.card, { paddingTop: insets.top + 56 }]}>
          <LinearGradient colors={[ed.bg, ed.bg, '#2A1426']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
          <View style={styles.pad}>
            <View style={styles.between}>
              <Text style={styles.wordmark}>VIIBE</Text>
              <Text style={[edType.label, { color: ed.inkFaint, fontWeight: '500' }]}>{ev.starts_at ? dayDate(ev.starts_at) : ''}</Text>
            </View>
            <Text style={[edType.hero, { marginTop: 36 }]}>My night at{'\n'}{ev.name}</Text>
            {me.inside_since && (
              <Text style={[edType.body, { marginTop: 10 }]}>{ev.area ? `${ev.area}, ` : ''}{me.inside_until ? `inside from ${clock(me.inside_since)} to ${clock(me.inside_until)}` : `inside at ${clock(me.inside_since)}`}</Text>
            )}
          </View>
          <View style={{ marginTop: 34, marginHorizontal: edSpace.gutter }}>
            <GlowLine values={values} height={210} band={band}
              peakAt={glow.live?.peak_at ? clock(glow.live.peak_at) : null} ticks={nightTicks(ev.starts_at, ev.ends_at, clock)} />
          </View>
          <View style={[styles.pad, { marginTop: 22, paddingBottom: 28 }]}>
            {facts.map(([k, v], i) => (
              <View key={k} style={[styles.fact, i === facts.length - 1 && { borderBottomWidth: 1, borderBottomColor: ed.line }]}>
                <Text style={[edType.body]}>{k}</Text>
                <Text style={edType.title}>{v}</Text>
              </View>
            ))}
            {glow.enough && glow.score != null && (
              <Text style={[edType.caption, { marginTop: 14, fontSize: 13 }]}>The room gave it {Math.round(glow.score)} from {glow.verdicts} verdicts.</Text>
            )}
          </View>
        </View>
      </ScrollView>
      <Pressable onPress={close} accessibilityLabel="Close" hitSlop={8}
        style={[styles.iconBtn, { position: 'absolute', right: edSpace.gutter, top: insets.top + 8 }]}>
        <Ionicons name="close" size={20} color={ed.ink} />
      </Pressable>
      <View style={[styles.dock, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable style={[styles.btn, styles.primary]} accessibilityRole="button" onPress={() => shareCard(card, shareText)}>
          <Ionicons name="share-outline" size={18} color={ed.bg} />
          <Text style={styles.primaryText}>Share</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ed.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: ed.bg, overflow: 'hidden' },
  pad: { paddingHorizontal: edSpace.gutter },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wordmark: { fontSize: 18, fontWeight: '700', letterSpacing: 3, color: ed.pink },
  fact: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingVertical: 13, borderTopWidth: 1, borderTopColor: ed.line },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: ed.raised, alignItems: 'center', justifyContent: 'center' },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: edSpace.gutter, paddingTop: 14, backgroundColor: ed.bg },
  btn: { height: 52, borderRadius: edRadius.pill, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  primary: { backgroundColor: ed.ink },
  primaryText: { fontSize: 15, fontWeight: '700', color: ed.bg },
  btnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
