/**
 * Trending (docs/design/afterglow, D1): "Most loved last week" and "Better in
 * memory", for Tonight and Intel. Verified verdicts only. With nothing to show,
 * the shelves don't render at all: no placeholder shelf.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ed, edType, edSpace, edRadius } from '../../theme/editorial';
import haptic from '../../utils/haptics';
import GlowLine from './GlowLine';
import { STOCK } from '../home/HomeSections';
import { getTrending } from '../../services/afterglow';

const SCENE_NAME: Record<string, string> = {
  rave: 'Rave', festival: 'Festival', concert: 'Concert', block_party: 'Block party', club: 'Club', lounge: 'Lounge',
};

function photoFor(type?: string): string {
  return (STOCK as Record<string, string>)[type || ''] || STOCK.rave;
}

export default function TrendingShelves({ city }: { city: string }) {
  const [loved, setLoved] = useState<any[]>([]);
  const [memory, setMemory] = useState<any[]>([]);

  useEffect(() => {
    let live = true;
    getTrending(city).then((t) => { if (live) { setLoved(t.most_loved || []); setMemory(t.best_in_memory || []); } }).catch(() => {});
    return () => { live = false; };
  }, [city]);

  const open = (id: string) => { haptic.tap(); router.push(`/venue/${id}` as any); };

  return (
    <>
      {loved.length > 0 && (
        <View style={styles.shelf}>
          <Text style={[edType.title, styles.pad, { marginBottom: 12 }]}>Most loved last week</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {loved.map((r) => (
              <Pressable key={r.id} onPress={() => open(r.id)} style={styles.photoCard} accessibilityRole="button"
                accessibilityLabel={`${r.name}, ${Math.round(r.score)} from ${r.verdicts} verdicts`}>
                <Image source={{ uri: photoFor(r.venue_type) }} style={StyleSheet.absoluteFill} contentFit="cover" />
                <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.85)']} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
                <View style={styles.cap}>
                  <Text style={styles.score}>{Math.round(r.score)}</Text>
                  <Text style={[edType.label, { color: ed.inkSoft, fontWeight: '500' }]}>from {r.verdicts} verdicts</Text>
                  <Text style={[edType.bodyStrong, { marginTop: 8 }]} numberOfLines={1}>{r.name}</Text>
                  <Text style={edType.caption} numberOfLines={1}>{[SCENE_NAME[r.venue_type], r.area].filter(Boolean).join(', ')}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      {memory.length > 0 && (
        <View style={styles.shelf}>
          <Text style={[edType.title, styles.pad, { marginBottom: 12 }]}>Better in memory</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {memory.map((r) => (
              <Pressable key={r.id} onPress={() => open(r.id)} style={styles.memCard} accessibilityRole="button">
                <GlowLine mini animate={false} height={88} values={(r.timeline || []).map((p: any) => p.average)}
                  memory={r.score} average={r.live?.average ?? null} />
                <Text style={[edType.bodyStrong, { marginTop: 8 }]} numberOfLines={1}>{r.name}</Text>
                <Text style={edType.caption}>{Math.round(r.score)} against {Math.round(r.live?.average ?? 0)} live</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  shelf: { marginTop: edSpace.shelf },
  pad: { paddingHorizontal: edSpace.gutter },
  row: { paddingHorizontal: edSpace.gutter, gap: 12 },
  photoCard: { width: 196, height: 248, borderRadius: edRadius.md, overflow: 'hidden', backgroundColor: ed.surface },
  cap: { position: 'absolute', left: 14, right: 14, bottom: 12 },
  score: { fontSize: 28, lineHeight: 30, fontWeight: '700', letterSpacing: -0.8, color: ed.ink },
  memCard: { width: 228, backgroundColor: ed.surface, borderRadius: edRadius.md, padding: 14, paddingBottom: 16 },
});
