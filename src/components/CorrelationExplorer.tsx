// CorrelationExplorer Component - Full-screen correlation exploration
// Spec: /home/team/shared/specs/AI-Insight-Correlation.md

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
  Modal,
} from 'react-native';
import Svg, { Circle, Line, Path, Rect, G, Text as SvgText } from 'react-native-svg';
import { colors, typography, spacing, borderRadius } from '../theme';
import type { MetricType, CorrelationPair } from '../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CHART_PADDING = { top: 30, right: 20, bottom: 50, left: 50 };
const CHART_WIDTH = SCREEN_WIDTH - spacing.xxl * 2;
const CHART_HEIGHT = 300;
const CHART_INNER_W = CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right;
const CHART_INNER_H = CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom;

// Metric display configuration
interface MetricConfig {
  label: string;
  unit: string;
  color: string;
}

const metricConfigs: Record<MetricType, MetricConfig> = {
  sleep: { label: 'Sleep', unit: 'hours', color: '#8B5CF6' },
  activity: { label: 'Activity', unit: 'steps', color: '#F43F5E' },
  blood_pressure: { label: 'BP', unit: 'mmHg', color: '#3B82F6' },
  mood: { label: 'Mood', unit: 'score', color: '#FDE047' },
  weight: { label: 'Weight', unit: 'kg', color: '#06B6D4' },
  nutrition: { label: 'Nutrition', unit: 'cal', color: '#10B981' },
  heart_rate: { label: 'Heart Rate', unit: 'bpm', color: '#EF4444' },
};

const metricKeys: MetricType[] = ['sleep', 'activity', 'mood', 'blood_pressure', 'weight', 'nutrition', 'heart_rate'];

// Time range options
type TimeRange = '7d' | '30d' | '90d';
const timeRangeOptions: { key: TimeRange; label: string }[] = [
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: '90d', label: '90 Days' },
];

// Generate mock data for correlation exploration
function generateMockData(
  metricX: MetricType,
  metricY: MetricType,
  days: number
): Array<{ x: number; y: number; resonanceScore: number; label: string }> {
  const baseValues: Record<MetricType, { min: number; max: number }> = {
    sleep: { min: 5, max: 9 },
    activity: { min: 2000, max: 15000 },
    blood_pressure: { min: 90, max: 140 },
    mood: { min: 3, max: 10 },
    weight: { min: 70, max: 85 },
    nutrition: { min: 1500, max: 3000 },
    heart_rate: { min: 55, max: 85 },
  };

  const now = new Date();
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(now);
    date.setDate(date.getDate() - (days - 1 - i));
    const xRange = baseValues[metricX];
    const yRange = baseValues[metricY];
    // Create some correlation between the two metrics
    const baseX = xRange.min + Math.random() * (xRange.max - xRange.min);
    const baseY = yRange.min + Math.random() * (yRange.max - yRange.min);
    // Add correlation factor
    const correlation = (baseX - xRange.min) / (xRange.max - xRange.min);
    const yWithCorrelation = yRange.min + correlation * (yRange.max - yRange.min) + (Math.random() - 0.5) * (yRange.max - yRange.min) * 0.3;
    const resonanceScore = 40 + Math.random() * 60;

    return {
      x: Math.round(baseX * 10) / 10,
      y: Math.round(yWithCorrelation * 10) / 10,
      resonanceScore: Math.round(resonanceScore),
      label: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
  });
}

// Map data to chart coordinates
function mapPoints(
  points: Array<{ x: number; y: number; resonanceScore: number; label: string }>,
  xMin: number, xMax: number,
  yMin: number, yMax: number
) {
  const xRange = xMax - xMin || 1;
  const yRange = yMax - yMin || 1;
  return points.map((p) => ({
    cx: CHART_PADDING.left + ((p.x - xMin) / xRange) * CHART_INNER_W,
    cy: CHART_PADDING.top + CHART_INNER_H - ((p.y - yMin) / yRange) * CHART_INNER_H,
    ...p,
  }));
}

function getResonanceColor(score: number): string {
  if (score >= 70) return '#10B981';
  if (score >= 40) return '#F59E0B';
  return '#EF4444';
}

function getTrendLineColor(trend: 'positive' | 'negative' | 'neutral'): string {
  if (trend === 'positive') return '#10B981';
  if (trend === 'negative') return '#EF4444';
  return '#64748B';
}

function getTrendLineStyle(trend: 'positive' | 'negative' | 'neutral'): string {
  if (trend === 'positive') return 'solid';
  return 'dashed';
}

