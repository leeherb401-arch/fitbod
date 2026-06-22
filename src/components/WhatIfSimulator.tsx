// WhatIfSimulator Component
// Interactive "What-If" analysis tool for premium coaching
// Spec: /home/team/shared/specs/premium-features.md

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';

interface WhatIfSimulatorProps {
  metricName: string;
  metricUnit: string;
  currentValue: number;
  predictedImpact: Array<{
    metric: string;
    change: string;
    icon: string;
    color: string;
  }>;
}

export const WhatIfSimulator: React.FC<WhatIfSimulatorProps> = ({
  metricName,
  metricUnit,
  currentValue,
  predictedImpact,
}) => {
  const [adjustment, setAdjustment] = useState(0);
  const adjustments = [-2, -1, -0.5, 0, 0.5, 1, 2];

  return (
    <View style={styles.container}>
      {/* Header */}
      <Text style={styles.title}>🔮 What-If Analysis</Text>
      <Text style={styles.subtitle}>
        What if I change my {metricName.toLowerCase()}?
      </Text>

      {/* Current vs adjusted display */}
      <View style={styles.valueRow}>
        <View style={styles.valueBox}>
          <Text style={styles.valueLabel}>Current</Text>
          <Text style={styles.currentValue}>{currentValue}{metricUnit}</Text>
        </View>
        <Text style={styles.arrow}>→</Text>
        <View style={styles.valueBox}>
          <Text style={styles.valueLabel}>With Change</Text>
          <Text style={[styles.adjustedValue, { color: adjustment >= 0 ? '#10B981' : '#EF4444' }]}>
            {(currentValue + adjustment)}{metricUnit}
          </Text>
        </View>
      </View>

      {/* Adjustment slider (button-based for simplicity) */}
      <View style={styles.sliderContainer}>
        <Text style={styles.sliderLabel}>Adjust {metricName}</Text>
        <View style={styles.adjustmentRow}>
          {adjustments.map((val) => (
            <TouchableOpacity
              key={val}
              style={[
                styles.adjustmentBtn,
                adjustment === val && styles.adjustmentBtnActive,
              ]}
              onPress={() => setAdjustment(val)}
            >
              <Text
                style={[
                  styles.adjustmentBtnText,
                  adjustment === val && styles.adjustmentBtnTextActive,
                ]}
              >
                {val > 0 ? `+${val}` : val === 0 ? '0' : `${val}`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Predicted impact */}
      {adjustment !== 0 && (
        <View style={styles.impactSection}>
          <Text style={styles.impactTitle}>Predicted Impact:</Text>
          {predictedImpact.map((impact, i) => {
            const isPositive = impact.change.startsWith('+') || impact.change.includes('↓');
            return (
              <View key={i} style={styles.impactRow}>
                <View style={[styles.impactIconBox, { backgroundColor: impact.color + '20' }]}>
                  <Text style={styles.impactIcon}>{impact.icon}</Text>
                </View>
                <View style={styles.impactContent}>
                  <Text style={styles.impactMetric}>{impact.metric}</Text>
                  <Text style={[styles.impactChange, { color: impact.color }]}>
                    {impact.change}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Prompt when no adjustment */}
      {adjustment === 0 && (
        <Text style={styles.prompt}>Tap a value above to simulate the impact</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E293B',
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: spacing.lg,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
    gap: spacing.lg,
  },
  valueBox: {
    alignItems: 'center',
  },
  valueLabel: {
    fontSize: 11,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.xs,
  },
  currentValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  arrow: {
    fontSize: 24,
    color: '#64748B',
  },
  adjustedValue: {
    fontSize: 28,
    fontWeight: '800',
  },
  sliderContainer: {
    marginBottom: spacing.lg,
  },
  sliderLabel: {
    fontSize: 13,
    color: '#94A3B8',
    marginBottom: spacing.sm,
    fontWeight: '600',
  },
  adjustmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  adjustmentBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: borderRadius.sm,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  adjustmentBtnActive: {
    backgroundColor: '#10B98120',
    borderColor: '#10B981',
  },
  adjustmentBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  adjustmentBtnTextActive: {
    color: '#10B981',
  },
  impactSection: {
    backgroundColor: '#0F172A',
    borderRadius: borderRadius.md,
    padding: spacing.lg,
  },
  impactTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: spacing.md,
  },
  impactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  impactIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  impactIcon: {
    fontSize: 16,
  },
  impactContent: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  impactMetric: {
    fontSize: 14,
    color: '#CBD5E1',
  },
  impactChange: {
    fontSize: 14,
    fontWeight: '700',
  },
  prompt: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});