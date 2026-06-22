// FutureViewScreen - Premium predictive analytics dashboard
// Projected weight, fatigue alerts, and advanced insights
// Spec: /home/team/shared/specs/premium-features.md

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
} from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { PredictiveTrendLine } from '../components/PredictiveTrendLine';
import { BurnoutGauge } from '../components/BurnoutGauge';
import { InsightTease } from '../components/SubscriptionUpsell';

// Mock historical and projected data
const mockWeightHistory = [
  { x: 0, y: 82.5, label: 'Mon' },
  { x: 1, y: 82.0, label: 'Tue' },
  { x: 2, y: 81.8, label: 'Wed' },
  { x: 3, y: 81.3, label: 'Thu' },
  { x: 4, y: 81.0, label: 'Fri' },
  { x: 5, y: 80.7, label: 'Sat' },
  { x: 6, y: 80.5, label: 'Sun' },
];

const mockWeightProjection = [
  { x: 7, y: 80.2, label: 'Wk 2' },
  { x: 14, y: 79.5, label: 'Wk 3' },
  { x: 21, y: 78.8, label: 'Wk 4' },
  { x: 28, y: 78.2, label: 'Wk 5' },
  { x: 35, y: 77.5, label: 'Wk 6' },
];

export const FutureViewScreen: React.FC = () => {
  const [showUpsell, setShowUpsell] = useState(false);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Future View</Text>
          <Text style={styles.headerSub}>Predictive Analytics</Text>
        </View>

        {/* Premium badge */}
        <View style={styles.premiumBanner}>
          <Text style={styles.premiumBannerText}>✨ Premium Feature</Text>
        </View>

        {/* Weight Projection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📈 Weight Projection</Text>
          <PredictiveTrendLine
            historicalData={mockWeightHistory}
            projectedData={mockWeightProjection}
            goalValue={75}
            yLabel="Weight (kg)"
            xLabel="Timeline"
          />
          <View style={styles.projectionControls}>
            <Text style={styles.controlLabel}>Caloric Adherence</Text>
            <View style={styles.sliderRow}>
              {['Low', 'Moderate', 'High'].map((label) => (
                <TouchableOpacity key={label} style={[styles.sliderBtn, label === 'High' && styles.sliderBtnActive]}>
                  <Text style={[styles.sliderBtnText, label === 'High' && styles.sliderBtnTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.controlLabel}>Activity Level</Text>
            <View style={styles.sliderRow}>
              {['Low', 'Moderate', 'High'].map((label) => (
                <TouchableOpacity key={label} style={[styles.sliderBtn, label === 'Moderate' && styles.sliderBtnActive]}>
                  <Text style={[styles.sliderBtnText, label === 'Moderate' && styles.sliderBtnTextActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Fatigue / Burnout Risk */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>⚡ Fatigue Risk</Text>
          <BurnoutGauge riskScore={72} />
        </View>

        {/* Insight Tease (for non-premium users to see what they're missing) */}
        {showUpsell && <InsightTease onUpgradePress={() => {}} />}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  header: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  headerTitle: {
    ...typography.h1,
    color: '#FFFFFF',
  },
  headerSub: {
    ...typography.body,
    color: '#64748B',
    marginTop: spacing.xs,
  },
  premiumBanner: {
    marginHorizontal: spacing.xxl,
    backgroundColor: '#10B98120',
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  premiumBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#10B981',
  },
  section: {
    paddingHorizontal: spacing.xxl,
    marginBottom: spacing.xxl,
  },
  sectionTitle: {
    ...typography.h3,
    color: '#FFFFFF',
    marginBottom: spacing.md,
  },
  projectionControls: {
    backgroundColor: '#1E293B',
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    marginTop: spacing.md,
  },
  controlLabel: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  sliderRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sliderBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: borderRadius.sm,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  sliderBtnActive: {
    backgroundColor: '#10B98120',
    borderColor: '#10B981',
  },
  sliderBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  sliderBtnTextActive: {
    color: '#10B981',
  },
});