// Fitbod Navigation Setup
// Stack-based navigation: Onboarding → Main (with 4 premium tabs + referral)

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { OptimizedOnboarding } from '../screens/OptimizedOnboardingScreen';
import { WaitlistScreen } from '../screens/WaitlistScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { InsightsScreen } from '../screens/InsightsScreen';
import { FutureViewScreen } from '../screens/FutureViewScreen';
import { CoachScreen } from '../screens/CoachScreen';
import { ReferralScreen } from '../components/ReferralScreen';
import { StreakBadge } from '../components/StreakBadge';
import { PremiumTrialUpsell } from '../components/PremiumTrialUpsell';
import { colors, typography, spacing } from '../theme';
import { analyticsService } from '../services/AnalyticsService';

type TabKey = 'dashboard' | 'insights' | 'future' | 'coach';

const mockStreakDays = [
  { day: 1, completed: true, label: 'M' },
  { day: 2, completed: true, label: 'T' },
  { day: 3, completed: true, label: 'W' },
  { day: 4, completed: true, label: 'T' },
  { day: 5, completed: true, label: 'F' },
  { day: 6, completed: false, label: 'S' },
  { day: 7, completed: false, label: 'S' },
];

interface MainTabsProps {
  isDemoMode: boolean;
}

const MainTabs: React.FC<MainTabsProps> = ({ isDemoMode }) => {
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [showReferral, setShowReferral] = useState(false);
  const [showTrial, setShowTrial] = useState(false);

  const tabs: { key: TabKey; label: string; icon: string; premium?: boolean }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: '📊' },
    { key: 'insights', label: 'Insights', icon: '🤖' },
    { key: 'future', label: 'Future', icon: '🔮', premium: true },
    { key: 'coach', label: 'Coach', icon: '🏋️', premium: true },
  ];

  // Initialize analytics on mount
  React.useEffect(() => {
    analyticsService.initialize({ enabled: true });
  }, []);

  return (
    <View style={{ flex: 1 }}>
      {/* Streak Bar */}
      <View style={navStyles.streakBar}>
        <StreakBadge currentStreak={5} days={mockStreakDays} />
      </View>

      <View style={{ flex: 1 }}>
        {activeTab === 'dashboard' && <DashboardScreen isDemoMode={isDemoMode} />}
        {activeTab === 'insights' && <InsightsScreen />}
        {activeTab === 'future' && <FutureViewScreen />}
        {activeTab === 'coach' && <CoachScreen />}
      </View>

      {/* Growth Action Buttons */}
      <View style={navStyles.growthActions}>
        <TouchableOpacity style={navStyles.referralBtn} onPress={() => setShowReferral(true)}>
          <Text style={navStyles.referralBtnText}>📤 Invite Friends</Text>
        </TouchableOpacity>
        <TouchableOpacity style={navStyles.trialBtn} onPress={() => setShowTrial(true)}>
          <Text style={navStyles.trialBtnText}>✨ Try Premium</Text>
        </TouchableOpacity>
      </View>

      {/* Bottom Tab Bar */}
      <View style={navStyles.tabBar}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={navStyles.tab}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text style={navStyles.tabIcon}>{tab.icon}</Text>
            <Text style={[navStyles.tabLabel, activeTab === tab.key && navStyles.tabLabelActive]}>
              {tab.label}
            </Text>
            {tab.premium && (
              <View style={navStyles.premiumDot}>
                <Text style={navStyles.premiumDotText}>✦</Text>
              </View>
            )}
            {activeTab === tab.key && <View style={navStyles.indicator} />}
          </TouchableOpacity>
        ))}
      </View>

      {/* Referral Modal */}
      <Modal visible={showReferral} animationType="slide" onRequestClose={() => setShowReferral(false)}>
        <ReferralScreen onClose={() => setShowReferral(false)} />
      </Modal>

      {/* Trial Modal */}
      <Modal visible={showTrial} animationType="slide" onRequestClose={() => setShowTrial(false)}>
        <View style={{ flex: 1, backgroundColor: '#0F172A', justifyContent: 'center', padding: spacing.xxl }}>
          <TouchableOpacity
            style={{ alignSelf: 'flex-end', width: 36, height: 36, borderRadius: 18, backgroundColor: '#1E293B', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xl }}
            onPress={() => setShowTrial(false)}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
          <PremiumTrialUpsell variant="trial-offer" onStartTrial={() => setShowTrial(false)} />
        </View>
      </Modal>
    </View>
  );
};

const navStyles = StyleSheet.create({
  streakBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: 40,
    backgroundColor: '#0F172A',
  },
  growthActions: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    backgroundColor: '#0F172A',
  },
  referralBtn: {
    flex: 1,
    backgroundColor: '#8B5CF6',
    paddingVertical: spacing.sm,
    borderRadius: 8,
    alignItems: 'center',
  },
  referralBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  trialBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    paddingVertical: spacing.sm,
    borderRadius: 8,
    alignItems: 'center',
  },
  trialBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingBottom: 20,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, position: 'relative' },
  tabIcon: { fontSize: 20, marginBottom: 2 },
  tabLabel: { fontSize: 10, color: '#64748B' },
  tabLabelActive: { color: '#10B981' },
  indicator: { position: 'absolute', top: 0, width: 24, height: 2, backgroundColor: '#10B981', borderRadius: 1 },
  premiumDot: { position: 'absolute', top: 2, right: '30%', width: 14, height: 14, borderRadius: 7, backgroundColor: '#10B981', alignItems: 'center', justifyContent: 'center' },
  premiumDotText: { fontSize: 8, color: '#FFFFFF', fontWeight: '700' },
});

const Stack = createNativeStackNavigator();

export const AppNavigator: React.FC = () => {
  const [isOnboarded, setIsOnboarded] = useState(false);
  const [waitlistCompleted, setWaitlistCompleted] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Show waitlist first, then onboarding, then main app
  if (!waitlistCompleted) {
    return (
      <WaitlistScreen
        onComplete={() => setWaitlistCompleted(true)}
        onSkip={() => setWaitlistCompleted(true)}
      />
    );
  }

  if (!isOnboarded) {
    return (
      <OptimizedOnboarding
        onComplete={(demoMode) => {
          setIsDemoMode(demoMode || false);
          setIsOnboarded(true);
        }}
      />
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#0F172A' },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="Main">
            {() => <MainTabs isDemoMode={isDemoMode} />}
          </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  );
};