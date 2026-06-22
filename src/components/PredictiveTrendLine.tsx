// PredictiveTrendLine Component
// SVG chart: solid line for history, dashed for projection, glowing goal line
// Spec: /home/team/shared/specs/premium-features.md

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Line, Circle, Defs, LinearGradient, Stop, Rect, Text as SvgText } from 'react-native-svg';
import { colors, typography, spacing, borderRadius } from '../theme';

interface Point {
  x: number;
  y: number;
  label: string;
}

interface PredictiveTrendLineProps {
  historicalData: Point[];
  projectedData: Point[];
  goalValue: number;
  xLabel?: string;
  yLabel?: string;
  width?: number;
  height?: number;
}

export const PredictiveTrendLine: React.FC<PredictiveTrendLineProps> = ({
  historicalData,
  projectedData,
  goalValue,
  xLabel = 'Days',
  yLabel = 'Value',
  width = 340,
  height = 200,
}) => {
  const padding = { top: 24, right: 20, bottom: 36, left: 44 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const allData = [...historicalData, ...projectedData];
  if (allData.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.emptyText}>No data available</Text>
      </View>
    );
  }

  const allY = allData.map((d) => d.y);
  const allX = allData.map((d) => d.x);
  const yMin = Math.min(...allY, goalValue * 0.9);
  const yMax = Math.max(...allY, goalValue * 1.1);
  const xMin = Math.min(...allX);
  const xMax = Math.max(...allX);
  const yRange = yMax - yMin || 1;
  const xRange = xMax - xMin || 1;

  // Map points to SVG coordinates
  const mapX = (val: number) => padding.left + ((val - xMin) / xRange) * chartW;
  const mapY = (val: number) => padding.top + chartH - ((val - yMin) / yRange) * chartH;

  const mappedHistorical = historicalData.map((p) => ({ ...p, cx: mapX(p.x), cy: mapY(p.y) }));
  const mappedProjected = projectedData.map((p) => ({ ...p, cx: mapX(p.x), cy: mapY(p.y) }));

  const historicalPath = mappedHistorical
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx} ${p.cy}`)
    .join(' ');

  const projectedPath = mappedProjected
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx} ${p.cy}`)
    .join(' ');

  const goalY = mapY(goalValue);

  // X-axis ticks (5 ticks)
  const xTicks = 5;
  const yTicks = 4;

  return (
    <View style={styles.container}>
      <Svg width={width} height={height}>
        {/* Gradient Definition for projection area */}
        <Defs>
          <LinearGradient id="projectionGradient" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#10B981" stopOpacity={0.15} />
            <Stop offset="1" stopColor="#10B981" stopOpacity={0.01} />
          </LinearGradient>
        </Defs>

        {/* Grid */}
        {Array.from({ length: yTicks }, (_, i) => {
          const y = padding.top + (i / yTicks) * chartH;
          return (
            <Line key={`yg-${i}`} x1={padding.left} y1={y} x2={padding.left + chartW} y2={y}
              stroke="#1E293B" strokeWidth={0.5} />
          );
        })}

        {/* Axes */}
        <Line x1={padding.left} y1={padding.top} x2={padding.left} y2={padding.top + chartH}
          stroke="#334155" strokeWidth={1} />
        <Line x1={padding.left} y1={padding.top + chartH} x2={padding.left + chartW} y2={padding.top + chartH}
          stroke="#334155" strokeWidth={1} />

        {/* Y-axis labels */}
        {Array.from({ length: yTicks + 1 }, (_, i) => {
          const y = padding.top + chartH - (i / yTicks) * chartH;
          const val = yMin + (i / yTicks) * yRange;
          return (
            <SvgText key={`yl-${i}`} x={padding.left - 8} y={y + 4} fill="#64748B" fontSize={10} textAnchor="end">
              {val.toFixed(1)}
            </SvgText>
          );
        })}

        {/* X-axis labels */}
        {Array.from({ length: xTicks + 1 }, (_, i) => {
          const x = padding.left + (i / xTicks) * chartW;
          const dayIdx = Math.round((i / xTicks) * (allData.length - 1));
          return (
            <SvgText key={`xl-${i}`} x={x} y={padding.top + chartH + 18} fill="#64748B" fontSize={10} textAnchor="middle">
              {allData[dayIdx]?.label || ''}
            </SvgText>
          );
        })}

        {/* Goal Line */}
        <Line x1={padding.left} y1={goalY} x2={padding.left + chartW} y2={goalY}
          stroke="#10B981" strokeWidth={1.5} strokeDasharray="6,3" opacity={0.8} />
        <SvgText x={padding.left + chartW - 4} y={goalY - 6} fill="#10B981" fontSize={10} fontWeight="600" textAnchor="end">
          Goal
        </SvgText>

        {/* Projection area fill */}
        {mappedProjected.length >= 2 && (
          <Path
            d={`${projectedPath} L ${mappedProjected[mappedProjected.length - 1].cx} ${padding.top + chartH} L ${mappedProjected[0].cx} ${padding.top + chartH} Z`}
            fill="url(#projectionGradient)"
          />
        )}

        {/* Historical line (solid) */}
        {mappedHistorical.length >= 2 && (
          <Path d={historicalPath} stroke="#8B5CF6" strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {/* Projection line (dashed) */}
        {mappedProjected.length >= 2 && (
          <Path d={projectedPath} stroke="#10B981" strokeWidth={2.5} fill="none" strokeDasharray="8,4" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {/* Historical data points */}
        {mappedHistorical.map((p, i) => (
          <Circle key={`hp-${i}`} cx={p.cx} cy={p.cy} r={3.5} fill="#8B5CF6" />
        ))}

        {/* Projected data points */}
        {mappedProjected.map((p, i) => (
          <Circle key={`pp-${i}`} cx={p.cx} cy={p.cy} r={3} fill="#10B981" opacity={0.7} />
        ))}

        {/* Axis titles */}
        <SvgText x={padding.left + chartW / 2} y={height - 2} fill="#64748B" fontSize={10} textAnchor="middle">
          {xLabel}
        </SvgText>
        <SvgText x={10} y={padding.top + chartH / 2} fill="#64748B" fontSize={10} textAnchor="middle" rotation={-90}
          originX={10} originY={padding.top + chartH / 2}>
          {yLabel}
        </SvgText>
      </Svg>

      {/* Legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#8B5CF6' }]} />
          <Text style={styles.legendText}>Historical</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#10B981', opacity: 0.7 }]} />
          <Text style={styles.legendText}>Projected</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#10B981', opacity: 0.5, borderStyle: 'dashed' }]} />
          <Text style={styles.legendText}>Goal</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E293B',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
    marginTop: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  emptyText: {
    color: '#64748B',
    fontSize: 14,
    padding: 60,
  },
});