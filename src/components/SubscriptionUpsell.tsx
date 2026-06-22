// SubscriptionUpsell Component
// Insight Tease (blurred premium insight) + Comparison Table
// Spec: /home/team/shared/specs/premium-features.md

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';

interface SubscriptionUpsellProps {
  onUpgradePress?: () => void;
  type?: 'insight-tease' | 'comparison-table';
}

const features = [
  { feature: 'Body Resonance Score', free: '✓ Daily', premium: '✓ Real-time' },
  { feature: 'AI Insights', free: 'Basic Feed', premium: 'Full Brief + Alerts' },
  { feature: 'Correlation Explorer', free: '1 Pair', premium: 'All Metrics' },
  { feature: 'Predictive Analytics', free: '—', premium: '✓ Future View' },
  { feature: 'AI Coaching', free: '—', premium: '✓ Weekly Briefs' },
  { feature: 'What-If Simulator', free: '—', premium: '✓ Full Access' },
  { feature: 'Historical Heatmaps', free: '7 Days', premium: '1 Year' },
  { feature: 'Multi-Source Overlay', free: '—', premium: '✓ Unlimited' },
];

export const InsightTease: React.FC<{ onUpgradePress?: () => void }> = ({ onUpgradePress }) => {
  return (
    <View style={teaseStyles.container}>
      {/* Blurred content overlay */}
      <View style={teaseStyles.blurOverlay}>
        <View style={teaseStyles.premiumBadge}>
          <Text style={teaseStyles.badgeText}>PREMIUM</Text>
        </View>
        <Text style={teaseStyles.teaseTitle}>Your fatigue alert for Friday...</Text>
        <View style={teaseStyles.blurredContent}>
          <View style={teaseStyles.blurLine} />
          <View style={teaseStyles.blurLine} />
          <View style={teaseStyles.blurLineShort} />
        </View>
      </View>

      {/* Upgrade CTA */}
      <TouchableOpacity style={teaseStyles.upgradeBtn} onPress={onUpgradePress}>
        <Text style={teaseStyles.upgradeBtnText}>✨ Unlock with Premium</Text>
      </TouchableOpacity>
    </View>
  );
};

const teaseStyles = StyleSheet.create({
  container: {
    backgroundColor: '#1E293B',
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  blurOverlay: {
    padding: spacing.xl,
    position: 'relative',
  },
  premiumBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#10B981',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.md,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  teaseTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: spacing.md,
  },
  blurredContent: {
    gap: spacing.sm,
  },
  blurLine: {
    height: 12,
    backgroundColor: '#334155',
    borderRadius: 6,
    width: '100%',
    opacity: 0.5,
  },
  blurLineShort: {
    height: 12,
    backgroundColor: '#334155',
    borderRadius: 6,
    width: '60%',
    opacity: 0.5,
  },
  upgradeBtn: {
    backgroundColor: '#10B981',
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  upgradeBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

export const ComparisonTable: React.FC<SubscriptionUpsellProps> = ({ onUpgradePress }) => {
  return (
    <View style={tableStyles.container}>
      <Text style={tableStyles.title}>Compare Plans</Text>

      {/* Table Header */}
      <View style={tableStyles.headerRow}>
        <Text style={tableStyles.headerFeature}>Feature</Text>
        <Text style={tableStyles.headerFree}>Free</Text>
        <Text style={tableStyles.headerPremium}>Premium</Text>
      </View>

      {/* Table Rows */}
      {features.map((row, i) => (
        <View key={i} style={[tableStyles.row, i % 2 === 0 && tableStyles.rowAlt]}>
          <Text style={tableStyles.featureName}>{row.feature}</Text>
          <Text style={[tableStyles.cell, row.free === '—' && tableStyles.cellMuted]}>
            {row.free}
          </Text>
          <Text style={[tableStyles.cell, tableStyles.cellPremium]}>
            {row.premium}
          </Text>
        </View>
      ))}

      {/* CTA */}
      <TouchableOpacity style={tableStyles.upgradeBtn} onPress={onUpgradePress}>
        <Text style={tableStyles.upgradeBtnText}>✨ Upgrade to Premium</Text>
      </TouchableOpacity>
      <Text style={tableStyles.priceText}>$9.99/month — Cancel anytime</Text>
    </View>
  );
};

const tableStyles = StyleSheet.create({
  container: {
    backgroundColor: '#1E293B',
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    paddingBottom: spacing.sm,
    marginBottom: spacing.sm,
  },
  headerFeature: {
    flex: 2,
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headerFree: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  headerPremium: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: '#10B981',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  rowAlt: {
    backgroundColor: '#0F172A50',
  },
  featureName: {
    flex: 2,
    fontSize: 13,
    color: '#CBD5E1',
  },
  cell: {
    flex: 1,
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
  },
  cellMuted: {
    color: '#475569',
  },
  cellPremium: {
    color: '#10B981',
    fontWeight: '600',
  },
  upgradeBtn: {
    backgroundColor: '#10B981',
    paddingVertical: spacing.lg,
    alignItems: 'center',
    borderRadius: borderRadius.md,
    marginTop: spacing.xl,
  },
  upgradeBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  priceText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});