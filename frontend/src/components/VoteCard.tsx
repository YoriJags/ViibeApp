/**
 * VoteCard: crew venue vote (G8, Editorial Night).
 * Each option is a row with a quiet fill bar for its share of the votes.
 */
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ed, edType, edRadius } from '../theme/editorial';

interface VoteOption {
  id: string;
  name: string;
  area: string;
  current_vibe_score: number;
  energy_level: string;
  votes: number;
  voters: string[];
}

interface VoteCardProps {
  options: VoteOption[];
  totalVotes: number;
  hasVoted: boolean;
  userId: string;
  onVote: (venueId: string) => void;
  winner?: VoteOption | null;
}

export default function VoteCard({ options, totalVotes, hasVoted, userId, onVote, winner }: VoteCardProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[edType.bodyStrong, { flex: 1 }]}>
          {winner ? `The crew picked ${winner.name}` : 'Where tonight?'}
        </Text>
        <Text style={edType.caption}>{totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}</Text>
      </View>

      {options.map((option) => {
        const isWinner = winner?.id === option.id;
        const userVoted = option.voters.includes(userId);
        const percentage = totalVotes > 0 ? (option.votes / totalVotes) * 100 : 0;
        const barWidth = `${Math.max(percentage, 2)}%`;

        return (
          // haptic: tap (in the screen's handleCastVote)
          <TouchableOpacity
            key={option.id}
            style={[styles.option, (isWinner || userVoted) && styles.optionOn]}
            onPress={() => !hasVoted && onVote(option.id)}
            disabled={hasVoted}
            activeOpacity={hasVoted ? 1 : 0.7}
            accessibilityRole="button"
            accessibilityState={{ disabled: hasVoted, selected: userVoted }}
            accessibilityLabel={`${option.name}, ${option.area}${hasVoted ? `, ${Math.round(percentage)} percent` : ''}`}
          >
            {hasVoted && <View style={[styles.fillBar, { width: barWidth as any }]} />}

            <View style={styles.optionContent}>
              <View style={{ flex: 1 }}>
                <Text style={edType.bodyStrong} numberOfLines={1}>{option.name}</Text>
                <Text style={edType.caption}>{option.area}</Text>
              </View>
              <View style={styles.optionRight}>
                {hasVoted && <Text style={styles.percentage}>{Math.round(percentage)}%</Text>}
                {userVoted && <Ionicons name="checkmark-circle" size={18} color={ed.ink} />}
                {isWinner && <Ionicons name="trophy-outline" size={18} color={ed.gold} />}
              </View>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: ed.surface,
    borderRadius: edRadius.md,
    borderWidth: 1,
    borderColor: ed.line,
    padding: 16,
    gap: 8,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  option: {
    borderRadius: edRadius.sm,
    borderWidth: 1,
    borderColor: ed.line,
    backgroundColor: ed.bg,
    overflow: 'hidden',
    minHeight: 56,
    justifyContent: 'center',
  },
  optionOn: { borderColor: ed.lineStrong },
  fillBar: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: ed.raised },
  optionContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10 },
  optionRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  percentage: { fontSize: 14, fontWeight: '700', color: ed.ink },
});
