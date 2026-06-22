// ResonanceGauge Component
// SVG-based circular progress bar with gradient transition (Red -> Amber -> Emerald)
// Design spec: /home/team/shared/specs/ResonanceGauge.md

import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors, typography, spacing } from '../theme';
import { getResonanceGradient, getResonanceStatus } from '../utils/helpers';

interface ResonanceGaugeProps {
  score: number; // 0-100
  size?: number;
  strokeWidth?: number;
}

const CIRCUMFERENCE = 628; // 2 * PI * 100

export const ResonanceGauge: React.FC<ResonanceGaugeProps> = ({
  score,
  size = 256,
  strokeWidth = 12,
}) => {
  const clampedScore = Math.min(100, Math.max(0, score));
  const gradient = getResonanceGradient(clampedScore);
  const status = getResonanceStatus(clampedScore);
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: clampedScore,
      duration: 1500,
      useNativeDriver: false,
    }).start();
  }, [clampedScore]);

  const [animatedOffset, setAnimatedOffset] = React.useState(CIRCUMFERENCE);

  useEffect(() => {
    const listener = animatedValue.addListener(({ value }) => {
      const offset = CIRCUMFERENCE - (CIRCUMFERENCE * value) / 100;
      setAnimatedOffset(offset);
    });
    return () => animatedValue.removeListener(listener);
  }, [animatedValue]);

  const center = size / 2;
  const radius = center - strokeWidth;
  const viewBox = `0 0 ${size} ${size}`;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={viewBox}>
        <Defs>
          <LinearGradient id="resonanceGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={gradient.start} />
            <Stop offset="100%" stopColor={gradient.end} />
          </LinearGradient>
        </Defs>

        {/* Background Track */}
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.surface}
          strokeWidth={strokeWidth}
          fill="none"
        />

        {/* Active Progress */}
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke="url(#resonanceGradient)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={animatedOffset}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>

      {/* Center Content */}
      <View style={styles.centerContent}>
        <Text style={styles.score}>{Math.round(clampedScore)}</Text>
        <Text style={styles.label}>Body Resonance</Text>
        <Text style={[styles.status, { color: gradient.start }]}>{status}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
  },
  score: {
    ...typography.hero,
    fontSize: 56,
    color: colors.text,
    letterSpacing: -1,
  },
  label: {
    ...typography.label,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  status: {
    ...typography.bodyBold,
    marginTop: spacing.xs,
  },
});