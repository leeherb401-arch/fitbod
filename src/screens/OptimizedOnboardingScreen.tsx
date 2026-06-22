// Optimized OnboardingScreen — 3-screen max with Demo Mode + Gamified Progress
// Spec: /home/team/shared/GROWTH_PLAN.md Section 6.A — Stages 2-4

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  StatusBar,
  Animated,
} from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { trackOnboarding, trackOnboardingComplete, trackSourceConnected } from '../services/AnalyticsService';

interface OptimizedOnboardingProps {
  onComplete: (demoMode?: boolean) => void;
}

type Step = 'value-prop' | 'connect' | 'score';

const AVAILABLE_SOURCES = [
  { id: 'apple_health', icon: '🍎', label: 'Apple Health', connected: false },
  { id: 'google_fit', icon: '📱', label: 'Google Fit', connected: false },
  { id: 'fitbit', icon: '⌚', label: 'Fitbit', connected: false },
  { id: 'garmin', icon: '🏃', label: 'Garmin', connected: false },
];

export const OptimizedOnboarding: React.FC<OptimizedOnboardingProps> = ({ onComplete }) => {
  const [step, setStep] = useState<Step>('value-prop');
  const [sources, setSources] = useState(AVAILABLE_SOURCES);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  const connectedCount = sources.filter(s => s.connected).length;
  const totalSources = sources.length;

  useEffect(() => {
    trackOnboarding();
  }, []);

  // Shimmer animation for the score reveal
  useEffect(() => {
    if (step === 'score') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(shimmerAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
          Animated.timing(shimmerAnim, { toValue: 0.3, duration: 1500, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [step]);

  // Auto-transition from value-prop after 2s
  useEffect(() => {
    if (step === 'value-prop') {
      const timer = setTimeout(() => setStep('connect'), 2500);
      return () => clearTimeout(timer);
    }
  }, [step]);

  // Animate progress bar when sources change
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: connectedCount / totalSources,
      duration: 400,
      useNativeDriver: false,
    }).start();
  }, [connectedCount]);

  // Simulated delay then show score
  const proceedToScore = (demo: boolean) => {
    setIsDemoMode(demo);
    trackOnboardingComplete();
    setTimeout(() => setStep('score'), 1500);
  };

  const handleConnectSource = (sourceId: string) => {
    trackSourceConnected(sourceId);
    setSources(prev => prev.map(s => s.id === sourceId ? { ...s, connected: true } : s));
    // Don't auto-advance — let user connect more sources
  };

  const handleContinue = () => {
    // If at least 1 source connected, advance. Otherwise treat as demo.
    onComplete(connectedCount === 0); // true = demo mode if no sources
  };

  // --- Screen 1: Value Prop ---
  if (step === 'value-prop') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
        <View style={styles.container}>
          <Text style={styles.heroIcon}>🫀</Text>
          <Text style={styles.title}>Your Health,{'\n'}Unified</Text>
          <Text style={styles.subtitle}>
            One score to understand how your sleep, activity, and mood all connect.
          </Text>
          <View style={styles.privacyRow}>
            <Text style={styles.lockIcon}>🔒</Text>
            <Text style={styles.privacyText}>End-to-end encrypted. Your data stays yours.</Text>
          </View>
          <View style={styles.progressDots}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.dot, i === 0 && styles.dotActive]} />
            ))}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // --- Screen 2: Connect Sources (Gamified) ---
  if (step === 'connect') {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
        <View style={styles.container}>
          <Text style={styles.heroIcon}>
            {connectedCount === 0 ? '🔗' : connectedCount >= 2 ? '🎉' : '🔗'}
          </Text>
          <Text style={styles.title}>Connect Your Health</Text>
          <Text style={styles.subtitle}>
            Grant access to your health data and we'll calculate your Body Resonance Score instantly.
          </Text>

          {/* Gamified Progress Bar */}
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>
                {connectedCount} of {totalSources} sources connected
              </Text>
              <Text style={styles.progressPercent}>
                {Math.round((connectedCount / totalSources) * 100)}%
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    width: progressAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]}
              />
            </View>
            {/* Milestone pips */}
            <View style={styles.milestoneRow}>
              {sources.map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.milestone,
                    { backgroundColor: i < connectedCount ? '#10B981' : '#334155' },
                  ]}
                >
                  <Text style={styles.milestoneText}>
                    {i < connectedCount ? '✓' : `${i + 1}`}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Source Connection Buttons */}
          <View style={styles.sourceRow}>
            {sources.map((source) => (
              <TouchableOpacity
                key={source.id}
                style={[
                  styles.sourceBtn,
                  source.connected && styles.sourceBtnConnected,
                ]}
                onPress={() => !source.connected && handleConnectSource(source.id)}
                disabled={source.connected}
              >
                <Text style={styles.sourceIcon}>{source.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.sourceLabel,
                      source.connected && styles.sourceLabelConnected,
                    ]}
                  >
                    {source.label}
                  </Text>
                  {source.connected && (
                    <Text style={styles.sourceSubtext}>Connected ✓</Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.sourceAction,
                    source.connected && { color: '#10B981' },
                  ]}
                >
                  {source.connected ? '✓ Connected' : 'Connect'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* CTA Row */}
          <View style={styles.ctaRow}>
            {connectedCount > 0 ? (
              <TouchableOpacity
                style={styles.continueBtn}
                onPress={() => proceedToScore(false)}
              >
                <Text style={styles.continueBtnText}>
                  Continue with {connectedCount} Source{connectedCount > 1 ? 's' : ''}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.demoBtn}
                onPress={() => proceedToScore(true)}
              >
                <Text style={styles.demoBtnText}>📱 Explore with Sample Data</Text>
              </TouchableOpacity>
            )}
            {connectedCount > 0 && (
              <TouchableOpacity
                style={styles.demoLinkBtn}
                onPress={() => proceedToScore(true)}
              >
                <Text style={styles.demoLinkText}>Add more later — Show demo instead</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.progressDots}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.dot, i === 1 && styles.dotActive]} />
            ))}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // --- Screen 3: Score Reveal ---
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
      <View style={styles.container}>
        {/* Demo mode badge */}
        {isDemoMode && (
          <View style={styles.demoBadge}>
            <Text style={styles.demoBadgeText}>📱 Sample Data</Text>
          </View>
        )}

        {/* Resonance gauge with shimmer */}
        <View style={styles.gaugeContainer}>
          <Animated.View style={[styles.gaugeRing, { opacity: shimmerAnim }]}>
            <View style={styles.gaugeInner}>
              <Text style={styles.scoreText}>84</Text>
              <Text style={styles.scoreLabel}>Body{'\n'}Resonance</Text>
            </View>
          </Animated.View>
        </View>

        <Text style={styles.congratsText}>🎉 Your Score is Ready!</Text>
        <Text style={styles.resultSubtitle}>
          Your Body Resonance Score is the pulse of your well-being. Track it daily to understand your health trends.
        </Text>

        {isDemoMode && (
          <View style={styles.demoInfoBox}>
            <Text style={styles.demoInfoIcon}>💡</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.demoInfoTitle}>Exploring with Sample Data</Text>
              <Text style={styles.demoInfoText}>
                Connect your Apple Health or Google Fit to see your real Body Resonance Score.
              </Text>
            </View>
          </View>
        )}

        <TouchableOpacity style={styles.continueBtn} onPress={handleContinue}>
          <Text style={styles.continueBtnText}>Go to Dashboard</Text>
        </TouchableOpacity>

        <View style={styles.progressDots}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.dot, i === 2 && styles.dotActive]} />
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#0F172A' },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xxl },

  // Screen 1: Value Prop
  heroIcon: { fontSize: 64, marginBottom: spacing.xl },
  title: { fontSize: 32, fontWeight: '700', color: '#FFFFFF', textAlign: 'center', lineHeight: 38 },
  subtitle: { fontSize: 15, color: '#94A3B8', textAlign: 'center', lineHeight: 22, marginTop: spacing.md, marginBottom: spacing.xl },
  privacyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: '#1E293B', borderRadius: borderRadius.md, padding: spacing.md, marginBottom: spacing.xxxl },
  lockIcon: { fontSize: 16 },
  privacyText: { fontSize: 13, color: '#64748B', flex: 1 },
  progressDots: { flexDirection: 'row', gap: spacing.sm, position: 'absolute', bottom: 60 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#334155' },
  dotActive: { width: 24, borderRadius: 4, backgroundColor: '#10B981' },

  // Screen 2: Connect (Gamified)
  progressSection: { width: '100%', marginBottom: spacing.lg },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  progressLabel: { fontSize: 13, fontWeight: '600', color: '#CBD5E1' },
  progressPercent: { fontSize: 13, fontWeight: '700', color: '#10B981' },
  progressTrack: { height: 6, backgroundColor: '#1E293B', borderRadius: 3, overflow: 'hidden', marginBottom: spacing.sm },
  progressFill: { height: '100%', backgroundColor: '#10B981', borderRadius: 3 },
  milestoneRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  milestone: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  milestoneText: { fontSize: 10, fontWeight: '700', color: '#FFFFFF' },

  sourceRow: { width: '100%', gap: spacing.sm, marginBottom: spacing.lg },
  sourceBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', borderRadius: borderRadius.md, padding: spacing.md, borderWidth: 1, borderColor: '#334155' },
  sourceBtnConnected: { borderColor: '#10B981', backgroundColor: '#10B98110' },
  sourceIcon: { fontSize: 22, marginRight: spacing.md },
  sourceLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  sourceLabelConnected: { color: '#10B981' },
  sourceSubtext: { fontSize: 11, color: '#10B981', marginTop: 1 },
  sourceAction: { fontSize: 12, fontWeight: '700', color: '#10B981' },

  ctaRow: { width: '100%', gap: spacing.sm, alignItems: 'center' },
  continueBtn: { backgroundColor: '#10B981', paddingVertical: spacing.lg, paddingHorizontal: spacing.xxxl, borderRadius: borderRadius.md, width: '100%', alignItems: 'center' },
  continueBtnText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  demoBtn: { backgroundColor: '#8B5CF6', paddingVertical: spacing.lg, paddingHorizontal: spacing.xxxl, borderRadius: borderRadius.md, width: '100%', alignItems: 'center' },
  demoBtnText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  demoLinkBtn: { paddingVertical: spacing.sm },
  demoLinkText: { fontSize: 13, color: '#64748B' },

  // Screen 3: Score Reveal
  gaugeContainer: { alignItems: 'center', marginBottom: spacing.xl },
  gaugeRing: { width: 180, height: 180, borderRadius: 90, backgroundColor: 'transparent', borderWidth: 8, borderColor: '#10B981', alignItems: 'center', justifyContent: 'center' },
  gaugeInner: { alignItems: 'center' },
  scoreText: { fontSize: 52, fontWeight: '800', color: '#FFFFFF', letterSpacing: -1 },
  scoreLabel: { fontSize: 11, color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5, textAlign: 'center', marginTop: 2 },
  congratsText: { fontSize: 22, fontWeight: '700', color: '#FFFFFF', marginBottom: spacing.sm },
  resultSubtitle: { fontSize: 14, color: '#94A3B8', textAlign: 'center', lineHeight: 20, marginBottom: spacing.lg },

  // Demo mode info box
  demoBadge: { backgroundColor: '#8B5CF6', paddingHorizontal: 14, paddingVertical: 4, borderRadius: 12, marginBottom: spacing.md },
  demoBadgeText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  demoInfoBox: { flexDirection: 'row', backgroundColor: '#1E293B', borderRadius: borderRadius.md, padding: spacing.md, marginBottom: spacing.lg, width: '100%', gap: spacing.md, alignItems: 'flex-start' },
  demoInfoIcon: { fontSize: 20 },
  demoInfoTitle: { fontSize: 13, fontWeight: '700', color: '#FFFFFF', marginBottom: 2 },
  demoInfoText: { fontSize: 12, color: '#94A3B8', lineHeight: 17 },
});
