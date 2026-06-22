// PremiumTrialUpsell Component
// 7-day free trial flow + upsell nudge after first BRS calculation
// Spec: /home/team/shared/GROWTH_PLAN.md Section 6.B

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { trackTrialStarted, trackSubscribeClicked } from '../services/AnalyticsService';

interface PremiumTrialUpsellProps {
  variant?: 'first-score' | 'trial-offer' | 'trial-expiring';
  bodyResonanceScore?: number;
  onStartTrial?: () => void;
  onSubscribe?: (tier: 'monthly' | 'annual') => void;
}

export const PremiumTrialUpsell: React.FC<PremiumTrialUpsellProps> = ({
  variant = 'first-score',
  bodyResonanceScore = 84,
  onStartTrial,
  onSubscribe,
}) => {
  const [selectedTier, setSelectedTier] = useState<'monthly' | 'annual'>('annual');

  if (variant === 'first-score') {
    return (
      <View style={styles.firstScoreContainer}>
        <Text style={styles.emoji}>🎉</Text>
        <Text style={styles.firstScoreTitle}>Your Score is Ready!</Text>
        <Text style={styles.firstScoreValue}>{bodyResonanceScore}</Text>
        <Text style={styles.firstScoreLabel}>Body Resonance</Text>

        {/* Comparison Card */}
        <View style={styles.comparisonCard}>
          <View style={styles.comparisonRow}>
            <View style={styles.comparisonCol}>
              <Text style={styles.comparisonBadge}>FREE</Text>
              <Text style={styles.comparisonItem}>✓ Today's score</Text>
              <Text style={styles.comparisonItem}>✓ Basic dashboard</Text>
              <Text style={styles.comparisonItem}>✗ Score trend</Text>
              <Text style={styles.comparisonItem}>✗ Next week prediction</Text>
              <Text style={styles.comparisonItem}>✗ Personalized coaching</Text>
            </View>
            <View style={[styles.comparisonCol, styles.comparisonColPremium]}>
              <Text style={styles.comparisonBadgePremium}>PREMIUM</Text>
              <Text style={styles.comparisonItemPremium}>✓ Today's score</Text>
              <Text style={styles.comparisonItemPremium}>✓ Full dashboard</Text>
              <Text style={styles.comparisonItemPremium}>✓ Score trend + prediction</Text>
              <Text style={styles.comparisonItemPremium}>✓ What-If simulator</Text>
              <Text style={styles.comparisonItemPremium}>✓ AI Coach</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.trialBtn} onPress={() => { trackTrialStarted(); onStartTrial?.(); }}>
          <Text style={styles.trialBtnText}>✨ Try Premium Free for 7 Days</Text>
        </TouchableOpacity>
        <Text style={styles.noPayment}>No payment required. Cancel anytime.</Text>
      </View>
    );
  }

  if (variant === 'trial-expiring') {
    return (
      <View style={styles.trialExpiringContainer}>
        <Text style={styles.emoji}>⏰</Text>
        <Text style={styles.firstScoreTitle}>Your Trial Ends Tomorrow</Text>
        <Text style={styles.bodyText}>Keep your Premium access and continue unlocking predictive analytics, AI coaching, and unlimited history.</Text>
        <TouchableOpacity style={styles.trialBtn} onPress={() => { trackSubscribeClicked(selectedTier); onSubscribe?.(selectedTier); }}>
          <Text style={styles.trialBtnText}>Keep Premium — {selectedTier === 'annual' ? '$6.67' : '$9.99'}/mo</Text>
        </TouchableOpacity>
        <Text style={styles.noPayment}>Cancel anytime</Text>
      </View>
    );
  }

  // Full trial offer screen
  return (
    <View style={styles.fullContainer}>
      <Text style={styles.emoji}>✨</Text>
      <Text style={styles.firstScoreTitle}>Unlock Your Full Potential</Text>
      <Text style={styles.bodyText}>
        Get predictive analytics, AI coaching, and unlimited historical data.
      </Text>

      {/* Pricing */}
      <View style={styles.pricingRow}>
        <TouchableOpacity
          style={[styles.pricingCard, selectedTier === 'monthly' && styles.pricingCardActive]}
          onPress={() => setSelectedTier('monthly')}
        >
          <Text style={styles.pricingPrice}>$9.99</Text>
          <Text style={styles.pricingPeriod}>/month</Text>
          {selectedTier === 'monthly' && <Text style={styles.pricingSelected}>✓</Text>}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.pricingCard, styles.pricingCardAnnual, selectedTier === 'annual' && styles.pricingCardActive]}
          onPress={() => setSelectedTier('annual')}
        >
          <View style={styles.pricingBestValue}>
            <Text style={styles.pricingBestValueText}>BEST VALUE</Text>
          </View>
          <Text style={styles.pricingPrice}>$6.67</Text>
          <Text style={styles.pricingPeriod}>/month</Text>
          <Text style={styles.pricingAnnualTotal}>$79.99/year</Text>
          {selectedTier === 'annual' && <Text style={styles.pricingSelected}>✓</Text>}
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.trialBtn} onPress={() => { trackTrialStarted(); onStartTrial?.(); }}>
        <Text style={styles.trialBtnText}>Start 7-Day Free Trial</Text>
      </TouchableOpacity>
      <Text style={styles.noPayment}>No payment required. Cancel anytime.</Text>

      <Text style={styles.socialProof}>
        "Join 5,000+ members who improved their Body Resonance by an average of 12 points"
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  // First score variant
  firstScoreContainer: { backgroundColor: '#1E293B', borderRadius: borderRadius.lg, padding: spacing.xxl, alignItems: 'center' },
  emoji: { fontSize: 40, marginBottom: spacing.md },
  firstScoreTitle: { fontSize: 22, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  firstScoreValue: { fontSize: 64, fontWeight: '800', color: '#10B981', letterSpacing: -2, marginTop: spacing.md },
  firstScoreLabel: { fontSize: 12, color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },
  comparisonCard: { width: '100%', backgroundColor: '#0F172A', borderRadius: borderRadius.md, padding: spacing.md, marginVertical: spacing.lg },
  comparisonRow: { flexDirection: 'row', gap: spacing.sm },
  comparisonCol: { flex: 1, padding: spacing.sm },
  comparisonColPremium: { backgroundColor: '#10B98110', borderRadius: borderRadius.sm },
  comparisonBadge: { fontSize: 10, fontWeight: '700', color: '#64748B', marginBottom: spacing.sm, letterSpacing: 0.5 },
  comparisonBadgePremium: { fontSize: 10, fontWeight: '700', color: '#10B981', marginBottom: spacing.sm, letterSpacing: 0.5 },
  comparisonItem: { fontSize: 12, color: '#64748B', marginBottom: spacing.xs },
  comparisonItemPremium: { fontSize: 12, color: '#CBD5E1', marginBottom: spacing.xs },
  trialBtn: { backgroundColor: '#10B981', paddingVertical: spacing.lg, paddingHorizontal: spacing.xxxl, borderRadius: borderRadius.md, width: '100%', alignItems: 'center', marginTop: spacing.md },
  trialBtnText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  noPayment: { fontSize: 12, color: '#64748B', marginTop: spacing.sm, textAlign: 'center' },
  bodyText: { fontSize: 14, color: '#94A3B8', textAlign: 'center', lineHeight: 20, marginTop: spacing.sm, marginBottom: spacing.lg },
  // Expiring variant
  trialExpiringContainer: { backgroundColor: '#1E293B', borderRadius: borderRadius.lg, padding: spacing.xxl, alignItems: 'center' },
  // Full trial
  fullContainer: { backgroundColor: '#1E293B', borderRadius: borderRadius.lg, padding: spacing.xxl, alignItems: 'center' },
  pricingRow: { flexDirection: 'row', gap: spacing.md, width: '100%', marginBottom: spacing.lg },
  pricingCard: { flex: 1, backgroundColor: '#0F172A', borderRadius: borderRadius.md, padding: spacing.lg, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  pricingCardAnnual: { position: 'relative' },
  pricingCardActive: { borderColor: '#10B981', backgroundColor: '#10B98110' },
  pricingBestValue: { position: 'absolute', top: -10, backgroundColor: '#10B981', paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: borderRadius.sm },
  pricingBestValueText: { fontSize: 8, fontWeight: '700', color: '#FFFFFF', letterSpacing: 0.5 },
  pricingPrice: { fontSize: 24, fontWeight: '800', color: '#FFFFFF', marginTop: spacing.sm },
  pricingPeriod: { fontSize: 12, color: '#64748B' },
  pricingAnnualTotal: { fontSize: 11, color: '#64748B', marginTop: 2 },
  pricingSelected: { fontSize: 16, color: '#10B981', marginTop: spacing.xs },
  socialProof: { fontSize: 12, color: '#64748B', textAlign: 'center', fontStyle: 'italic', marginTop: spacing.xl, lineHeight: 18 },
});