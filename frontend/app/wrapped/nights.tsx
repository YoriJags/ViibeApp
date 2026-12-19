/**
 * Your nights: every ended event you were inside, latest first. A row opens
 * that night's card; one still waiting for a verdict says so and asks for it.
 */
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ed, edType, edSpace, edRadius } from '../../src/theme/editorial';
import haptic from '../../src/utils/haptics';
import { MyNight, OVERALL_LABEL, dayDate, getMyNights } from '../../src/services/afterglow';

export default function YourNights() {
  const insets = useSafeAreaInsets();
  const [nights, setNights] = useState<MyNight[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let live = true;
    setFailed(false);
    getMyNights().then((n) => live && setNights(n)).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, []);
  useFocusEffect(load);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/profile' as any));
  const card = (id: string) => router.push({ pathname: '/wrapped/night', params: { id } } as any);
  const verdict = (id: string) => { haptic.tap(); router.push({ pathname: '/afterglow/[id]', params: { id } } as any); };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: edSpace.gutter, flexGrow: 1 }}>
      <Pressable onPress={back} style={styles.back} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8}>
        <Ionicons name="chevron-back" size={22} color={ed.ink} />
      </Pressable>
      <Text style={[edType.hero, { marginTop: 20 }]} accessibilityRole="header">Your nights</Text>

      {failed && !nights ? (
        <View style={{ marginTop: 20 }}>
          <Text style={edType.body}>VIIBE could not load your nights.</Text>
          <Pressable onPress={() => { haptic.tap(); load(); }} style={styles.retry} accessibilityRole="button">
            <Text style={[edType.bodyStrong]}>Try again</Text>
          </Pressable>
        </View>
      ) : !nights ? (
        <ActivityIndicator color={ed.ink} style={{ marginTop: 60 }} />
      ) : nights.length === 0 ? (
        <Text style={[edType.body, { marginTop: 14 }]}>
          No event nights yet. Take a reading while you are inside an event, and its card shows up here once the event ends.
        </Text>
      ) : (
        <View style={{ marginTop: 24 }}>
          {nights.map((n) => (
            <View key={n.event.id} style={styles.row}>
              <Pressable style={styles.open} onPress={() => card(n.event.id)} accessibilityRole="button" accessibilityLabel={`${n.event.name}, see your night`}>
                <Text style={edType.title} numberOfLines={2}>{n.event.name}</Text>
                <Text style={[edType.caption, { marginTop: 4, fontSize: 13 }]} numberOfLines={1}>
                  {[n.event.starts_at ? dayDate(n.event.starts_at, true) : null, n.event.area].filter(Boolean).join(', ')}
                </Text>
                {n.overall ? <Text style={[edType.caption, { marginTop: 4, fontSize: 13, color: ed.inkSoft }]}>You said {OVERALL_LABEL[n.overall]}</Text> : null}
              </Pressable>
              {n.can_give_verdict ? (
                <Pressable style={styles.btn} onPress={() => verdict(n.event.id)} accessibilityRole="button" accessibilityLabel={`Give your verdict on ${n.event.name}`}>
                  <Text style={styles.btnText}>Give verdict</Text>
                </Pressable>
              ) : <Ionicons name="chevron-forward" size={18} color={ed.inkFaint} />}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ed.bg },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: ed.raised, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderTopWidth: 1, borderTopColor: ed.line },
  open: { flex: 1, paddingVertical: 18 },
  btn: { height: 44, paddingHorizontal: 18, borderRadius: edRadius.pill, backgroundColor: ed.ink, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 14, fontWeight: '700', color: ed.bg },
  retry: { marginTop: 16, alignSelf: 'flex-start', height: 44, paddingHorizontal: 18, borderRadius: edRadius.pill, backgroundColor: ed.raised, alignItems: 'center', justifyContent: 'center' },
});
