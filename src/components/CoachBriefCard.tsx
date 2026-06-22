// CoachBriefCard Component
// Weekly AI-generated coaching brief with wins, opportunities, and action plan
// Spec: /home/team/shared/specs/premium-features.md

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';

interface CoachBriefCardProps {
  summary: string;
  sections: Array<{
    title: string;
    icon: string;
    items: string[];
    color: string;
  }>;
  actionItems: string[];
  sentiment: 'positive' | 'neutral' | 'warning';
}

const sentimentConfig = {
  positive: { icon: '🌟', color: '#10B981', bg: '#10B98115' },
  neutral: { icon: '📊', color: '#3B82F6', bg: '#3B82F615' },
  warning: { icon: '⚠️', color: '#F59E0B', bg: '#F59E0B15' },
};

export const CoachBriefCard: React.FC<CoachBriefCardProps> = ({
  summary,
  sections,
  actionItems,
  sentiment,
}) => {
  const config = sentimentConfig[sentiment];

  return (
    <View style={styles.container}>
      {/* Header with avatar */}
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Text style={styles.avatarIcon}>🤖</Text>
          </View>
        </View>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Fitbod Coach</Text>
          <Text style={styles.headerSub}>Your Weekly Brief</Text>
        </View>
        <View style={[styles.sentimentBadge, { backgroundColor: config.bg }]}>
          <Text style={styles.sentimentIcon}>{config.icon}</Text>
        </View>
      </View>

      {/* Summary */}
      <Text style={styles.summaryText}>{summary}</Text>

      {/* Sections (Wins, Opportunities, Plan) */}
      {sections.map((section, idx) => (
        <View key={idx} style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>{section.icon}</Text>
            <Text style={[styles.sectionTitle, { color: section.color }]}>{section.title}</Text>
          </View>
          {section.items.map((item, i) => (
            <View key={i} style={styles.itemRow}>
              <Text style={[styles.bullet, { color: section.color }]}>•</Text>
              <Text style={styles.itemText}>{item}</Text>
            </View>
          ))}
        </View>
      ))}

      {/* Action Items */}
      {actionItems.length > 0 && (
        <View style={styles.actionSection}>
          <Text style={styles.actionTitle}>📋 Action Plan</Text>
          {actionItems.map((item, i) => (
            <View key={i} style={styles.actionRow}>
              <View style={[styles.actionNumber, { backgroundColor: config.color + '20' }]}>
                <Text style={[styles.actionNumberText, { color: config.color }]}>{i + 1}</Text>
              </View>
              <Text style={styles.actionText}>{item}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E293B',
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  avatarContainer: {
    marginRight: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#10B98120',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarIcon: {
    fontSize: 22,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  sentimentBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentimentIcon: {
    fontSize: 16,
  },
  summaryText: {
    fontSize: 14,
    color: '#94A3B8',
    lineHeight: 20,
    marginBottom: spacing.lg,
    fontStyle: 'italic',
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionIcon: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  itemRow: {
    flexDirection: 'row',
    paddingLeft: spacing.xxl,
    marginBottom: spacing.xs,
  },
  bullet: {
    fontSize: 14,
    marginRight: spacing.sm,
    lineHeight: 20,
  },
  itemText: {
    fontSize: 13,
    color: '#CBD5E1',
    lineHeight: 20,
    flex: 1,
  },
  actionSection: {
    backgroundColor: '#0F172A',
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    marginTop: spacing.sm,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: spacing.md,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  actionNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  actionNumberText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionText: {
    fontSize: 13,
    color: '#CBD5E1',
    flex: 1,
    lineHeight: 18,
  },
});