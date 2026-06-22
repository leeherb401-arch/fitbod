// CoachScreen - Premium personalized coaching tab
// Weekly Brief, What-If Simulator, and Premium Upsell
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
import { CoachBriefCard } from '../components/CoachBriefCard';
import { WhatIfSimulator } from '../components/WhatIfSimulator';
import { ComparisonTable } from '../components/SubscriptionUpsell';

// Mock weekly brief data
const mockBriefSections = [
  {
    title: 'Wins',
    icon: '🏆',
    items: [
      'Sleep consistency improved by 12% this week',
      'Hit 10,000 steps for 6 out of 7 days',
      'Resting heart rate dropped by 3 bpm',
    ],
    color: '#10B981',
  },
  {
    title: 'Opportunities',
    icon: '🎯',
    items: [
      'Low activity on weekends is impacting your BP readings',
      'Caffeine after 4 PM correlates with 20min less deep sleep',
    ],
    color: '#F59E0B',
  },
];

const mockActionItems = [
  'Schedule a 20-min walk on Saturday morning',
  'Cut caffeine after 3 PM this week',
  'Try the 5-min breathing exercise before bed',
];

const mockWhatIfImpacts = [
  { metric: 'Next Day Mood', change: '+20%', icon: '😊', color: '#10B981' },
  { metric: 'Resting BP', change: '-5%', icon: '❤️', color: '#3B82F6' },
  { metric: 'Recovery Score', change: '+15%', icon: '🔄', color: '#8B5CF6' },
];

export const CoachScreen: React.FC = () => {
  const [showUpsell, setShowUpsell] = useState(false);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Coach</Text>
          <Text style={styles.headerSub}>Personalized AI Guidance</Text>
        </View>

        {/* Premium banner */}
        <View style={styles.premiumBanner}>
          <Text style={styles.premiumBannerText}>✨ Premium Feature</Text>
          <TouchableOpacity
            style={styles.manageBtn}
            onPress={() => setShowUpsell(!showUpsell)}
          >
            <Text style={styles.manageBtnText}>
              {showUpsell ? 'Hide Plans' : 'Compare Plans'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Weekly Brief */}
        <View style={styles.section}>
          <CoachBriefCard
            summary="Great week overall! Your sleep consistency is the highlight. Let's work on weekend activity to keep the momentum going."
            sections={mockBriefSections}
            actionItems={mockActionItems}
            sentiment="positive"
          />
        </View>

        {/* What-If Simulator */}
        <View style={styles.section}>
          <WhatIfSimulator
            metricName="Sleep Duration"
            metricUnit="h"
            currentValue={7}
            predictedImpact={mockWhatIfImpacts}
          />
        </View>

        {/* Comparison Table (Upsell) */}
        {showUpsell && (
          <View style={styles.section}>
            <ComparisonTable onUpgradePress={() => {}} />
          </View>
        )}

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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#10B98120',
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
  },
  premiumBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#10B981',
  },
  manageBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  manageBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  section: {
    paddingHorizontal: spacing.xxl,
    marginBottom: spacing.md,
  },
});