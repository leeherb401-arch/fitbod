// AnalyticsService - Conversion Funnel Tracking
// Tracks: install → onboard → connect → first_score → premium_trial → subscribe
// Spec: /home/team/shared/GROWTH_PLAN.md Section 6

type FunnelEvent =
  | 'app_install'
  | 'onboarding_start'
  | 'onboarding_complete'
  | 'source_connect_start'
  | 'source_connected'
  | 'first_brs_viewed'
  | 'insight_viewed'
  | 'correlation_explored'
  | 'premium_tease_seen'
  | 'trial_started'
  | 'trial_expiring'
  | 'subscribe_clicked'
  | 'subscription_started'
  | 'referral_link_copied'
  | 'referral_shared'
  | 'referral_screen_opened'
  | 'referral_opened'
  | 'referral_converted'
  | 'streak_day_completed'
  | 'push_notification_opened'
  | 'waitlist_signup'
  | 'waitlist_screen_viewed'
  | 'waitlist_skipped';

interface AnalyticsEvent {
  name: FunnelEvent;
  properties?: Record<string, string | number | boolean>;
  timestamp?: string;
}

class AnalyticsServiceImpl {
  private enabled = true;
  private backendUrl = '';
  private userId = '';
  private eventQueue: AnalyticsEvent[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;

  /** Initialize the analytics service */
  initialize(config: { backendUrl?: string; userId?: string; enabled?: boolean }): void {
    this.enabled = config.enabled ?? true;
    this.backendUrl = config.backendUrl || '';
    this.userId = config.userId || '';

    if (this.enabled && this.backendUrl) {
      this.flushTimer = setInterval(() => this.flush(), 30000); // Flush every 30s
    }

    this.track('app_install');
    console.log('[Analytics] Initialized');
  }

  /** Track a funnel event */
  track(event: FunnelEvent, properties?: Record<string, string | number | boolean>): void {
    if (!this.enabled) return;

    const analyticsEvent: AnalyticsEvent = {
      name: event,
      properties: { ...properties, userId: this.userId },
      timestamp: new Date().toISOString(),
    };

    this.eventQueue.push(analyticsEvent);
    console.log(`[Analytics] Track: ${event}`, properties || '');

    // If queue is large enough, flush immediately
    if (this.eventQueue.length >= 10) {
      this.flush();
    }
  }

  /** Flush events to backend */
  async flush(): Promise<void> {
    if (this.eventQueue.length === 0 || !this.backendUrl) return;

    const batch = [...this.eventQueue];
    this.eventQueue = [];

    try {
      const response = await fetch(`${this.backendUrl}/api/analytics/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: batch, userId: this.userId }),
      });

      if (!response.ok) {
        console.warn('[Analytics] Failed to flush events');
        // Re-queue on failure
        this.eventQueue.unshift(...batch);
      }
    } catch (error) {
      console.warn('[Analytics] Flush error, re-queuing');
      this.eventQueue.unshift(...batch);
    }
  }

  /** Set the current user ID */
  setUserId(userId: string): void {
    this.userId = userId;
  }

  /** Clean up */
  destroy(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }
    this.flush();
  }
}

export const analyticsService = new AnalyticsServiceImpl();

// Pre-defined tracking helpers
export function trackOnboarding() {
  analyticsService.track('onboarding_start');
}

export function trackOnboardingComplete() {
  analyticsService.track('onboarding_complete');
}

export function trackSourceConnected(source: string) {
  analyticsService.track('source_connected', { source });
}

export function trackFirstScore(score: number) {
  analyticsService.track('first_brs_viewed', { score });
}

export function trackTrialStarted() {
  analyticsService.track('trial_started');
}

export function trackSubscribeClicked(tier: 'monthly' | 'annual') {
  analyticsService.track('subscribe_clicked', { tier });
}

export function trackReferralShared(channel: string) {
  analyticsService.track('referral_shared', { channel });
}

export function trackStreakDay(day: number) {
  analyticsService.track('streak_day_completed', { day });
}

// --- Waitlist Tracking ---

export function trackWaitlistViewed() {
  analyticsService.track('waitlist_screen_viewed');
}

export function trackWaitlistSignup(properties?: Record<string, string | number | boolean>) {
  analyticsService.track('waitlist_signup', properties);
}

export function trackWaitlistSkipped() {
  analyticsService.track('waitlist_skipped');
}

// --- Enhanced Referral Tracking ---

export function trackReferralScreenOpened() {
  analyticsService.track('referral_screen_opened');
}

export function trackReferralLinkCopied() {
  analyticsService.track('referral_link_copied');
}

export function trackReferralConverted(referralCode: string) {
  analyticsService.track('referral_converted', { referral_code: referralCode });
}