/**
 * "Give verdict" on an ended event's page. Shows only to someone who was
 * inside: the ask while verdicts are open, or the one they gave. Everyone
 * else sees nothing here and goes straight to "How it went".
 */
import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ed, edType, edSpace, edRadius } from '../../theme/editorial';
import haptic from '../../utils/haptics';
import { MyVerdict, OVERALL_LABEL, clock, getMyVerdict, weekday } from '../../services/afterglow';

export default function YourVerdict({ eventId }: { eventId: string }) {
  const [me, setMe] = useState<MyVerdict | null>(null);
  // On focus, not mount: coming back from giving a verdict must show it.
  useFocusEffect(useCallback(() => {
    let live = true;
    getMyVerdict(eventId).then((m) => live && setMe(m)).catch(() => { /* signed out or offline: nothing to ask */ });
    return () => { live = false; };
  }, [eventId]));

  if (!me || !(me.eligible || me.verdict)) return null;
  const given = me.verdict;
  const go = () => {
    haptic.tap();
    router.push({ pathname: given ? '/wrapped/night' : '/afterglow/[id]', params: { id: eventId } } as any);
  };
  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={edType.bodyStrong}>{given ? `You said ${OVERALL_LABEL[given.overall]}` : 'You were there. How was it?'}</Text>
        <Text style={[edType.caption, { marginTop: 2 }]}>
          {given ? 'Your night is saved as a card' : me.closes_at ? `Open until ${weekday(me.closes_at)} ${clock(me.closes_at)}` : 'One verdict each'}
        </Text>
      </View>
      <Pressable onPress={go} style={[styles.btn, given && styles.btnQuiet]} accessibilityRole="button">
        <Text style={[styles.btnText, given && { color: ed.ink }]}>{given ? 'See your night' : 'Give verdict'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 24, marginHorizontal: edSpace.gutter, padding: 16, borderRadius: edRadius.md, backgroundColor: ed.surface },
  btn: { height: 44, paddingHorizontal: 18, borderRadius: edRadius.pill, backgroundColor: ed.ink, alignItems: 'center', justifyContent: 'center' },
  btnQuiet: { backgroundColor: ed.raised },
  btnText: { fontSize: 14, fontWeight: '700', color: ed.bg },
});
