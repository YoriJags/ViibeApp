/**
 * What you missed (docs/design/afterglow, C1). Opened by the 11am push for
 * people who cared about an event but weren't inside. The night as it really
 * went, then one thing to do: the next date. Plain copy, real numbers only.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ed, edType, edSpace, edRadius } from '../../../src/theme/editorial';
import haptic from '../../../src/utils/haptics';
import GlowLine, { nightTicks } from '../../../src/components/afterglow/GlowLine';
import { NextDate } from '../../../src/components/afterglow/HowItWent';
import { STOCK } from '../../../src/components/home/HomeSections';
import { eventCoverUrl } from '../../../src/components/EventDetails';
import { Afterglow, clock, getAfterglow, weekday } from '../../../src/services/afterglow';

/** The stretch the night sat at Peak, from the timeline, if it ever did. */
function peakStretch(a: Afterglow): string | null {
  const at = a.timeline.filter((p) => (p.average ?? 0) >= 85);
  if (!at.length) return null;
  const from = at[0].at, to = at[at.length - 1].at;
  return from === to ? `Scouts had it at Peak at ${clock(from)}.` : `Scouts had it at Peak from ${clock(from)} to ${clock(to)}.`;
}

export default function MissedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Afterglow | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getAfterglow(String(id)).then(setData).catch(() => setFailed(true));
  }, [id]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!data) {
    return (
      <View style={[styles.screen, { alignItems: 'center', justifyContent: 'center', padding: edSpace.gutter }]}>
        {failed
          ? <><Text style={[edType.body, { textAlign: 'center' }]}>VIIBE could not load this night.</Text>
              <Pressable style={[styles.btn, styles.ghost, { marginTop: 18, paddingHorizontal: 24 }]} onPress={() => { haptic.tap(); setFailed(false); getAfterglow(String(id)).then(setData).catch(() => setFailed(true)); }}><Text style={styles.btnText}>Try again</Text></Pressable></>
          : <ActivityIndicator color={ed.ink} />}
      </View>
    );
  }

  const ev = data.event;
  const cover = eventCoverUrl(ev.cover_url) || STOCK.rave;
  const enough = data.enough && data.score != null;
  const values = data.timeline.map((p) => p.average);
  const live = data.live;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 220 }}>
        <View style={styles.hero}>
          <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
          <LinearGradient colors={['rgba(10,9,13,0.25)', 'rgba(10,9,13,0)', 'rgba(10,9,13,0.9)', ed.bg]} locations={[0, 0.35, 0.88, 1]} style={StyleSheet.absoluteFill} />
          <View style={styles.heroCap}>
            <Text style={[edType.label, { color: ed.inkSoft, fontWeight: '500' }]}>{ev.starts_at ? `${weekday(ev.starts_at)} night` : 'Last night'}{ev.area ? `, ${ev.area}` : ''}</Text>
            <Text style={[edType.hero, { marginTop: 6 }]}>You missed{'\n'}{ev.name}.</Text>
          </View>
        </View>
        <View style={{ marginTop: 30, marginHorizontal: edSpace.gutter }}>
          <GlowLine values={values} height={170} memory={enough ? data.score : null}
            peakAt={live?.peak_at ? clock(live.peak_at) : null} ticks={nightTicks(ev.starts_at, ev.ends_at, clock)} />
        </View>
        <View style={[styles.pad, { marginTop: 24 }]}>
          {enough ? (
            <Text style={edType.title}>{data.verdicts} people who were inside gave it {Math.round(data.score!)}. {data.would_go_again}% would go again.</Text>
          ) : live ? (
            <Text style={edType.title}>Scouts inside had it at {Math.round(live.peak)} at its height.</Text>
          ) : null}
          {peakStretch(data) && <Text style={[edType.caption, { marginTop: 8, fontSize: 13 }]}>{peakStretch(data)}</Text>}
        </View>
      </ScrollView>
      <Pressable onPress={close} accessibilityLabel="Close" hitSlop={8}
        style={[styles.iconBtn, { position: 'absolute', right: edSpace.gutter, top: insets.top + 8 }]}>
        <Ionicons name="close" size={20} color={ed.ink} />
      </Pressable>
      <View style={[styles.dock, { paddingBottom: insets.bottom + 16 }]}>
        {data.next ? (
          <>
            <NextDate next={data.next} cover={cover} label="Next one" />
          </>
        ) : ev.organiser_name ? (
          <Pressable style={[styles.btn, styles.primary]} onPress={() => { haptic.tap(); router.push(`/venue/${ev.id}` as any); }}>
            <Text style={styles.primaryText}>Follow {ev.organiser_name}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ed.bg },
  pad: { paddingHorizontal: edSpace.gutter },
  hero: { height: 300, overflow: 'hidden' },
  heroCap: { position: 'absolute', left: edSpace.gutter, right: edSpace.gutter, bottom: 14 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.42)', alignItems: 'center', justifyContent: 'center' },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: edSpace.gutter, paddingTop: 14, backgroundColor: ed.bg },
  btn: { height: 52, borderRadius: edRadius.pill, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: ed.ink },
  primaryText: { fontSize: 15, fontWeight: '700', color: ed.bg },
  ghost: { backgroundColor: ed.raised },
  btnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
