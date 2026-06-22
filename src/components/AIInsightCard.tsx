// AIInsightCard Component
// Horizontally scrollable insight card for the AI Insight Engine
// Spec: /home/team/shared/specs/AI-Insight-Correlation.md

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { AIInsight } from '../types';

interface AIInsightCardProps {
  insight: AIInsight;
  onPress?: (insight: AIInsight) => void;
  variant?: 'horizontal' | 'vertical';
}

const typeConfig = {
  alert: { icon: '⚡', bgColor: '#EF444420', borderColor: '#EF4444' },
  info: { icon: '💡', bgColor: '#3B82F620', borderColor: '#3B82F6' },
  achievement: { icon: '🏆', bgColor: '#10B98120', borderColor: '#10B981' },
  trend: { icon: '📈', bgColor: '#8B5CF620', borderColor: '#8B5CF6' },
};

// Category-based accent colors for the border
const categoryColors: Record<string, string> = {
  sleep: '#8B5CF6',
  activity: '#F43F5E',
  blood_pressure: '#3B82F6',
  mood: '#FDE047',
  weight: '#06B6D4',
  nutrition: '#10B981',
  heart_rate: '#EF4444',
  general: '#10B981',
};

export const AIInsightCard: React.FC<AIInsightCardProps> = ({
  insight,
  onPress,
  variant = 'horizontal',
}) => {
  const config = typeConfig[insight.type] || typeConfig.info;
  const borderColor = categoryColors[insight.category] || config.borderColor;

  return (
    <TouchableOpacity
      style={[
        styles.container,
        variant === 'vertical' && styles.containerVertical,
        { borderLeftColor: borderColor },
      ]}
      onPress={() => onPress?.(insight)}
      activeOpacity={0.7}
    >
      <View style={[styles.iconBox, { backgroundColor: config.bgColor }]}>
        <Text style={styles.icon}>{config.icon}</Text>
      </View>
      <View style={styles.content}>
        <Text style={styles.title}>{insight.title}</Text>
        <Text style={styles.description} numberOfLines={2}>
          {insight.description}
        </Text>
      </View>
      {variant === 'horizontal' && (
        <Text style={styles.chevron}>›</Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderLeftWidth: 3,
    padding: spacing.lg,
    marginRight: spacing.md,
    width: 280,
    minHeight: 80,
    alignItems: 'center',
  },
  containerVertical: {
    width: '100%',
    marginRight: 0,
    marginBottom: spacing.sm,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    marginTop: 2,
  },
  icon: {
    fontSize: 16,
  },
  content: {
    flex: 1,
  },
  title: {
    ...typography.bodyBold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  description: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  chevron: {
    fontSize: 20,
    color: colors.textMuted,
    marginLeft: spacing.sm,
  },
});