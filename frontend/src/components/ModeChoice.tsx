/**
 * ModeChoice: the first screen after the splash, every launch (G8, Editorial Night).
 *
 * One question: see Lagos as it really is right now, or take the demo tour of
 * the finished app. Everything that used to greet people on open (recaps,
 * streak bonus, the tour) lives inside the demo; live opens straight onto the
 * real app with nothing on top of it.
 *
 * The question is the one bold thing, in the hero type. Live is the solid ink
 * card; the demo is the quiet second choice. No glow, no gradient.
 */
import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import haptic from '../utils/haptics';
import { ed, edType, edRadius } from '../theme/editorial';

interface Props {
  onLive: () => void;
  onDemo: () => void;
}

export default function ModeChoice({ onLive, onDemo }: Props) {
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 450, useNativeDriver: true }).start();
  }, []);

  // haptic: tap on either choice
  const pick = (fn: () => void) => () => {
    haptic.tap();
    fn();
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 28 }]}>
      <Animated.View style={[styles.inner, { opacity: fade }]}>
        <View>
          <Text style={styles.wordmark}>VIIBE</Text>
          <Text style={[edType.hero, { marginTop: 40 }]}>How do you want to see Lagos?</Text>
        </View>

        <View style={styles.choices}>
          <TouchableOpacity activeOpacity={0.85} onPress={pick(onLive)} accessibilityRole="button"
            accessibilityLabel="See Lagos live. Real readings from people inside venues right now.">
            <View style={styles.cardPrimary}>
              <View style={styles.cardHead}>
                <View style={styles.liveDot} />
                <Text style={styles.cardTitle}>See Lagos live</Text>
                <Ionicons name="arrow-forward" size={20} color={ed.bg} />
              </View>
              <Text style={styles.cardBody}>
                Real readings from people inside venues right now. A quiet night looks quiet.
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.85} onPress={pick(onDemo)} accessibilityRole="button"
            accessibilityLabel="Take the demo tour. Sample data.">
            <View style={styles.cardSecondary}>
              <View style={styles.cardHead}>
                <Ionicons name="play-circle-outline" size={20} color={ed.gold} />
                <Text style={[styles.cardTitle, { color: ed.ink }]}>Take the demo tour</Text>
                <Ionicons name="arrow-forward" size={20} color={ed.inkSoft} />
              </View>
              <Text style={styles.cardBodyMuted}>
                A full night in Lagos the way VIIBE works when the whole city is reading. Sample data.
              </Text>
            </View>
          </TouchableOpacity>

          <Text style={styles.footnote}>You can switch any time from your Profile.</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ed.bg, paddingHorizontal: 24 },
  inner: { flex: 1, justifyContent: 'space-between' },
  wordmark: { fontSize: 20, fontWeight: '700', letterSpacing: 6, color: ed.ink },
  choices: { gap: 12 },
  cardPrimary: { borderRadius: edRadius.md, padding: 20, backgroundColor: ed.ink },
  cardSecondary: { borderRadius: edRadius.md, padding: 20, borderWidth: 1, borderColor: ed.line, backgroundColor: ed.surface },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: ed.success },
  cardTitle: { color: ed.bg, fontSize: 20, lineHeight: 26, fontWeight: '700', flex: 1 },
  cardBody: { color: ed.bg, opacity: 0.8, fontSize: 15, lineHeight: 21 },
  cardBodyMuted: { color: ed.inkSoft, fontSize: 15, lineHeight: 21 },
  footnote: { ...edType.caption, textAlign: 'center', marginTop: 8 },
});
