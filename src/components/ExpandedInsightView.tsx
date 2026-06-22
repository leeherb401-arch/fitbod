// ExpandedInsightView - Full-screen insight detail view
// Spec: /home/team/shared/specs/AI-Insight-Correlation.md

import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Animated,
  Dimensions,
} from 'react-native';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { colors, typography, spacing, borderRadius } from '../theme';
import type { AIInsight, MetricType } from '../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ExpandedInsightViewProps {
  insight: AIInsight;
  onClose: () => void;
}

// Mini sparkline component for evidence metrics
const MiniSparkline: React.FC<{
  data: number[];
  color: string;
  label: string;
  width?: number;
  height?: number;
}> = ({ data, color, label, width = 140, height = 60 }) => {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pad = { top: 5, bottom: 20, left: 5, right: 5 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;

  const points = data.map((v, i) => ({
    x: pad.left + (i / (data.length - 1)) * chartW,
    y: pad.top + chartH - ((v - min) / range) * chartH,
  }));

  const pathData = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  const avg = data.reduce((s, v) => s + v, 0) / data.length;
  const trend = data[data.length - 1] > data[0] ? 'up' : 'down';

  return (
    <View style={{ width, height, alignItems: 'center' }}>
      <Svg width={width} height={height}>
        {/* Grid line (average) */}
        <Line
          x1={pad.left}
          y1={pad.top + chartH - ((avg - min) / range) * chartH}
          x2={pad.left + chartW}
          y2={pad.top + chartH - ((avg - min) / range) * chartH}
          stroke={colors.divider}
          strokeWidth={0.5}
          strokeDasharray="3,3"
        />
        {/* Area fill */}
        <Path
          d={`${pathData} L ${points[points.length - 1].x} ${pad.top + chartH} L ${points[0].x} ${pad.top + chartH} Z`}
          fill={color + '15'}
        />
        {/* Line */}
        <Path
          d={pathData}
          stroke={color}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* End dot */}
        <Circle
          cx={points[points.length - 1].x}
          cy={points[points.length - 1].y}
          r={3}
          fill={color}
        />
      </Svg>
      <Text style={styles.sparklineLabel}>{label}</Text>
    </View>
  );
};

// Category color mapping
const categoryConfig: Record<string, { color: string; icon: string }> = {
  sleep: { color: '#8B5CF6', icon: '🌙' },
  activity: { color: '#F43F5E', icon: '🏃' },
  blood_pressure: { color: '#3B82F6', icon: '❤️' },
  mood: { color: '#FDE047', icon: '😊' },
  weight: { color: '#06B6D4', icon: '⚖️' },
  nutrition: { color: '#10B981', icon: '🥗' },
  heart_rate: { color: '#EF4444', icon: '💓' },
  general: { color: '#10B981', icon: '💡' },
};

export const ExpandedInsightView: React.FC<ExpandedInsightViewProps> = ({ insight, onClose }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.6, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const config = categoryConfig[insight.category] || categoryConfig.general;

  // Generate mock sparkline data based on category
  const generateTrendData = (): number[] => {
    const base: Record<string, number> = {
      sleep: 7,
      activity: 8000,
      blood_pressure: 120,
      mood: 7,
      weight: 78,
      nutrition: 2200,
      heart_rate: 72,
    };
    const b = base[insight.category] || 50;
    return Array.from({ length: 7 }, (_, i) => b + Math.sin(i * 0.8) * b * 0.15 + (Math.random() - 0.5) * b * 0.1);
  };

  const metricData = generateTrendData();
  const comparisonData = generateTrendData().map(v => v * (0.85 + Math.random() * 0.3));

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
          <Animated.View style={[styles.badge, { opacity: pulseAnim }]}>
            <Text style={styles.badgeText}>AI Analysis</Text>
          </Animated.View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Title */}
          <View style={styles.titleSection}>
            <View style={[styles.titleIcon, { backgroundColor: config.color + '20' }]}>
              <Text style={styles.titleIconText}>{config.icon}</Text>
            </View>
            <Text style={styles.title}>{insight.title}</Text>
          </View>

          {/* Body */}
          <View style={styles.bodySection}>
            <Text style={styles.bodyText}>{insight.description}</Text>
          </View>

          {/* Evidence Metrics - Sparklines */}
          <View style={styles.evidenceSection}>
            <Text style={styles.evidenceTitle}>7-Day Trend</Text>
            <View style={styles.sparklineRow}>
              <MiniSparkline
                data={metricData}
                color={config.color}
                label={insight.category.charAt(0).toUpperCase() + insight.category.slice(1)}
              />
              <MiniSparkline
                data={comparisonData}
                color={config.color === '#8B5CF6' ? '#F43F5E' : '#8B5CF6'}
                label="Correlating Metric"
              />
            </View>
          </View>

          {/* Actionable Advice */}
          <View style={styles.adviceSection}>
            <Text style={styles.adviceTitle}>💡 Actionable Advice</Text>
            <Text style={styles.adviceText}>
              {insight.category === 'sleep'
                ? 'Maintain your current sleep schedule. Try a 20-min power nap if you feel afternoon fatigue.'
                : insight.category === 'activity'
                ? 'Consider a light recovery day tomorrow. Active recovery can boost your mood.'
                : 'Keep tracking these metrics to discover more patterns.'}
            </Text>
            <TouchableOpacity style={styles.adviceButton}>
              <Text style={styles.adviceButtonText}>Schedule a 5-min breathing exercise →</Text>
            </TouchableOpacity>
          </View>

          {/* Privacy Note */}
          <View style={styles.privacyNote}>
            <Text style={styles.privacyText}>
              🔒 This insight was generated locally on your device using encrypted data.
            </Text>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    color: colors.text,
    fontSize: 16,
  },
  badge: {
    backgroundColor: colors.emerald + '30',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  badgeText: {
    ...typography.caption,
    color: colors.emerald,
    fontWeight: '700',
  },
  titleSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
    gap: spacing.md,
  },
  titleIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleIconText: {
    fontSize: 22,
  },
  title: {
    ...typography.h2,
    color: colors.text,
    flex: 1,
  },
  bodySection: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  bodyText: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 24,
  },
  evidenceSection: {
    marginBottom: spacing.lg,
  },
  evidenceTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.md,
  },
  sparklineRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  sparklineLabel: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  adviceSection: {
    backgroundColor: colors.emerald + '10',
    borderWidth: 1,
    borderColor: colors.emerald + '30',
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  adviceTitle: {
    ...typography.bodyBold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  adviceText: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  adviceButton: {
    backgroundColor: colors.emerald,
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignSelf: 'flex-start',
  },
  adviceButtonText: {
    ...typography.bodyBold,
    color: '#FFFFFF',
    fontSize: 14,
  },
  privacyNote: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  privacyText: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});