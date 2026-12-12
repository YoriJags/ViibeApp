/**
 * Giving a verdict (docs/design/afterglow, screens A1 to A3). Opened by the
 * 10am push. A1 asks one question, A2 the rest, A3 reveals how the room felt.
 * Only people VIIBE saw inside can reach A1; everyone else is told why.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ed, edType, edSpace, edRadius } from '../../src/theme/editorial';
import haptic from '../../src/utils/haptics';
import GlowLine, { nightTicks } from '../../src/components/afterglow/GlowLine';
import { STOCK } from '../../src/components/home/HomeSections';
import { eventCoverUrl } from '../../src/components/EventDetails';
import {
  Afterglow, Aspect, ASPECT_LABEL, AFTERGLOW_LABEL, MyVerdict, Overall, OVERALL_LABEL, OVERALL_ORDER, OVERALL_SCORE,
  TEXT_LIMIT, Thumb, clock, dayDate, getAfterglow, getMyVerdict, giveVerdict, weekday,
} from '../../src/services/afterglow';

const TICK: Record<Overall, string> = { unforgettable: '#FFBE3B', great: '#FF5A1F', good: '#E23B4E', meh: '#5B2A9E', bad: '#4A3F66' };
const ASPECTS: Aspect[] = ['sound', 'crowd', 'value', 'entry'];

type Step = 'loading' | 'ask' | 'rest' | 'given' | 'closed' | 'failed';

export default function VerdictScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('loading');
  const [me, setMe] = useState<MyVerdict | null>(null);
  const [glow, setGlow] = useState<Afterglow | null>(null);
  const [overall, setOverall] = useState<Overall | null>(null);
  const [again, setAgain] = useState<boolean | null>(null);
  const [aspects, setAspects] = useState<Partial<Record<Aspect, Thumb>>>({});
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStep('loading');
    try {
      const [m, g] = await Promise.all([getMyVerdict(String(id)), getAfterglow(String(id))]);
      setMe(m); setGlow(g);
      if (m.given && m.verdict) { setOverall(m.verdict.overall); setStep('given'); }
      else setStep(m.eligible ? 'ask' : 'closed');
    } catch (e: any) {
      setProblem(e?.message || 'VIIBE could not load this event.');
      setStep('failed');
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const send = async () => {
    if (!overall || again == null || sending) { haptic.warn(); return; }
    haptic.tap();
    setSending(true); setProblem(null);
    try {
      const summary = await giveVerdict(String(id), { overall, again, aspects, text });
      setGlow((g) => (g ? { ...g, ...summary } : g));
      haptic.success();
      setStep('given');
    } catch (e: any) {
      haptic.error();
      setProblem(e?.message || 'Your verdict did not save. Try again.');
    } finally {
      setSending(false);
    }
  };

  if (step === 'loading') {
    return <View style={[styles.screen, styles.center]}><ActivityIndicator color={ed.ink} /></View>;
  }

  const ev = me?.event || glow?.event;
  const cover = eventCoverUrl(ev?.cover_url) || STOCK.rave;

  if (step === 'failed' || step === 'closed' || !ev) {
    const msg = step === 'closed' ? me?.reason || 'Only people who were inside can give a verdict.' : problem;
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 60, paddingHorizontal: edSpace.gutter }]}>
        <CloseButton onPress={close} top={insets.top} />
        <Text style={edType.headline}>{ev?.name || 'Verdict'}</Text>
        <Text style={[edType.body, { marginTop: 12 }]}>{msg}</Text>
        {step === 'failed' && <Pressable style={[styles.btn, styles.ghost, { marginTop: 24 }]} onPress={() => { haptic.tap(); load(); }}><Text style={styles.btnText}>Try again</Text></Pressable>}
        {step === 'closed' && <Pressable style={[styles.btn, styles.ghost, { marginTop: 24 }]} onPress={() => router.replace(`/venue/${ev?.id}` as any)}><Text style={styles.btnText}>See how it went</Text></Pressable>}
      </View>
    );
  }

  // ── A1: How was it? ──────────────────────────────────────────────────────
  if (step === 'ask') {
    return (
      <View style={styles.screen}>
        <View style={styles.hero}>
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
          <LinearGradient colors={['rgba(10,9,13,0.25)', 'rgba(10,9,13,0)', 'rgba(10,9,13,0.9)', ed.bg]} locations={[0, 0.35, 0.88, 1]} style={StyleSheet.absoluteFill} />
          <View style={styles.heroCap}>
            <Text style={[edType.label, { color: ed.inkSoft, fontWeight: '500' }]}>{ev.starts_at ? dayDate(ev.starts_at) : ''}{ev.area ? `, ${ev.area}` : ''}</Text>
            <Text style={[edType.headline, { marginTop: 4 }]}>{ev.name}</Text>
          </View>
        </View>
        <CloseButton onPress={close} top={insets.top} glass />
        <View style={styles.pad}>
          {me?.inside_since && (
            <View style={styles.proof}>
              <Ionicons name="checkmark-circle-outline" size={16} color={ed.ink} />
              <Text style={[edType.label, { color: ed.inkSoft, fontWeight: '500' }]}>You were inside from {clock(me.inside_since)}</Text>
            </View>
          )}
          <Text style={[edType.hero, { marginTop: 26 }]} accessibilityRole="header">How was it?</Text>
          <View style={{ marginTop: 18 }}>
            {OVERALL_ORDER.map((o, i) => (
              <Pressable
                key={o}
                accessibilityRole="button"
                accessibilityLabel={OVERALL_LABEL[o]}
                onPress={() => { haptic.select(); setOverall(o); setStep('rest'); }}
                style={({ pressed }) => [styles.answer, i === OVERALL_ORDER.length - 1 && styles.answerLast, pressed && { opacity: 0.6 }]}
              >
                <Text style={styles.answerText}>{OVERALL_LABEL[o]}</Text>
                <View style={[styles.answerTick, { backgroundColor: TICK[o] }]} />
              </Pressable>
            ))}
          </View>
          {me?.closes_at && <Text style={[edType.caption, { marginTop: 18, fontSize: 13 }]}>One verdict each. Open until {weekday(me.closes_at)} {clock(me.closes_at)}.</Text>}
        </View>
      </View>
    );
  }

  // ── A2: The rest ─────────────────────────────────────────────────────────
  if (step === 'rest' && overall) {
    return (
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: edSpace.gutter, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
          <View style={styles.between}>
            <Pressable style={styles.iconBtn} onPress={() => { haptic.select(); setStep('ask'); }} accessibilityLabel="Back">
              <Ionicons name="arrow-back" size={20} color={ed.ink} />
            </Pressable>
            <Text style={[edType.label, { color: ed.inkFaint, fontWeight: '500' }]}>{ev.name}</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={[styles.between, { marginTop: 22, alignItems: 'flex-end' }]}>
            <Text style={edType.headline}>You said {OVERALL_LABEL[overall]}</Text>
            <Pressable onPress={() => { haptic.select(); setStep('ask'); }} hitSlop={10}><Text style={[edType.label, { color: ed.inkSoft }]}>Change</Text></Pressable>
          </View>

          <Text style={[edType.title, { marginTop: 28 }]}>Would you go again?</Text>
          <View style={styles.pair}>
            {[true, false].map((v) => (
              <Pressable key={String(v)} onPress={() => { haptic.select(); setAgain(v); }} accessibilityRole="button" accessibilityState={{ selected: again === v }}
                style={[styles.btn, again === v ? styles.white : styles.ghost, { flex: 1, height: 56 }]}>
                <Text style={[styles.btnText, again === v && { color: ed.bg }]}>{v ? 'Yes' : 'No'}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={[edType.title, { marginTop: 28 }]}>How were these?</Text>
          <View style={{ marginTop: 8 }}>
            {ASPECTS.map((a, i) => (
              <View key={a} style={[styles.aspect, i === ASPECTS.length - 1 && styles.answerLast]}>
                <Text style={[edType.body, { color: ed.ink }]}>{ASPECT_LABEL[a]}</Text>
                <View style={styles.updown}>
                  {(['up', 'down'] as Thumb[]).map((t) => {
                    const on = aspects[a] === t;
                    return (
                      <Pressable key={t} accessibilityRole="button" accessibilityLabel={`${ASPECT_LABEL[a]} ${t}`} accessibilityState={{ selected: on }}
                        onPress={() => { haptic.select(); setAspects((s) => ({ ...s, [a]: on ? undefined : t })); }}
                        style={[styles.thumb, on && styles.white]}>
                        <Text style={[edType.label, { color: on ? ed.bg : ed.inkSoft }]}>{t === 'up' ? 'Up' : 'Down'}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>

          <View style={[styles.between, { marginTop: 28 }]}>
            <Text style={edType.title}>A line for the organiser</Text>
            <Text style={edType.caption}>Optional</Text>
          </View>
          <View style={styles.note}>
            <TextInput
              value={text} onChangeText={(t) => setText(t.slice(0, TEXT_LIMIT))} multiline maxLength={TEXT_LIMIT}
              placeholder="What should they keep, or fix?" placeholderTextColor={ed.inkFaint}
              style={[edType.body, { color: ed.ink, minHeight: 48, textAlignVertical: 'top' }]}
            />
            <Text style={[edType.caption, { textAlign: 'right', marginTop: 8 }]}>{text.length} / {TEXT_LIMIT}</Text>
          </View>
          <Text style={[edType.caption, { marginTop: 8, fontSize: 13 }]}>Only the organiser sees this. Your name isn't shown.</Text>
          {problem && <Text style={[edType.label, { color: ed.danger, marginTop: 14 }]}>{problem}</Text>}
        </ScrollView>
        <View style={[styles.dock, { paddingBottom: insets.bottom + 16 }]}>
          <Pressable onPress={send} disabled={sending} accessibilityRole="button"
            style={[styles.btn, styles.primary, (again == null) && { opacity: 0.45 }]}>
            {sending ? <ActivityIndicator color={ed.bg} /> : <Text style={styles.primaryText}>Give verdict</Text>}
          </Pressable>
          {again == null && <Text style={[edType.caption, { textAlign: 'center', marginTop: 8 }]}>Say whether you'd go again to finish.</Text>}
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ── A3: Verdict given ────────────────────────────────────────────────────
  return <Reveal ev={ev} overall={overall} glow={glow} onClose={close} insetsTop={insets.top} insetsBottom={insets.bottom} />;
}

function Reveal({ ev, overall, glow, onClose, insetsTop, insetsBottom }: {
  ev: NonNullable<MyVerdict['event']>; overall: Overall | null; glow: Afterglow | null;
  onClose: () => void; insetsTop: number; insetsBottom: number;
}) {
  // The reveal lands after the ridge draws in (GlowLine: 700ms).
  useEffect(() => { const t = setTimeout(() => haptic.peak(), 760); return () => clearTimeout(t); }, []);
  const values = (glow?.timeline || []).map((p) => p.average);
  const live = glow?.live;
  const enough = !!glow?.enough && glow.score != null;
  const mine = overall ? OVERALL_SCORE[overall] : null;

  return (
    <View style={styles.screen}>
      <CloseButton onPress={onClose} top={insetsTop} />
      <ScrollView contentContainerStyle={{ paddingTop: insetsTop + 92, paddingBottom: 170 }}>
        <View style={styles.pad}>
          <Text style={[edType.label, { color: ed.inkSoft, fontWeight: '500' }]}>Verdict given for {ev.name}</Text>
          <Text style={[edType.hero, { marginTop: 8 }]}>{overall ? `You said ${OVERALL_LABEL[overall]}.` : 'Verdict given.'}</Text>
        </View>
        <View style={{ marginTop: 34, marginHorizontal: edSpace.gutter }}>
          <GlowLine
            values={values} height={210}
            memory={enough ? glow!.score : mine} memoryLabel={enough ? 'The room' : 'You'}
            average={live?.average ?? null} peakAt={live?.peak_at ? clock(live.peak_at) : null}
            ticks={nightTicks(ev.starts_at, ev.ends_at, clock)}
          />
        </View>
        <View style={[styles.pad, { marginTop: 28 }]}>
          {enough ? (
            <>
              {glow!.afterglow && <Text style={edType.headline}>{AFTERGLOW_LABEL[glow!.afterglow.label]}.</Text>}
              <Text style={[edType.body, { marginTop: 10 }]}>
                {glow!.verdicts} people who were inside gave it {Math.round(glow!.score!)}
                {glow!.afterglow && live ? `, ${pointsPhrase(glow!.afterglow.delta)} what scouts measured live` : ''}. {glow!.would_go_again}% would go again.
              </Text>
            </>
          ) : (
            <Text style={edType.body}>
              {glow?.verdicts || 1} {(glow?.verdicts || 1) === 1 ? 'verdict' : 'verdicts'} so far. The room's score shows at 5, and we'll tell you when it's in.
            </Text>
          )}
        </View>
      </ScrollView>
      <View style={[styles.dock, { paddingBottom: insetsBottom + 12 }]}>
        <Pressable style={[styles.btn, styles.primary]} accessibilityRole="button"
          onPress={() => { haptic.tap(); router.push({ pathname: '/wrapped/night', params: { id: ev.id } } as any); }}>
          <Text style={styles.primaryText}>Share your night</Text>
        </Pressable>
        <Pressable style={[styles.btn, { marginTop: 6 }]} onPress={onClose} accessibilityRole="button">
          <Text style={[styles.btnText, { color: ed.inkSoft }]}>Done</Text>
        </Pressable>
      </View>
    </View>
  );
}

function pointsPhrase(delta: number): string {
  const n = Math.abs(Math.round(delta));
  if (n === 0) return 'level with';
  return `${n} ${n === 1 ? 'point' : 'points'} ${delta > 0 ? 'above' : 'below'}`;
}

function CloseButton({ onPress, top, glass }: { onPress: () => void; top: number; glass?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel="Close" hitSlop={8}
      style={[styles.iconBtn, glass && styles.glass, { position: 'absolute', right: edSpace.gutter, top: top + 8, zIndex: 20 }]}>
      <Ionicons name="close" size={20} color={ed.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ed.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  pad: { paddingHorizontal: edSpace.gutter },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { height: 230, overflow: 'hidden' },
  heroCap: { position: 'absolute', left: edSpace.gutter, right: edSpace.gutter, bottom: 14 },
  proof: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  answer: { height: 68, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: ed.line },
  answerLast: { borderBottomWidth: 1, borderBottomColor: ed.line },
  answerText: { fontSize: 30, lineHeight: 34, fontWeight: '700', letterSpacing: -0.8, color: ed.ink },
  answerTick: { width: 10, height: 10, borderRadius: 5 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: ed.raised, alignItems: 'center', justifyContent: 'center' },
  glass: { backgroundColor: 'rgba(0,0,0,0.42)' },
  pair: { flexDirection: 'row', gap: 10, marginTop: 12 },
  aspect: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: ed.line },
  updown: { flexDirection: 'row', gap: 8 },
  thumb: { height: 34, minWidth: 64, paddingHorizontal: 14, borderRadius: edRadius.pill, backgroundColor: ed.raised, alignItems: 'center', justifyContent: 'center' },
  note: { backgroundColor: ed.surface, borderRadius: edRadius.md, paddingHorizontal: 16, paddingVertical: 14, marginTop: 12 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: edSpace.gutter, paddingTop: 14, backgroundColor: ed.bg },
  btn: { height: 52, borderRadius: edRadius.pill, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: ed.ink },
  primaryText: { fontSize: 15, fontWeight: '700', color: ed.bg },
  ghost: { backgroundColor: ed.raised },
  white: { backgroundColor: ed.ink },
  btnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
