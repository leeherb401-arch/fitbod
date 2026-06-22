// InsightsScreen - Daily Brief Feed + Correlation Explorer
// Spec: /home/team/shared/specs/AI-Insight-Correlation.md

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  StatusBar,
  Modal,
} from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { AIInsightCard } from '../components/AIInsightCard';
import { CorrelationExplorer } from '../components/CorrelationExplorer';
import { ExpandedInsightView } from '../components/ExpandedInsightView';
import type { AIInsight } from '../types';

// Mock data for today and past 7 days
const todayInsights: AIInsight[] = [
  {
    id: 't1',
    title: 'Sleep Pattern Shift',
    description: "Your REM sleep is up 15% this week. You're spending more time in deep recovery.",
    type: 'trend',
    category: 'sleep',
    timestamp: new Date().toISOString(),
    isRead: false,
  },
  {
    id: 't2',
    title: 'Blood Pressure Alert',
    description: 'Your resting BP is 5% lower than last week, correlating with improved sleep quality.',
    type: 'info',
    category: 'blood_pressure',
    timestamp: new Date().toISOString(),
    isRead: false,
  },
  {
    id: 't3',
    title: 'Activity Milestone',
    description: "You've hit 10,000 steps for 5 days straight! Your cardiovascular endurance is trending up.",
    type: 'alert',
    category: 'activity',
    timestamp: new Date().toISOString(),
    isRead: false,
  },
];

const pastInsights: AIInsight[] = [
  {
    id: 'p1',
    title: 'Mood-Exercise Correlation Found',
    description: 'We noticed a strong link between your morning workouts and elevated mood scores that day.',
    type: 'trend',
    category: 'mood',
    timestamp: new Date(Date.now() - 2 * 86400000).toISOString(),
    isRead: true,
  },
  {
    id: 'p2',
    title: 'HRV & Stress Levels',
    description: 'On days when you log "High Stress", your HRV drops by an average of 12ms.',
    type: 'info',
    category: 'heart_rate',
    timestamp: new Date(Date.now() - 4 * 86400000).toISOString(),
    isRead: true,
  },
  {
    id: 'p3',
    title: 'Weight Trend Stabilizing',
    description: 'Your weight has stabilized within a 1kg range over the past two weeks.',
    type: 'info',
    category: 'weight',
    timestamp: new Date(Date.now() - 6 * 86400000).toISOString(),
    isRead: true,
  },
];

export const InsightsScreen: React.FC = () => {
  const [selectedInsight, setSelectedInsight] = useState<AIInsight | null>(null);
  const [showCorrelationExplorer, setShowCorrelationExplorer] = useState(false);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.background} />
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Insights</Text>
          <TouchableOpacity
            style={styles.exploreBtn}
            onPress={() => setShowCorrelationExplorer(true)}
          >
            <Text style={styles.exploreBtnText}>Explore Correlations →</Text>
          </TouchableOpacity>
        </View>

        {/* Today's Insights */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Today's Insights</Text>
          {todayInsights.map((insight) => (
            <TouchableOpacity
              key={insight.id}
              onPress={() => setSelectedInsight(insight)}
              activeOpacity={0.7}
            >
              <AIInsightCard insight={insight} onPress={setSelectedInsight} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Past 7 Days */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Past 7 Days</Text>
          {pastInsights.map((insight) => (
            <TouchableOpacity
              key={insight.id}
              onPress={() => setSelectedInsight(insight)}
              activeOpacity={0.7}
            >
              <AIInsightCard insight={insight} onPress={setSelectedInsight} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Expanded Insight Modal */}
      <Modal
        visible={selectedInsight !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedInsight(null)}
      >
        {selectedInsight && (
          <ExpandedInsightView
            insight={selectedInsight}
            onClose={() => setSelectedInsight(null)}
          />
        )}
      </Modal>

      {/* Correlation Explorer Modal */}
      <Modal
        visible={showCorrelationExplorer}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowCorrelationExplorer(false)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowCorrelationExplorer(false)}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <CorrelationExplorer initialX="sleep" initialY="mood" />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  headerTitle: {
    ...typography.h1,
    color: colors.text,
  },
  exploreBtn: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  exploreBtnText: {
    ...typography.bodyBold,
    color: colors.emerald,
    fontSize: 13,
  },
  section: {
    paddingHorizontal: spacing.xxl,
    marginBottom: spacing.xxl,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.md,
  },
  modalSafe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
  },
  closeText: {
    ...typography.bodyBold,
    color: colors.emerald,
  },
});