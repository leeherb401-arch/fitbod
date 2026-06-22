// StreakBadge Component
// 7-day check-in badge system for retention mechanics
// Spec: /home/team/shared/GROWTH_PLAN.md Section 6.C.3

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { trackStreakDay } from '../services/AnalyticsService';

interface StreakBadgeProps {
  currentStreak: number; // Current consecutive days
  days: Array<{
    day: number;
    completed: boolean;
    label: string;
  }>;
}

export const StreakBadge: React.FC<StreakBadgeProps> = ({ currentStreak, days }) => {
  // Track streak when rendered with a streak
  React.useEffect(() => {
    if (currentStreak > 0) {
      trackStreakDay(currentStreak);
    }
  }, [currentStreak]);

  return (
    <View style={styles.container}>
      {/* Streak counter */}
      <View style={styles.streakHeader}>
        <Text style={styles.fireIcon}>🔥</Text>
        <View style={styles.streakInfo}>
          <Text style={styles.streakValue}>{currentStreak}</Text>
          <Text style={styles.streakLabel}>day streak</Text>
        </View>
        <View style={styles.streakBadge}>
          <Text style={styles.streakBadgeText}>
            {currentStreak >= 7 ? '🏆 Champion' : currentStreak >= 3 ? '💪 Consistent' : '🌱 Getting Started'}
          </Text>
        </View>
      </View>

      {/* 7-day tracker */}
      <View style={styles.daysRow}>
        {days.map((day, i) => (
          <View key={i} style={styles.dayItem}>
            <View
              style={[
                styles.dayCircle,
                day.completed && styles.dayCircleCompleted,
                !day.completed && day.day === currentStreak + 1 && styles.dayCircleCurrent,
              ]}
            >
              <Text
                style={[
                  styles.dayCircleText,
                  day.completed && styles.dayCircleTextCompleted,
                ]}
              >
                {day.completed ? '✓' : day.day === currentStreak + 1 ? '·' : ''}
              </Text>
            </View>
            <Text style={[styles.dayLabel, day.completed && styles.dayLabelCompleted]}>
              {day.label}
            </Text>
          </View>
        ))}
      </View>

      {/* Milestone markers */}
      <View style={styles.milestoneRow}>
        {[3, 7].map((milestone) => (
          <View
            key={milestone}
            style={[
              styles.milestone,
              currentStreak >= milestone && styles.milestoneReached,
            ]}
          >
            <Text style={styles.milestoneIcon}>
              {milestone === 3 ? '💪' : '🏆'}
            </Text>
            <Text style={styles.milestoneText}>{milestone} days</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E293B',
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
  },
  streakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  fireIcon: {
    fontSize: 32,
    marginRight: spacing.md,
  },
  streakInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  streakValue: {
    fontSize: 36,
    fontWeight: '800',
    color: '#F59E0B',
  },
  streakLabel: {
    fontSize: 14,
    color: '#94A3B8',
  },
  streakBadge: {
    backgroundColor: '#F59E0B20',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  streakBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F59E0B',
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  dayItem: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0F172A',
    borderWidth: 2,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleCompleted: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  dayCircleCurrent: {
    borderColor: '#F59E0B',
    borderStyle: 'dashed',
  },
  dayCircleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  dayCircleTextCompleted: {
    color: '#FFFFFF',
  },
  dayLabel: {
    fontSize: 10,
    color: '#64748B',
  },
  dayLabelCompleted: {
    color: '#10B981',
    fontWeight: '600',
  },
  milestoneRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  milestone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    backgroundColor: '#0F172A',
  },
  milestoneReached: {
    backgroundColor: '#10B98120',
  },
  milestoneIcon: {
    fontSize: 14,
  },
  milestoneText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
});