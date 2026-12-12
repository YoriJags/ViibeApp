/**
 * Your year (docs/design/afterglow, E2): story cards from /me/wrapped. One
 * idea per card, tap to move on, share any card as an image. A year with no
 * real nights says so instead of showing zeros.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ed, edType, edSpace, edRadius } from '../../src/theme/editorial';
import haptic from '../../src/utils/haptics';
import { shareCard } from '../../src/components/afterglow/shareCard';
import { YearWrapped, getMyYear } from '../../src/services/afterglow';

// Scene accents: chrome only, never a score (docs/design/v2).
const SCENE: Record<string, { label: string; color: string }> = {
  rave: { label: 'Raves', color: '#C8FF3C' }, club: { label: 'Clubs', color: '#8FE9FF' },
  lounge: { label: 'Lounges', color: '#E2A673' }, festival: { label: 'Festivals', color: '#6FE0D0' },
  concert: { label: 'Concerts', color: '#FFF1D6' }, block_party: { label: 'Block parties', color: '#4BE08A' },
  bar: { label: 'Bars', color: '#E2A673' },
};

type Card = { key: string; render: () => React.ReactNode };

export default function YearScreen() {
  const params = useLocalSearchParams<{ year?: string }>();
  const year = Number(params.year) || new Date().getFullYear();
  const insets = useSafeAreaInsets();
  const ref = useRef<View>(null);
  const [data, setData] = useState<YearWrapped | null>(null);
  const [failed, setFailed] = useState(false);
  const [i, setI] = useState(0);

  useEffect(() => { getMyYear(year).then(setData).catch(() => setFailed(true)); }, [year]);

  const cards: Card[] = useMemo(() => {
    if (!data || data.empty) return [];
    const out: Card[] = [];
    const scenes = (data.scenes || []).filter((s) => SCENE[s.scene]);
    const top = scenes[0], area = data.areas?.[0];
    out.push({ key: 'nights', render: () => (
      <>
        <Text style={styles.giant}>You went out {data.nights_out} {data.nights_out === 1 ? 'night' : 'nights'}.</Text>
        {top && <Text style={[edType.body, { marginTop: 16 }]}>Most of them were {SCENE[top.scene].label.toLowerCase()}.{area ? ` ${area.area} saw you most.` : ''}</Text>}
        {scenes.length > 0 && (
          <>
            <View style={styles.sceneBar}>
              {scenes.map((s) => (
                <View key={s.scene} style={{ flex: s.nights, backgroundColor: SCENE[s.scene].color, justifyContent: 'flex-end', paddingLeft: 8, paddingBottom: 8 }}>
                  {s.nights / (data.nights_out || 1) > 0.18 && <Text style={styles.sceneText}>{SCENE[s.scene].label} {s.nights}</Text>}
                </View>
              ))}
            </View>
            <Text style={[edType.caption, { marginTop: 10, fontSize: 13 }]}>{scenes.map((s) => `${SCENE[s.scene].label} ${s.nights}`).join('   ')}</Text>
          </>
        )}
      </>
    ) });
    if (data.top_spots?.length) out.push({ key: 'spots', render: () => (
      <>
        <Text style={styles.giant}>{data.top_spots![0].name} was your spot.</Text>
        <Text style={[edType.body, { marginTop: 16 }]}>{data.top_spots![0].nights} nights there. {data.places} places in all.</Text>
        <View style={{ marginTop: 28 }}>
          {data.top_spots!.map((s, n) => <Fact key={s.venue_id} k={`${n + 1}. ${s.name}`} v={`${s.nights} nights`} last={n === data.top_spots!.length - 1} />)}
        </View>
      </>
    ) });
    if (data.biggest_night) out.push({ key: 'biggest', render: () => (
      <>
        <Text style={styles.giant}>Your biggest night hit {data.biggest_night!.peak}.</Text>
        <Text style={[edType.body, { marginTop: 16 }]}>{data.biggest_night!.name}, at {data.biggest_night!.at}. You were inside for it.</Text>
      </>
    ) });
    out.push({ key: 'habits', render: () => (
      <>
        <Text style={styles.giant}>{data.latest_arrival ? `Latest you walked in: ${data.latest_arrival.at}.` : 'Your year in nights.'}</Text>
        <View style={{ marginTop: 28 }}>
          {!!data.best_streak && <Fact k="Best streak" v={`${data.best_streak} nights`} />}
          {!!data.scouting?.readings && <Fact k="Readings you gave" v={String(data.scouting.readings)} />}
          <Fact k="Verdicts you gave" v={String(data.verdicts_given || 0)} last />
        </View>
      </>
    ) });
    return out;
  }, [data]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const next = () => { if (i < cards.length - 1) { haptic.select(); setI(i + 1); } else close(); };
  const prev = () => { if (i > 0) { haptic.select(); setI(i - 1); } };

  if (!data) {
    return <View style={[styles.screen, styles.center]}>
      {failed ? <Text style={edType.body}>VIIBE could not load your year.</Text> : <ActivityIndicator color={ed.ink} />}
    </View>;
  }

  if (data.empty || !cards.length) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 80, paddingHorizontal: edSpace.gutter }]}>
        <Text style={edType.hero}>Your {year} starts with your first night out.</Text>
        <Text style={[edType.body, { marginTop: 14 }]}>Check in somewhere or give a reading, and your year fills in here.</Text>
        <Pressable style={[styles.btn, styles.ghost, { marginTop: 28 }]} onPress={close}><Text style={styles.btnText}>Back</Text></Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View ref={ref} collapsable={false} style={[styles.card, { paddingTop: insets.top + 44 }]}>
        <View style={styles.segs}>{cards.map((c, n) => <View key={c.key} style={[styles.seg, n <= i && styles.segOn]} />)}</View>
        <View style={[styles.pad, { marginTop: 40 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
            <Text style={styles.wordmark}>VIIBE</Text>
            <Text style={[edType.label, { color: ed.inkFaint, fontWeight: '500' }]}>Your {year}</Text>
          </View>
          <View style={{ marginTop: 44 }}>{cards[i].render()}</View>
        </View>
      </View>
      {/* Tap left for back, right for next, as stories do. */}
      <Pressable style={[styles.tapZone, { left: 0, width: '30%' }]} onPress={prev} accessibilityLabel="Previous card" />
      <Pressable style={[styles.tapZone, { right: 0, width: '70%' }]} onPress={next} accessibilityLabel="Next card" />
      <Pressable onPress={close} accessibilityLabel="Close" hitSlop={8}
        style={[styles.iconBtn, { position: 'absolute', right: edSpace.gutter, top: insets.top + 56 }]}>
        <Ionicons name="close" size={20} color={ed.ink} />
      </Pressable>
      <View style={[styles.dock, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable style={[styles.btn, styles.ghost, { flex: 1 }]} onPress={next} accessibilityRole="button">
          <Text style={styles.btnText}>{i < cards.length - 1 ? 'Next' : 'Done'}</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.primary, { flex: 1 }]} accessibilityRole="button"
          onPress={() => shareCard(ref, `My ${year} on VIIBE: ${data.nights_out} nights out.`)}>
          <Text style={styles.primaryText}>Share</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Fact({ k, v, last }: { k: string; v: string; last?: boolean }) {
  return (
    <View style={[styles.fact, last && { borderBottomWidth: 1, borderBottomColor: ed.line }]}>
      <Text style={edType.body} numberOfLines={1}>{k}</Text>
      <Text style={edType.title}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ed.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  card: { flex: 1, backgroundColor: ed.bg },
  pad: { paddingHorizontal: edSpace.gutter },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  segs: { flexDirection: 'row', gap: 4, paddingHorizontal: 16 },
  seg: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,245,222,0.25)' },
  segOn: { backgroundColor: ed.ink },
  wordmark: { fontSize: 18, fontWeight: '700', letterSpacing: 3, color: ed.pink },
  giant: { fontSize: 56, lineHeight: 58, fontWeight: '700', letterSpacing: -2.2, color: ed.ink },
  sceneBar: { flexDirection: 'row', height: 54, borderRadius: 10, overflow: 'hidden', marginTop: 18 },
  sceneText: { fontSize: 12, fontWeight: '700', color: ed.bg },
  fact: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingVertical: 13, borderTopWidth: 1, borderTopColor: ed.line },
  tapZone: { position: 'absolute', top: 100, bottom: 110 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: ed.raised, alignItems: 'center', justifyContent: 'center' },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: edSpace.gutter, paddingTop: 14 },
  btn: { height: 52, borderRadius: edRadius.pill, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: ed.ink },
  primaryText: { fontSize: 15, fontWeight: '700', color: ed.bg },
  ghost: { backgroundColor: ed.raised },
  btnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
