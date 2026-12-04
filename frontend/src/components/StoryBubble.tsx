/**
 * StoryBubble - Circular story indicator (like Instagram)
 * Shows gradient ring around avatar/venue initial
 */
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ed } from '../theme/editorial';

interface StoryBubbleProps {
  username: string;
  onPress: () => void;
  isViewed?: boolean;
  size?: number;
}

export default function StoryBubble({ username, onPress, isViewed = false, size = 56 }: StoryBubbleProps) {
  const initial = (username ?? '?').charAt(0).toUpperCase();
  // An ink ring for a new story, a faint one once seen. No gradient; pink is
  // kept for the page's one action.
  const ring = isViewed ? ed.lineStrong : ed.ink;

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`Story from ${username}`}>
      <View style={[styles.ring, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2, borderColor: ring }]}>
        <View style={[styles.inner, { width: size, height: size, borderRadius: size / 2 }]}>
          <Text style={[styles.initial, { fontSize: size * 0.36 }]}>{initial}</Text>
        </View>
      </View>
      <Text style={styles.name} numberOfLines={1}>{username}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  ring: { justifyContent: 'center', alignItems: 'center', borderWidth: 2 },
  inner: { backgroundColor: ed.raised, justifyContent: 'center', alignItems: 'center' },
  initial: { color: ed.ink, fontWeight: '700' },
  name: { color: ed.inkSoft, fontSize: 11, textAlign: 'center', marginTop: 4, maxWidth: 62 },
});
