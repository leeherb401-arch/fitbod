// CorrelationChart Component
// Scatter plot with trend line for holistic correlation visualization

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { colors, typography, spacing, borderRadius } from '../theme';
import { CorrelationPair } from '../types';

interface CorrelationChartProps {
  data: CorrelationPair;
  width?: number;
  height?: number;
}

export const CorrelationChart: React.FC<CorrelationChartProps> = ({
  data,
  width = 300,
  height = 180,
}) => {
  const padding = { top: 20, right: 16, bottom: 30, left: 40 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  if (!data.dataPoints || data.dataPoints.length === 0) {
    return (
      <View style={[styles.container, { width, height }]}>
        <Text style={styles.emptyText}>No correlation data yet</Text>
      </View>
    );
  }

  // Calculate bounds
  const xValues = data.dataPoints.map((d) => d.x);
  const yValues = data.dataPoints.map((d) => d.y);
  const xMin = Math.min(...xValues);
  const xMax = Math.max(...xValues);
  const yMin = Math.min(...yValues);
  const yMax = Math.max(...yValues);
  const xRange = xMax - xMin || 1;
  const yRange = yMax - yMin || 1;

  // Map data to SVG coordinates
  const points = data.dataPoints.map((d) => ({
    x: padding.left + ((d.x - xMin) / xRange) * chartW,
    y: padding.top + chartH - ((d.y - yMin) / yRange) * chartH,
    label: d.label,
  }));

  // Simple linear regression for trend line
  const n = data.dataPoints.length;
  const sumX = data.dataPoints.reduce((s, d) => s + d.x, 0);
  const sumY = data.dataPoints.reduce((s, d) => s + d.y, 0);
  const sumXY = data.dataPoints.reduce((s, d) => s + d.x * d.y, 0);
  const sumX2 = data.dataPoints.reduce((s, d) => s + d.x * d.x, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  const trendX1 = xMin;
  const trendY1 = slope * xMin + intercept;
  const trendX2 = xMax;
  const trendY2 = slope * xMax + intercept;

  const trendLine = {
    x1: padding.left + ((trendX1 - xMin) / xRange) * chartW,
    y1: padding.top + chartH - ((trendY1 - yMin) / yRange) * chartH,
    x2: padding.left + ((trendX2 - xMin) / xRange) * chartW,
    y2: padding.top + chartH - ((trendY2 - yMin) / yRange) * chartH,
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{data.label}</Text>
        <View
          style={[
            styles.trendBadge,
            {
              backgroundColor:
                data.trend === 'positive'
                  ? colors.emerald + '20'
                  : data.trend === 'negative'
                  ? colors.red + '20'
                  : colors.amber + '20',
            },
          ]}
        >
          <Text
            style={[
              styles.trendText,
              {
                color:
                  data.trend === 'positive'
                    ? colors.emerald
                    : data.trend === 'negative'
                    ? colors.red
                    : colors.amber,
              },
            ]}
          >
            {data.trend === 'positive' ? '↑ Positive' : data.trend === 'negative' ? '↓ Negative' : '→ Neutral'}
          </Text>
        </View>
      </View>

      <Svg width={width} height={height}>
        {/* Y axis label */}
        <SvgText
          x={8}
          y={padding.top + chartH / 2}
          fill={colors.textMuted}
          fontSize={10}
          textAnchor="middle"
          rotation={-90}
          originX={8}
          originY={padding.top + chartH / 2}
        >
          {data.metricY}
        </SvgText>

        {/* X axis label */}
        <SvgText
          x={padding.left + chartW / 2}
          y={height - 4}
          fill={colors.textMuted}
          fontSize={10}
          textAnchor="middle"
        >
          {data.metricX}
        </SvgText>

        {/* Axes */}
        <Line
          x1={padding.left}
          y1={padding.top}
          x2={padding.left}
          y2={padding.top + chartH}
          stroke={colors.divider}
          strokeWidth={1}
        />
        <Line
          x1={padding.left}
          y1={padding.top + chartH}
          x2={padding.left + chartW}
          y2={padding.top + chartH}
          stroke={colors.divider}
          strokeWidth={1}
        />

        {/* Trend line */}
        <Line
          x1={trendLine.x1}
          y1={trendLine.y1}
          x2={trendLine.x2}
          y2={trendLine.y2}
          stroke={colors.textMuted}
          strokeWidth={1.5}
          strokeDasharray="4,4"
          opacity={0.6}
        />

        {/* Data points */}
        {points.map((p, i) => (
          <Circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={4}
            fill={colors.activity || '#F43F5E'}
            opacity={0.8}
          />
        ))}
      </Svg>

      {data.insight && (
        <Text style={styles.insight}>💡 {data.insight}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.bodyBold,
    color: colors.text,
  },
  trendBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  trendText: {
    ...typography.caption,
    fontWeight: '600',
  },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    paddingTop: 60,
  },
  insight: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.md,
    fontStyle: 'italic',
  },
});