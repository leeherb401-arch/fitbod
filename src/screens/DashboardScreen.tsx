// DashboardScreen - Main health dashboard
// Design based on wireframes from /home/team/shared/wireframes.md

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
} from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { ResonanceGauge } from '../components/ResonanceGauge';
import { MetricCard } from '../components/MetricCard';
import { AIInsightCard } from '../components/AIInsightCard';
import { CorrelationChart } from '../components/CorrelationChart';
import { VoiceButton } from '../components/VoiceButton';
import type { MetricCardData, AIInsight, CorrelationPair } from '../types';
import { trackSourceConnected } from '../services/AnalyticsService';

interface DashboardScreenProps {
  isDemoMode?: boolean;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({ isDemoMode = false }) => {
const mockScore = 84;

const mockMetrics: MetricCardData[] = [
  { icon: '🌙', label: 'Sleep', value: '8', unit: 'h', trend: 'up', color: '#8B5CF6' },
  { icon: '🏃', label: 'Activity', value: '12,450', unit: 'steps', trend: 'up', color: '#F43F5E' },
  { icon: '😊', label: 'Mood', value: 'Great', unit: '', trend: 'up', color: '#FDE047' },
  { icon: '❤️', label: 'BP', value: '110/70', unit: 'mmHg', trend: 'flat', color: '#3B82F6' },
  { icon: '⚖️', label: 'Weight', value: '175', unit: 'lb', trend: 'down', color: '#06B6D4' },
];

const mockInsights: AIInsight[] = [
  {
    id: '1',
    title: 'Sleep Quality Improving',
    description: 'Your HRV is up 12% this week, correlating with consistent 8h sleep.',
    type: 'info',
    category: 'sleep',
    timestamp: new Date().toISOString(),
    isRead: false,
  },
  {
    id: '2',
    title: 'BP Trending Down',
    description: 'Your BP is 5% lower today. This correlates with your 8h sleep and high mood yesterday.',
    type: 'achievement',
    category: 'blood_pressure',
    timestamp: new Date().toISOString(),
    isRead: false,
  },
  {
    id: '3',
    title: 'Activity Alert',
    description: 'Based on your activity levels, we predict a potential fatigue spike tomorrow.',
    type: 'alert',
    category: 'activity',
    timestamp: new Date().toISOString(),
    isRead: false,
  },
];

const mockCorrelation: CorrelationPair = {
  id: '1',
  metricX: 'sleep',
  metricY: 'mood',
  label: 'Sleep vs. Mood',
  dataPoints: [
    { x: 5, y: 3, label: 'Mon' },
    { x: 6, y: 4, label: 'Tue' },
    { x: 7, y: 6, label: 'Wed' },
    { x: 8, y: 8, label: 'Thu' },
    { x: 7.5, y: 7, label: 'Fri' },
    { x: 8, y: 9, label: 'Sat' },
    { x: 8.5, y: 8.5, label: 'Sun' },
  ],
  trend: 'positive',
  insight: 'We noticed a strong link between your sleep duration and mood. Great consistency this week!',
};

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.background} />
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting}>Your Health,</Text>
            <Text style={styles.greetingHighlight}>Unified & Encrypted</Text>
          </View>
          <View style={styles.userIcon}>
            <Text style={styles.userIconText}>👤</Text>
          </View>
        </View>

        {/* Demo Mode Banner */}
        {isDemoMode && (
          <View style={styles.demoBanner}>
            <View style={styles.demoBannerContent}>
              <Text style={styles.demoBannerIcon}>📱</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.demoBannerTitle}>Viewing Demo Data</Text>
                <Text style={styles.demoBannerText}>
                  Connect your devices to see your real health insights.
                </Text>
              </View>
              <TouchableOpacity style={styles.demoBannerBtn}>
                <Text style={styles.demoBannerBtnText}>Connect</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* AI Insights Feed */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AI Insights</Text>
          <FlatList
            data={mockInsights}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <AIInsightCard insight={item} />}
            contentContainerStyle={styles.insightFeed}
          />
        </View>

        {/* Body Resonance Score */}
        <View style={styles.resonanceSection}>
          <ResonanceGauge score={mockScore} />
        </View>

        {/* Metrics Quick View */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Today's Metrics</Text>
          <View style={styles.metricsGrid}>
            {mockMetrics.map((metric, index) => (
              <MetricCard key={index} {...metric} />
            ))}
          </View>
        </View>

        {/* Correlation Highlight */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Correlations</Text>
          <CorrelationChart data={mockCorrelation} />
        </View>

        {/* Voice Logging Button */}
        <VoiceButton onVoiceResult={(text) => console.log('Voice:', text)} />

        <View style={styles.bottomSpacer} />
      </ScrollView>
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
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  headerLeft: {},
  greeting: {
    ...typography.body,
    color: colors.textMuted,
  },
  greetingHighlight: {
    ...typography.h1,
    color: colors.text,
    marginTop: spacing.xs,
  },
  userIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userIconText: {
    fontSize: 20,
  },
  section: {
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.xxl,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.md,
  },
  insightFeed: {
    paddingRight: spacing.xl,
  },
  resonanceSection: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  metricsGrid: {},
  bottomSpacer: {
    height: 40,
  },

  // Demo Mode Banner
  demoBanner: {
    marginHorizontal: spacing.xl,
    marginBottom: spacing.lg,
    backgroundColor: '#8B5CF615',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: '#8B5CF640',
    padding: spacing.md,
  },
  demoBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  demoBannerIcon: { fontSize: 20 },
  demoBannerTitle: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  demoBannerText: { fontSize: 11, color: '#94A3B8', marginTop: 1, lineHeight: 15 },
  demoBannerBtn: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 6,
  },
  demoBannerBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
});