/**
 * "How it went" (docs/design/afterglow, B1 and B2): the event page's section
 * once the event has ended. With 5+ verdicts it shows the score, would go
 * again, the afterglow and the four aspects; with fewer it says how many and
 * when the score appears. People's own lines never show here.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { ed, edType, edSpace, edRadius } from '../../theme/editorial';
import haptic from '../../utils/haptics';
import GlowLine, { nightTicks } from './GlowLine';
import { Afterglow, Aspect, ASPECT_LABEL, alertForNext, clock, dayDate, getAfterglow, weekday } from '../../services/afterglow';

const ASPECTS: Aspect[] = ['sound', 'crowd', 'value', 'entry'];

export function Figures({ items }: { items: { value: string; label: string }[] }) {
  return (
    <View style={styles.figs}>
      {items.map((f, i) => (
        <View key={f.label} style={[styles.fig, i > 0 && styles.figDivider]}>
          <Text style={styles.figValue}>{f.value}</Text>
          <Text style={styles.figLabel}>{f.label}</Text>
        </View>
      ))}
    </View>
  );
}

export function AspectBars({ aspects }: { aspects: Afterglow['aspects'] }) {
  const rows = ASPECTS.filter((a) => aspects?.[a]);
  if (!rows.length) return null;
  return (
    <View style={{ marginTop: 8 }}>
      {rows.map((a) => (
        <View key={a} style={styles.abar}>
          <View style={styles.between}>
            <Text style={[edType.body, { color: ed.ink }]}>{ASPECT_LABEL[a]}</Text>
            <Text style={[edType.label, { color: ed.inkSoft, fontWeight: '500' }]}>{aspects![a]!.up}% up, {aspects![a]!.votes} votes</Text>
          </View>
          <View style={styles.track}><View style={[styles.fill, { width: `${aspects![a]!.up}%` }]} /></View>
        </View>
      ))}
    </View>
  );
}

export function NextDate({ next, cover, label = 'Next time' }: {
  next: NonNullable<Afterglow['next']>; cover: string; label?: string;
}) {
  const [state, setState] = useState<'idle' | 'saving' | 'set' | 'failed'>('idle');
  const set = async () => {
    if (state === 'saving' || state === 'set') return;
    haptic.tap();
    setState('saving');
    try {
      await alertForNext(next.id, next.name, next.starts_at);
      haptic.success();
      setState('set');
    } catch {
      haptic.error();
      setState('failed');
    }
  };
  return (
    <View style={styles.next}>
      <Image source={{ uri: cover }} style={styles.nextImg} contentFit="cover" />
      <View style={{ flex: 1 }}>
        <Text style={edType.caption}>{state === 'failed' ? 'That did not save. Tap to try again.' : label}</Text>
        <Text style={[edType.bodyStrong, { marginTop: 2 }]}>{dayDate(next.starts_at, true)}, {clock(next.starts_at)}</Text>
        <Text style={edType.caption} numberOfLines={1}>{state === 'set' ? "We'll tell you when it's Lit" : next.name}</Text>
      </View>
      <Pressable onPress={set} style={[styles.alertBtn, state === 'set' && styles.alertDone]} accessibilityRole="button"
        accessibilityState={{ disabled: state === 'set', busy: state === 'saving' }}>
        {state === 'saving' ? <ActivityIndicator color="#fff" size="small" />
          : <Text style={[styles.alertText, state === 'set' && { color: ed.ink }]}>{state === 'set' ? 'Alert set' : 'Get an alert'}</Text>}
      </Pressable>
    </View>
  );
}

export function closesLabel(endsAt?: string): string | null {
  if (!endsAt) return null;
  const closes = new Date(new Date(endsAt).getTime() + 72 * 3600e3).toISOString();
  return `Verdicts are open until ${weekday(closes)} ${clock(closes)}.`;
}

export default function HowItWent({ eventId, cover }: { eventId: string; cover: string }) {
  const [data, setData] = useState<Afterglow | null>(null);
  useEffect(() => {
    let live = true;
    getAfterglow(eventId).then((d) => live && setData(d)).catch(() => { /* the section simply doesn't show */ });
    return () => { live = false; };
  }, [eventId]);
  if (!data) return null;

  const values = data.timeline.map((p) => p.average);
  const live = data.live;
  const enough = data.enough && data.score != null;

  return (
    <View style={{ marginTop: edSpace.shelf }}>
      <View style={styles.pad}>
        <Text style={edType.title}>How it went</Text>
        <Text style={[edType.caption, { marginTop: 4, fontSize: 13 }]}>From scouts who were there live, and verdicts from people verified inside</Text>
      </View>
      <View style={{ marginTop: 18, marginHorizontal: edSpace.gutter }}>
        <GlowLine values={values} height={enough ? 190 : 170} memory={enough ? data.score : null}
          average={enough ? live?.average ?? null : null} peakAt={live?.peak_at ? clock(live.peak_at) : null}
          ticks={nightTicks(data.event.starts_at, data.event.ends_at, clock)} />
      </View>
      <View style={styles.pad}>
        {enough ? (
          <>
            <Figures items={[
              { value: String(Math.round(data.score!)), label: `from ${data.verdicts} verdicts` },
              { value: `${data.would_go_again}%`, label: 'would go again' },
              ...(data.afterglow ? [{ value: `${data.afterglow.delta > 0 ? '+' : ''}${Math.round(data.afterglow.delta)}`, label: data.afterglow.delta >= 0 ? 'above the live reading' : 'below the live reading' }] : []),
            ]} />
            <AspectBars aspects={data.aspects} />
          </>
        ) : (
          <View style={styles.thin}>
            <View style={styles.pips}>{[0, 1, 2, 3, 4].map((i) => <View key={i} style={[styles.pip, i < data.verdicts && styles.pipOn]} />)}</View>
            <Text style={[edType.body, { color: ed.ink, marginTop: 12 }]}>
              {data.verdicts === 0
                ? 'No verdicts yet. The score shows once 5 people who were inside have given one.'
                : `${data.verdicts} ${data.verdicts === 1 ? 'person' : 'people'} who were inside ${data.verdicts === 1 ? 'has' : 'have'} given a verdict. The score shows at 5.`}
            </Text>
            {closesLabel(data.event.ends_at) && <Text style={[edType.caption, { marginTop: 6, fontSize: 13 }]}>{closesLabel(data.event.ends_at)}</Text>}
          </View>
        )}
      </View>
      {data.next && (
        <View style={[styles.pad, { marginTop: edSpace.shelf }]}>
          <NextDate next={data.next} cover={cover} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: edSpace.gutter },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  figs: { flexDirection: 'row', marginTop: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: ed.line },
  fig: { flex: 1, paddingVertical: 14 },
  figDivider: { paddingLeft: 14, borderLeftWidth: 1, borderLeftColor: ed.line },
  figValue: { fontSize: 28, lineHeight: 30, fontWeight: '700', letterSpacing: -0.8, color: ed.ink, fontVariant: ['tabular-nums'] },
  figLabel: { fontSize: 12, lineHeight: 16, color: ed.inkFaint, marginTop: 6 },
  abar: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: ed.line },
  track: { height: 6, borderRadius: 3, backgroundColor: '#28242F', marginTop: 8, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: ed.ink },
  thin: { backgroundColor: ed.surface, borderRadius: edRadius.md, padding: 16, marginTop: 22 },
  pips: { flexDirection: 'row', gap: 6 },
  pip: { width: 28, height: 6, borderRadius: 3, backgroundColor: '#28242F' },
  pipOn: { backgroundColor: ed.ink },
  next: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: ed.surface, borderRadius: edRadius.md, padding: 12 },
  nextImg: { width: 64, height: 64, borderRadius: 10 },
  alertBtn: { height: 40, paddingHorizontal: 16, borderRadius: edRadius.pill, backgroundColor: ed.pink, alignItems: 'center', justifyContent: 'center' },
  alertDone: { backgroundColor: ed.raised },
  alertText: { fontSize: 13, fontWeight: '700', color: '#fff' },
});
