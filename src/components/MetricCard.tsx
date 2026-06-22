// MetricCard Component
// Icon on left, Label/Value in center, Trend sparkline on right

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, typography, spacing, borderRadius } from '../theme';
import { MetricCardData } from '../types';

interface MetricCardProps extends MetricCardData {}

const trendPaths = {
  up: 'M 0 20 Q 10 5 20 15 Q 30 25 40 10',
  down: 'M 0 10 Q 10 25 20 15 Q 30 5 40 20',
  flat: 'M 0 15 Q 10 17 20 15 Q 30 13 40 15',
};

export const MetricCard: React.FC<MetricCardProps> = ({
  icon,
  label,
  value,
  unit,
  trend,
  color,
}) => {
  return (
    <View style={styles.container}>
      {/* Icon */}
      <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
        <Text style={[styles.icon, { color }]}>{icon}</Text>
      </View>

      {/* Label and Value */}
      <View style={styles.content}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.valueRow}>
          <Text style={styles.value}>{value}</Text>
          <Text style={styles.unit}>{unit}</Text>
        </View>
      </View>

      {/* Trend sparkline */}
      <View style={styles.sparkline}>
        <Svg width={40} height={25} viewBox="0 0 40 25">
          <Path
            d={trendPaths[trend]}
            stroke={color}
            strokeWidth={2}
            fill="none"
            strokeLinecap="round"
          />
        </Svg>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  icon: {
    fontSize: 18,
  },
  content: {
    flex: 1,
  },
  label: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: 2,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  value: {
    ...typography.h2,
    color: colors.text,
    marginRight: spacing.xs,
  },
  unit: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  sparkline: {
    marginLeft: spacing.sm,
    opacity: 0.8,
  },
});