// ReferralScreen - Invite a Friend
// Native share sheet integration, referral link, progress indicator
// Spec: /home/team/shared/GROWTH_PLAN.md Section 5

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
  Share,
  Platform,
} from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import {
  trackReferralShared,
  trackReferralScreenOpened,
  trackReferralLinkCopied,
} from '../services/AnalyticsService';

interface ReferralScreenProps {
  onClose?: () => void;
  referralCode?: string;
  userName?: string;
  bodyResonanceScore?: number;
  referralCount?: number;
  maxReferrals?: number;
}

export const ReferralScreen: React.FC<ReferralScreenProps> = ({
  onClose,
  referralCode = 'FITBOD-USER-001',
  userName = 'Alex',
  bodyResonanceScore = 84,
  referralCount = 2,
  maxReferrals = 6,
}) => {
  const [isSharing, setIsSharing] = useState(false);

  const referralLink = `https://fitbod.app/referral/${referralCode}`;

  // Track screen open
  useEffect(() => {
    trackReferralScreenOpened();
  }, []);

  const shareMessage = `My Body Resonance Score is ${bodyResonanceScore}! What's yours? Track your health with Fitbod. ${referralLink}`;

  const handleShare = async (channel?: string) => {
    setIsSharing(true);
    try {
      if (channel === 'clipboard' || Platform.OS === 'web') {
        await navigator.clipboard.writeText(shareMessage);
        trackReferralLinkCopied();
        trackReferralShared(channel || 'clipboard');
      } else {
        await Share.share({
          message: shareMessage,
          url: referralLink,
          title: 'Join Fitbod - Your Health, Unified',
        });
        trackReferralShared(channel || 'native_share');
      }
    } catch {
      // User cancelled
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          {onClose && (
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.headerTitle}>Invite a Friend</Text>
          <Text style={styles.headerSub}>
            Share Fitbod and you both get 1 month of Premium free
          </Text>
        </View>

        {/* Score Preview Card */}
        <View style={styles.scoreCard}>
          <View style={styles.scoreCardHeader}>
            <Text style={styles.scoreCardLabel}>Your Body Resonance Score</Text>
          </View>
          <Text style={styles.scoreCardValue}>{bodyResonanceScore}</Text>
          <Text style={styles.scoreCardSub}>Optimal</Text>
          <View style={styles.scoreCardDivider} />
          <Text style={styles.scoreCardMessage}>
            "My Body Resonance Score is {bodyResonanceScore}. What's yours? Track your health with Fitbod."
          </Text>
          <TouchableOpacity
            style={[styles.shareBtn, isSharing && styles.shareBtnDisabled]}
            onPress={() => handleShare()}
            disabled={isSharing}
          >
            <Text style={styles.shareBtnText}>
              {isSharing ? 'Sharing...' : '📤 Share Your Score'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Share Channels */}
        <View style={styles.channelsSection}>
          <Text style={styles.channelsTitle}>Share via</Text>
          <View style={styles.channelRow}>
            {[
              { icon: '💬', name: 'Messages', channel: 'messages' },
              { icon: '📧', name: 'Email', channel: 'email' },
              { icon: '🐦', name: 'Twitter', channel: 'twitter' },
              { icon: '📋', name: 'Copy Link', channel: 'clipboard' },
            ].map((ch) => (
              <TouchableOpacity
                key={ch.channel}
                style={styles.channelBtn}
                onPress={() => handleShare(ch.channel)}
              >
                <Text style={styles.channelIcon}>{ch.icon}</Text>
                <Text style={styles.channelLabel}>{ch.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Progress Indicator */}
        <View style={styles.progressSection}>
          <Text style={styles.progressTitle}>Your Referrals</Text>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                { width: `${(referralCount / maxReferrals) * 100}%` },
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {referralCount} of {maxReferrals} referrals → {referralCount} month{referralCount !== 1 ? 's' : ''} Free Premium
          </Text>
        </View>

        {/* How it works */}
        <View style={styles.howItWorks}>
          <Text style={styles.howTitle}>How it Works</Text>
          {[
            { icon: '1️⃣', text: 'Share your unique referral link with a friend' },
            { icon: '2️⃣', text: 'They connect at least 2 data sources and use Fitbod for 3 days' },
            { icon: '3️⃣', text: 'You both get 1 month of Premium free' },
          ].map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <Text style={styles.stepIcon}>{step.icon}</Text>
              <Text style={styles.stepText}>{step.text}</Text>
            </View>
          ))}
        </View>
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
    alignItems: 'center',
  },
  closeBtn: {
    alignSelf: 'flex-end',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  closeBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  headerTitle: { fontSize: 28, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  headerSub: { fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: spacing.sm, lineHeight: 20 },
  scoreCard: {
    marginHorizontal: spacing.xxl,
    backgroundColor: '#1E293B',
    borderRadius: borderRadius.lg,
    padding: spacing.xxl,
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  scoreCardHeader: { marginBottom: spacing.sm },
  scoreCardLabel: { fontSize: 12, color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5 },
  scoreCardValue: { fontSize: 56, fontWeight: '800', color: '#10B981', letterSpacing: -2 },
  scoreCardSub: { fontSize: 14, fontWeight: '600', color: '#34D399', marginTop: 2 },
  scoreCardDivider: { height: 1, backgroundColor: '#334155', width: '100%', marginVertical: spacing.md },
  scoreCardMessage: { fontSize: 14, color: '#94A3B8', textAlign: 'center', lineHeight: 20, fontStyle: 'italic', marginBottom: spacing.lg },
  shareBtn: {
    backgroundColor: '#10B981',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xxl,
    borderRadius: borderRadius.md,
    width: '100%',
    alignItems: 'center',
  },
  shareBtnDisabled: { opacity: 0.6 },
  shareBtnText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  channelsSection: { paddingHorizontal: spacing.xxl, marginBottom: spacing.xl },
  channelsTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginBottom: spacing.md },
  channelRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  channelBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: 'center',
  },
  channelIcon: { fontSize: 24, marginBottom: spacing.xs },
  channelLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  progressSection: { paddingHorizontal: spacing.xxl, marginBottom: spacing.xl },
  progressTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginBottom: spacing.md },
  progressBar: { height: 8, backgroundColor: '#1E293B', borderRadius: 4, overflow: 'hidden', marginBottom: spacing.sm },
  progressFill: { height: '100%', backgroundColor: '#10B981', borderRadius: 4 },
  progressText: { fontSize: 13, color: '#94A3B8', textAlign: 'center' },
  howItWorks: { marginHorizontal: spacing.xxl, backgroundColor: '#1E293B', borderRadius: borderRadius.md, padding: spacing.lg, marginBottom: spacing.xxl },
  howTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginBottom: spacing.md },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.md },
  stepIcon: { fontSize: 18, marginRight: spacing.md, width: 28 },
  stepText: { fontSize: 13, color: '#CBD5E1', flex: 1, lineHeight: 18 },
});