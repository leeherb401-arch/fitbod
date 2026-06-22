// OnboardingScreen - Welcome, Privacy, Source Connection, Baseline Setup

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  StatusBar,
  Dimensions,
} from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { SourceConnectionCard } from '../components/SourceConnectionCard';
import { SourceConnection } from '../types';

const { width } = Dimensions.get('window');

// Mock source connections
const initialSources: SourceConnection[] = [
  { id: 'apple_health', name: 'Apple Health', isConnected: false, icon: '🍎', lastSynced: undefined },
  { id: 'google_fit', name: 'Google Fit', isConnected: false, icon: '📱', lastSynced: undefined },
  { id: 'fitbit', name: 'Fitbit', isConnected: false, icon: '⌚', lastSynced: undefined },
  { id: 'garmin', name: 'Garmin', isConnected: false, icon: '⏱️', lastSynced: undefined },
];

interface OnboardingScreenProps {
  onComplete: () => void;
}

type Step = 'welcome' | 'privacy' | 'sources' | 'baseline';

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
  const [step, setStep] = useState<Step>('welcome');
  const [sources, setSources] = useState(initialSources);

  const handleToggleSource = (id: string, connected: boolean) => {
    setSources((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, isConnected: connected, lastSynced: connected ? 'Just now' : undefined } : s
      )
    );
  };

  const renderWelcome = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.heroIcon}>🫀</Text>
      <Text style={styles.title}>Your Health,{"\n"}Unified & Encrypted</Text>
      <Text style={styles.subtitle}>
        Fitbod brings all your health data into one intelligent dashboard. Track, understand, and
        improve your well-being with AI-powered insights.
      </Text>
      <View style={styles.featureList}>
        {[
          { icon: '📊', text: 'Unified health dashboard' },
          { icon: '🤖', text: 'AI-powered insights' },
          { icon: '🔒', text: 'End-to-end encrypted' },
          { icon: '🎤', text: 'Voice-first logging' },
        ].map((f, i) => (
          <View key={i} style={styles.featureRow}>
            <Text style={styles.featureIcon}>{f.icon}</Text>
            <Text style={styles.featureText}>{f.text}</Text>
          </View>
        ))}
      </View>
      <TouchableOpacity style={styles.primaryButton} onPress={() => setStep('privacy')}>
        <Text style={styles.primaryButtonText}>Get Started</Text>
      </TouchableOpacity>
    </View>
  );

  const renderPrivacy = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.heroIcon}>🔒</Text>
      <Text style={styles.title}>Your Privacy Matters</Text>
      <Text style={styles.subtitle}>
        Fitbod uses zero-knowledge architecture. Your health data is encrypted end-to-end and never
        leaves your device unencrypted. We cannot see your data — only you can.
      </Text>
      <View style={styles.privacyPoints}>
        {[
          { icon: '🔐', text: 'End-to-end encryption', desc: 'Data encrypted on your device' },
          { icon: '👁️', text: 'Zero-knowledge', desc: 'We never see your raw health data' },
          { icon: '📱', text: 'On-device processing', desc: 'AI runs locally when possible' },
        ].map((p, i) => (
          <View key={i} style={styles.privacyCard}>
            <Text style={styles.privacyIcon}>{p.icon}</Text>
            <View style={styles.privacyContent}>
              <Text style={styles.privacyTitle}>{p.text}</Text>
              <Text style={styles.privacyDesc}>{p.desc}</Text>
            </View>
          </View>
        ))}
      </View>
      <TouchableOpacity style={styles.primaryButton} onPress={() => setStep('sources')}>
        <Text style={styles.primaryButtonText}>Continue</Text>
      </TouchableOpacity>
    </View>
  );

  const renderSources = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.heroIcon}>🔗</Text>
      <Text style={styles.title}>Connect Your Sources</Text>
      <Text style={styles.subtitle}>
        Sync your data from your favorite health platforms. All data is end-to-end encrypted.
      </Text>
      <View style={styles.sourcesList}>
        {sources.map((source) => (
          <SourceConnectionCard
            key={source.id}
            source={source}
            onToggle={handleToggleSource}
          />
        ))}
      </View>
      <TouchableOpacity style={styles.primaryButton} onPress={() => setStep('baseline')}>
        <Text style={styles.primaryButtonText}>Continue</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.skipButton} onPress={() => setStep('baseline')}>
        <Text style={styles.skipText}>Skip for now</Text>
      </TouchableOpacity>
    </View>
  );

  const renderBaseline = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.heroIcon}>🎤</Text>
      <Text style={styles.title}>Tell Me How You're Feeling</Text>
      <Text style={styles.subtitle}>
        Want to do a quick voice check-in? Just tap the mic and tell us how you're feeling today.
        Or tap "Done" to start your journey.
      </Text>
      <View style={styles.voicePreview}>
        <Text style={styles.voiceIcon}>🎤</Text>
        <Text style={styles.voiceHint}>"I feel great today, had 8 hours of sleep"</Text>
      </View>
      <TouchableOpacity style={styles.primaryButton} onPress={onComplete}>
        <Text style={styles.primaryButtonText}>Done - Let's Go!</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.skipButton} onPress={onComplete}>
        <Text style={styles.skipText}>Skip voice check-in</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.background} />

      {/* Progress dots */}
      <View style={styles.progressContainer}>
        {(['welcome', 'privacy', 'sources', 'baseline'] as Step[]).map((s, i) => (
          <View
            key={s}
            style={[
              styles.progressDot,
              step === s && styles.progressDotActive,
              i <= (['welcome', 'privacy', 'sources', 'baseline'].indexOf(step))
                ? styles.progressDotCompleted
                : null,
            ]}
          />
        ))}
      </View>

      <View style={styles.content}>
        {step === 'welcome' && renderWelcome()}
        {step === 'privacy' && renderPrivacy()}
        {step === 'sources' && renderSources()}
        {step === 'baseline' && renderBaseline()}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
  },
  stepContainer: {
    flex: 1,
    paddingHorizontal: spacing.xxl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroIcon: {
    fontSize: 64,
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h1,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xxl,
  },
  featureList: {
    width: '100%',
    marginBottom: spacing.xxl,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  featureIcon: {
    fontSize: 20,
    marginRight: spacing.md,
    width: 30,
  },
  featureText: {
    ...typography.body,
    color: colors.text,
  },
  primaryButton: {
    backgroundColor: colors.emerald,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xxxl,
    width: '100%',
    alignItems: 'center',
  },
  primaryButtonText: {
    ...typography.bodyBold,
    color: '#FFFFFF',
    fontSize: 18,
  },
  skipButton: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  skipText: {
    ...typography.body,
    color: colors.textMuted,
  },
  // Privacy
  privacyPoints: {
    width: '100%',
    marginBottom: spacing.xxl,
  },
  privacyCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  privacyIcon: {
    fontSize: 24,
    marginRight: spacing.md,
  },
  privacyContent: {
    flex: 1,
  },
  privacyTitle: {
    ...typography.bodyBold,
    color: colors.text,
  },
  privacyDesc: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  // Sources
  sourcesList: {
    width: '100%',
    marginBottom: spacing.xxl,
  },
  // Baseline
  voicePreview: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xxl,
    alignItems: 'center',
    width: '100%',
    marginBottom: spacing.xxl,
  },
  voiceIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  voiceHint: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  // Progress
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceLight,
  },
  progressDotActive: {
    width: 24,
    borderRadius: 4,
    backgroundColor: colors.emerald,
  },
  progressDotCompleted: {
    backgroundColor: colors.emerald,
  },
});