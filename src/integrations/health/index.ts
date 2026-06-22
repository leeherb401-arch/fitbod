// Fitbod Health Integrations
// Unified health data abstraction for Apple HealthKit (iOS) and Google Fit (Android)

// Export the provider interface types
export type HealthPlatform = 'apple_health' | 'google_fit';

export interface HealthProviderConfig {
  platform: HealthPlatform;
  permissions: HealthPermission[];
  syncIntervalMs: number;
}

export type HealthPermission =
  | 'steps'
  | 'heart_rate'
  | 'sleep'
  | 'weight'
  | 'blood_pressure'
  | 'active_energy'
  | 'workouts';

/**
 * Health Data Provider Interface
 *
 * Architecture:
 * - iOS: Uses expo-health to access Apple HealthKit
 * - Android: Uses expo-health to access Health Connect API (Google Fit)
 *
 * Both platforms expose a unified data layer through this abstraction.
 * Data is synced with the Fitbod backend via the HealthDataService singleton.
 */
export interface HealthDataProvider {
  /** Request necessary permissions from the user */
  requestPermissions(permissions: HealthPermission[]): Promise<boolean>;

  /** Check which permissions are currently granted */
  checkPermissions(): Promise<HealthPermission[]>;

  /** Fetch health data for a specific metric within a time range */
  fetchData(
    metric: HealthPermission,
    startDate: Date,
    endDate: Date
  ): Promise<HealthDataPoint[]>;

  /** Subscribe to periodic updates for a metric */
  subscribeToUpdates(
    metric: HealthPermission,
    callback: (data: HealthDataPoint) => void
  ): () => void;

  /** Check if the device supports this health platform */
  isAvailable(): Promise<boolean>;
}

export interface HealthDataPoint {
  value: number;
  unit: string;
  timestamp: string;
  source?: string;
}

/**
 * Third-party API Integration Notes:
 *
 * 1. Fitbit OAuth - handled by the backend via REST API / OAuth 2.0
 * 2. Garmin Health API - handled by the backend via OAuth + webhooks
 * 3. Samsung Health - accessible via Health Connect on Android
 *
 * All third-party API integrations (Fitbit, Garmin) are proxied
 * through the backend to handle OAuth token management securely.
 * The mobile app only talks to Apple HealthKit and Google Fit directly.
 */

// Export singleton service
export { healthDataService } from './HealthDataService';
export type { SyncConfig, SyncResult } from './HealthDataService';
export { AppleHealthKitProvider } from './apple/AppleHealthKit';
export { GoogleFitProvider } from './google/GoogleFit';