interface CorrelationExplorerProps {
  initialX?: MetricType;
  initialY?: MetricType;
  initialTimeRange?: TimeRange;
}

export const CorrelationExplorer: React.FC<CorrelationExplorerProps> = ({
  initialX = 'sleep',
  initialY = 'mood',
  initialTimeRange = '7d',
}) => {
  const [metricX, setMetricX] = useState<MetricType>(initialX);
  const [metricY, setMetricY] = useState<MetricType>(initialY);
  const [timeRange, setTimeRange] = useState<TimeRange>(initialTimeRange);
  const [selectedPoint, setSelectedPoint] = useState<number | null>(null);
  const [showXDropdown, setShowXDropdown] = useState(false);
  const [showYDropdown, setShowYDropdown] = useState(false);

  // Animation for axis switch
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
  const data = generateMockData(metricX, metricY, days);

  const allX = data.map((d) => d.x);
  const allY = data.map((d) => d.y);
  const xMin = Math.min(...allX);
  const xMax = Math.max(...allX);
  const yMin = Math.min(...allY);
  const yMax = Math.max(...allY);

  const points = mapPoints(data, xMin, xMax, yMin, yMax);

  // Calculate trend line
  const n = data.length;
  const sumX = data.reduce((s, d) => s + d.x, 0);
  const sumY = data.reduce((s, d) => s + d.y, 0);
  const sumXY = data.reduce((s, d) => s + d.x * d.y, 0);
  const sumX2 = data.reduce((s, d) => s + d.x * d.x, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  const trendType: 'positive' | 'negative' | 'neutral' =
    slope > 0.05 ? 'positive' : slope < -0.05 ? 'negative' : 'neutral';

  const trendLineX1 = xMin;
  const trendLineY1 = slope * xMin + intercept;
  const trendLineX2 = xMax;
  const trendLineY2 = slope * xMax + intercept;

  const trendLineMappedX1 = CHART_PADDING.left + ((trendLineX1 - xMin) / (xMax - xMin || 1)) * CHART_INNER_W;
  const trendLineMappedY1 = CHART_PADDING.top + CHART_INNER_H - ((trendLineY1 - yMin) / (yMax - yMin || 1)) * CHART_INNER_H;
  const trendLineMappedX2 = CHART_PADDING.left + ((trendLineX2 - xMin) / (xMax - xMin || 1)) * CHART_INNER_W;
  const trendLineMappedY2 = CHART_PADDING.top + CHART_INNER_H - ((trendLineY2 - yMin) / (yMax - yMin || 1)) * CHART_INNER_H;

  const handleAxisChange = useCallback((axis: 'x' | 'y', metric: MetricType) => {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
    if (axis === 'x') {
      setMetricX(metric);
      setShowXDropdown(false);
    } else {
      setMetricY(metric);
      setShowYDropdown(false);
    }
    setSelectedPoint(null);
  }, [fadeAnim]);

  const axisConfigX = metricConfigs[metricX];
  const axisConfigY = metricConfigs[metricY];

  // Axes tick marks
  const xTicks = 5;
  const yTicks = 5;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Correlation Explorer</Text>
        <Text style={styles.subtitle}>
          How {axisConfigX.label} affects {axisConfigY.label}
        </Text>
      </View>

      {/* Time Range Toggle */}
      <View style={styles.timeRangeRow}>
        {timeRangeOptions.map((opt) => (
          <TouchableOpacity
            key={opt.key}
            style={[styles.timeBtn, timeRange === opt.key && styles.timeBtnActive]}
            onPress={() => setTimeRange(opt.key)}
          >
            <Text style={[styles.timeBtnText, timeRange === opt.key && styles.timeBtnTextActive]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Axis Selectors */}
      <View style={styles.axisSelectors}>
        <View style={styles.axisSelector}>
          <Text style={styles.axisLabel}>X-Axis</Text>
          <TouchableOpacity
            style={styles.dropdown}
            onPress={() => { setShowXDropdown(!showXDropdown); setShowYDropdown(false); }}
          >
            <View style={[styles.dropdownColor, { backgroundColor: axisConfigX.color }]} />
            <Text style={styles.dropdownText}>{axisConfigX.label}</Text>
            <Text style={styles.dropdownArrow}>▼</Text>
          </TouchableOpacity>
          {showXDropdown && (
            <View style={styles.dropdownMenu}>
              {metricKeys.map((key) => (
                <TouchableOpacity
                  key={key}
                  style={[styles.dropdownItem, key === metricX && styles.dropdownItemActive]}
                  onPress={() => handleAxisChange('x', key)}
                >
                  <View style={[styles.dropdownColor, { backgroundColor: metricConfigs[key].color }]} />
                  <Text style={styles.dropdownItemText}>{metricConfigs[key].label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <Text style={styles.vs}>vs</Text>

        <View style={styles.axisSelector}>
          <Text style={styles.axisLabel}>Y-Axis</Text>
          <TouchableOpacity
            style={styles.dropdown}
            onPress={() => { setShowYDropdown(!showYDropdown); setShowXDropdown(false); }}
          >
            <View style={[styles.dropdownColor, { backgroundColor: axisConfigY.color }]} />
            <Text style={styles.dropdownText}>{axisConfigY.label}</Text>
            <Text style={styles.dropdownArrow}>▼</Text>
          </TouchableOpacity>
          {showYDropdown && (
            <View style={styles.dropdownMenu}>
              {metricKeys.map((key) => (
                <TouchableOpacity
                  key={key}
                  style={[styles.dropdownItem, key === metricY && styles.dropdownItemActive]}
                  onPress={() => handleAxisChange('y', key)}
                >
                  <View style={[styles.dropdownColor, { backgroundColor: metricConfigs[key].color }]} />
                  <Text style={styles.dropdownItemText}>{metricConfigs[key].label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* Chart */}
      <Animated.View style={[styles.chartContainer, { opacity: fadeAnim }]}>
        <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
          {/* Grid lines */}
          {Array.from({ length: yTicks }, (_, i) => {
            const y = CHART_PADDING.top + (i / yTicks) * CHART_INNER_H;
            return (
              <Line
                key={`ygrid-${i}`}
                x1={CHART_PADDING.left}
                y1={y}
                x2={CHART_PADDING.left + CHART_INNER_W}
                y2={y}
                stroke={colors.divider}
                strokeWidth={0.5}
                opacity={0.5}
              />
            );
          })}
          {Array.from({ length: xTicks }, (_, i) => {
            const x = CHART_PADDING.left + (i / xTicks) * CHART_INNER_W;
            return (
              <Line
                key={`xgrid-${i}`}
                x1={x}
                y1={CHART_PADDING.top}
                x2={x}
                y2={CHART_PADDING.top + CHART_INNER_H}
                stroke={colors.divider}
                strokeWidth={0.5}
                opacity={0.5}
              />
            );
          })}

          {/* Axes */}
          <Line
            x1={CHART_PADDING.left} y1={CHART_PADDING.top}
            x2={CHART_PADDING.left} y2={CHART_PADDING.top + CHART_INNER_H}
            stroke={colors.textMuted} strokeWidth={1}
          />
          <Line
            x1={CHART_PADDING.left} y1={CHART_PADDING.top + CHART_INNER_H}
            x2={CHART_PADDING.left + CHART_INNER_W} y2={CHART_PADDING.top + CHART_INNER_H}
            stroke={colors.textMuted} strokeWidth={1}
          />

          {/* X-axis labels */}
          {Array.from({ length: xTicks + 1 }, (_, i) => {
            const x = CHART_PADDING.left + (i / xTicks) * CHART_INNER_W;
            const val = xMin + (i / xTicks) * (xMax - xMin);
            return (
              <SvgText
                key={`xlabel-${i}`}
                x={x}
                y={CHART_PADDING.top + CHART_INNER_H + 18}
                fill={colors.textMuted}
                fontSize={10}
                textAnchor="middle"
              >
                {metricX === 'activity' ? `${Math.round(val / 1000)}k` : val.toFixed(1)}
              </SvgText>
            );
          })}

          {/* Y-axis labels */}
          {Array.from({ length: yTicks + 1 }, (_, i) => {
            const y = CHART_PADDING.top + CHART_INNER_H - (i / yTicks) * CHART_INNER_H;
            const val = yMin + (i / yTicks) * (yMax - yMin);
            return (
              <SvgText
                key={`ylabel-${i}`}
                x={CHART_PADDING.left - 8}
                y={y + 4}
                fill={colors.textMuted}
                fontSize={10}
                textAnchor="end"
              >
                {val.toFixed(metricY === 'mood' ? 0 : 1)}
              </SvgText>
            );
          })}

          {/* Axis titles */}
          <SvgText
            x={CHART_PADDING.left + CHART_INNER_W / 2}
            y={CHART_HEIGHT - 4}
            fill={axisConfigX.color}
            fontSize={11}
            fontWeight="600"
            textAnchor="middle"
          >
            {axisConfigX.label} ({axisConfigX.unit})
          </SvgText>
          <SvgText
            x={12}
            y={CHART_PADDING.top + CHART_INNER_H / 2}
            fill={axisConfigY.color}
            fontSize={11}
            fontWeight="600"
            textAnchor="middle"
            rotation={-90}
            originX={12}
            originY={CHART_PADDING.top + CHART_INNER_H / 2}
          >
            {axisConfigY.label} ({axisConfigY.unit})
          </SvgText>

          {/* Trend line */}
          <Line
            x1={trendLineMappedX1}
            y1={trendLineMappedY1}
            x2={trendLineMappedX2}
            y2={trendLineMappedY2}
            stroke={getTrendLineColor(trendType)}
            strokeWidth={2}
            strokeDasharray={trendType === 'positive' ? '0' : '6,4'}
            opacity={0.7}
          />

          {/* Data points */}
          {points.map((p, i) => (
            <Circle
              key={i}
              cx={p.cx}
              cy={p.cy}
              r={selectedPoint === i ? 8 : 5}
              fill={getResonanceColor(p.resonanceScore)}
              opacity={selectedPoint === i ? 1 : 0.7}
              stroke={selectedPoint === i ? colors.text : 'none'}
              strokeWidth={selectedPoint === i ? 2 : 0}
              onPress={() => setSelectedPoint(selectedPoint === i ? null : i)}
            />
          ))}

          {/* Tooltip for selected point */}
          {selectedPoint !== null && points[selectedPoint] && (
            <G>
              <Rect
                x={Math.min(points[selectedPoint].cx + 12, CHART_WIDTH - 140)}
                y={Math.max(points[selectedPoint].cy - 40, 0)}
                width={130}
                height={34}
                rx={6}
                fill={colors.surface}
                opacity={0.95}
              />
              <SvgText
                x={Math.min(points[selectedPoint].cx + 24, CHART_WIDTH - 130)}
                y={Math.max(points[selectedPoint].cy - 20, 10)}
                fill={colors.text}
                fontSize={11}
              >
                {points[selectedPoint].label}
              </SvgText>
              <SvgText
                x={Math.min(points[selectedPoint].cx + 24, CHART_WIDTH - 130)}
                y={Math.max(points[selectedPoint].cy - 6, 24)}
                fill={colors.textSecondary}
                fontSize={10}
              >
                {axisConfigX.label}: {points[selectedPoint].x} | {axisConfigY.label}: {points[selectedPoint].y}
              </SvgText>
            </G>
          )}
        </Svg>
      </Animated.View>

      {/* Trend Summary */}
      <View style={styles.trendSummary}>
        <View style={[styles.trendBadge, { backgroundColor: getTrendLineColor(trendType) + '20' }]}>
          <Text style={[styles.trendBadgeText, { color: getTrendLineColor(trendType) }]}>
            {trendType === 'positive' ? '↑ Strong Positive' : trendType === 'negative' ? '↓ Strong Negative' : '→ No Correlation'}
          </Text>
        </View>
        <Text style={styles.trendDescription}>
          {trendType === 'positive'
            ? `Higher ${axisConfigX.label} tends to increase ${axisConfigY.label}`
            : trendType === 'negative'
            ? `Higher ${axisConfigX.label} tends to decrease ${axisConfigY.label}`
            : `No clear relationship between ${axisConfigX.label} and ${axisConfigY.label}`}
        </Text>
      </View>

      {/* Tap hint */}
      <Text style={styles.tapHint}>Tap a data point for details</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    padding: spacing.xxl,
  },
  header: {
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  timeRangeRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: 2,
    marginBottom: spacing.lg,
  },
  timeBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: borderRadius.sm,
  },
  timeBtnActive: {
    backgroundColor: colors.emerald,
  },
  timeBtnText: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '600',
  },
  timeBtnTextActive: {
    color: '#FFFFFF',
  },
  axisSelectors: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  axisSelector: {
    flex: 1,
    position: 'relative',
    zIndex: 10,
  },
  axisLabel: {
    ...typography.label,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  dropdownColor: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: spacing.sm,
  },
  dropdownText: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  dropdownArrow: {
    color: colors.textMuted,
    fontSize: 10,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 80,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    zIndex: 100,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  dropdownItemActive: {
    backgroundColor: colors.emerald + '15',
  },
  dropdownItemText: {
    ...typography.body,
    color: colors.text,
  },
  vs: {
    ...typography.bodyBold,
    color: colors.textMuted,
    paddingBottom: spacing.md,
  },
  chartContainer: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
  },
  trendSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  trendBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  trendBadgeText: {
    ...typography.caption,
    fontWeight: '700',
  },
  trendDescription: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  tapHint: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
    fontStyle: 'italic',
  },
});