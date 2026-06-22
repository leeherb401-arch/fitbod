// BurnoutGauge Component
// Semi-circle gauge showing fatigue/burnout risk (0-100)
// 0-30: Blue/Safe, 31-70: Yellow/Warning, 71-100: Red/High Risk
// Spec: /home/team/shared/specs/premium-features.md

import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { colors, typography, spacing, borderRadius } from '../theme';

interface BurnoutGaugeProps {
  riskScore: number; // 0-100
  size?: number;
}

export const BurnoutGauge: React.FC<BurnoutGaugeProps> = ({
  riskScore,
  size = 180,
}) => {
  const clampedScore = Math.min(100, Math.max(0, riskScore));
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: clampedScore,
      duration: 1200,
      useNativeDriver: false,
    }).start();
  }, [clampedScore]);

  const [animScore, setAnimScore] = React.useState(0);
  useEffect(() => {
    const listener = animatedValue.addListener(({ value }) => setAnimScore(value));
    return () => animatedValue.removeListener(listener);
  }, [animatedValue]);

  // Determine risk level
  const riskLevel: 'safe' | 'warning' | 'high' =
    clampedScore <= 30 ? 'safe' : clampedScore <= 70 ? 'warning' : 'high';

  const riskConfig = {
    safe: { label: 'Low Risk', color: '#3B82F6', endColor: '#60A5FA' },
    warning: { label: 'Moderate Risk', color: '#F59E0B', endColor: '#FBBF24' },
    high: { label: 'High Risk', color: '#EF4444', endColor: '#F87171' },
  };

  const config = riskConfig[riskLevel];

  // Semi-circle gauge path
  const radius = size / 2 - 20;
  const gaugeWidth = 16;
  const center = size / 2;

  // Background arc (semi-circle)
  const bgArcStart = 180;
  const bgArcEnd = 0;
  const bgArcLength = Math.PI * radius;

  // Active arc - 0 degrees at bottom-left, 180 degrees at bottom-right
  // We use startAngle = PI (left), endAngle = 0 (right), going clockwise
  const angleRange = Math.PI; // 180 degrees
  const activeAngle = (clampedScore / 100) * angleRange;

  const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
    const angleRad = ((angleDeg - 180) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(angleRad),
      y: cy + r * Math.sin(angleRad),
    };
  };

  const describeArc = (cx: number, cy: number, r: number, startAngle: number, endAngle: number) => {
    const start = polarToCartesian(cx, cy, r, endAngle);
    const end = polarToCartesian(cx, cy, r, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
  };

  return (
    <View style={[styles.container, { width: size }]}>
      <Svg width={size} height={size / 2 + 30} viewBox={`0 0 ${size} ${size / 2 + 30}`}>
        {/* Background track */}
        <Path
          d={describeArc(center, center, radius, 180, 0)}
          stroke="#1E293B"
          strokeWidth={gaugeWidth}
          fill="none"
          strokeLinecap="round"
        />

        {/* Active track - gradient */}
        <Defs>
          <LinearGradient id="burnoutGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={riskConfig.high.color} stopOpacity={riskLevel === 'high' ? 1 : 0.15} />
            <Stop offset="30%" stopColor={riskConfig.warning.color} stopOpacity={riskLevel === 'warning' ? 1 : 0.15} />
            <Stop offset="100%" stopColor={riskConfig.safe.color} stopOpacity={riskLevel === 'safe' ? 1 : 0.15} />
          </LinearGradient>
        </Defs>

        <Path
          d={describeArc(center, center, radius, 180, 180 - (clampedScore * 180) / 100)}
          stroke="url(#burnoutGrad)"
          strokeWidth={gaugeWidth}
          fill="none"
          strokeLinecap="round"
        />

        {/* Active indicator dot at the end of gauge */}
        {clampedScore > 0 && (
          <Circle
            cx={polarToCartesian(center, center, radius, 180 - (clampedScore * 180) / 100).x}
            cy={polarToCartesian(center, center, radius, 180 - (clampedScore * 180) / 100).y}
            r={6}
            fill={config.color}
          />
        )}
      </Svg>

      {/* Center content */}
      <View style={styles.centerContent}>
        <Text style={[styles.score, { color: config.color }]}>
          {Math.round(animScore)}
        </Text>
        <Text style={styles.label}>Fatigue Risk</Text>
      </View>

      {/* Status badge */}
      <View style={[styles.badge, { backgroundColor: config.color + '20' }]}>
        <Text style={[styles.badgeText, { color: config.color }]}>{config.label}</Text>
      </View>

      {/* Alert text for high risk */}
      {riskLevel === 'high' && (
        <View style={styles.alert}>
          <Text style={styles.alertText}>
            High risk of fatigue in 48 hours based on current activity load. We recommend a recovery day.
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingTop: spacing.sm,
  },
  centerContent: {
    position: 'absolute',
    top: 16,
    alignItems: 'center',
  },
  score: {
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -1,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    marginTop: spacing.sm,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  alert: {
    backgroundColor: '#EF444415',
    borderWidth: 1,
    borderColor: '#EF444430',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    width: '100%',
  },
  alertText: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 18,
    textAlign: 'center',
  },
});