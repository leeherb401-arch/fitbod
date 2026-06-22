// HealthDataService - Unified health data abstraction layer
// Ties together Apple HealthKit (iOS) and Google Fit (Android) providers
// Provides data sync with the Fitbod backend

import { Platform } from 'react-native';
import { AppleHealthKitProvider } from './apple/AppleHealthKit';
import { GoogleFitProvider } from './google/GoogleFit';
import type { HealthDataProvider, HealthDataPoint, HealthPermission } from './index';

// Types for sync service
export interface SyncConfig {
  syncIntervalMs: number;
  enableAutoSync: boolean;
  backendUrl: string;
}

export interface SyncResult {
  success: boolean;
  metricsSynced: number;
  error?: string;
}

class HealthDataServiceImpl {
  private provider: HealthDataProvider | null = null;
  private config: SyncConfig = {
    syncIntervalMs: 15 * 60 * 1000, // 15 minutes
    enableAutoSync: true,
    backendUrl: '', // Set during initialization
  };
  private syncTimer: ReturnType<typeof setInterval> | null = null;
  private isSyncInProgress = false;

  /** Initialize the appropriate health provider based on platform */
  async initialize(config?: Partial<SyncConfig>): Promise<boolean> {
    if (config) {
      this.config = { ...this.config, ...config };
    }

    // Automatically select provider based on platform
    if (Platform.OS === 'ios') {
      this.provider = new AppleHealthKitProvider();
    } else if (Platform.OS === 'android') {
      this.provider = new GoogleFitProvider();
    } else {
      console.warn('[HealthDataService] Unsupported platform for health data');
      return false;
    }

    // Check availability
    const available = await this.provider.isAvailable();
    if (!available) {
      console.warn(`[HealthDataService] Health data not available on ${Platform.OS}`);
      this.provider = null;
      return false;
    }

    console.log(`[HealthDataService] Initialized on ${Platform.OS}`);

    // Start auto-sync if enabled
    if (this.config.enableAutoSync) {
      this.startAutoSync();
    }

    return true;
  }

  /** Request health permissions from the user */
  async requestPermissions(permissions: HealthPermission[]): Promise<boolean> {
    if (!this.provider) {
      console.error('[HealthDataService] No provider initialized');
      return false;
    }
    return this.provider.requestPermissions(permissions);
  }

  /** Check which permissions are currently granted */
  async checkPermissions(): Promise<HealthPermission[]> {
    if (!this.provider) return [];
    return this.provider.checkPermissions();
  }

  /** Fetch health data for a specific metric within a time range */
  async fetchData(
    metric: HealthPermission,
    startDate: Date,
    endDate: Date
  ): Promise<HealthDataPoint[]> {
    if (!this.provider) return [];
    return this.provider.fetchData(metric, startDate, endDate);
  }

  /** Subscribe to real-time updates for a metric */
  subscribeToUpdates(
    metric: HealthPermission,
    callback: (data: HealthDataPoint) => void
  ): () => void {
    if (!this.provider) return () => {};
    return this.provider.subscribeToUpdates(metric, callback);
  }

  /** Check if the device supports this health platform */
  async isAvailable(): Promise<boolean> {
    if (!this.provider) return false;
    return this.provider.isAvailable();
  }

  /** Get today's step count from the platform-specific provider */
  async getTodaySteps(): Promise<number> {
    if (!this.provider) return 0;

    // Call the platform-specific method
    if (this.provider instanceof AppleHealthKitProvider) {
      return (this.provider as AppleHealthKitProvider).getTodaySteps();
    }
    if (this.provider instanceof GoogleFitProvider) {
      return (this.provider as GoogleFitProvider).getTodaySteps();
    }

    // Fallback: generic fetch
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const data = await this.fetchData('steps', startOfDay, now);
    return data.reduce((sum, point) => sum + point.value, 0);
  }

  /**
   * Sync data with the Fitbod backend
   * Sends health data that was collected since last sync
   */
  async syncWithBackend(since?: Date): Promise<SyncResult> {
    if (this.isSyncInProgress) {
      return { success: false, metricsSynced: 0, error: 'Sync already in progress' };
    }

    if (!this.provider) {
      return { success: false, metricsSynced: 0, error: 'Health provider not initialized' };
    }

    this.isSyncInProgress = true;

    try {
      const endDate = new Date();
      const startDate = since || new Date(endDate.getTime() - 24 * 60 * 60 * 1000); // default: last 24h

      // Collect data from all supported metric types
      const metrics: HealthPermission[] = [
        'steps', 'heart_rate', 'sleep', 'weight', 'blood_pressure', 'active_energy',
      ];

      let totalSynced = 0;

      for (const metric of metrics) {
        const dataPoints = await this.fetchData(metric, startDate, endDate);

        if (dataPoints.length === 0) continue;

        // Transform to backend schema format
        const payload = dataPoints.map((point) => ({
          type: metric,
          value: point.value,
          unit: point.unit,
          timestamp: point.timestamp,
          source: Platform.OS === 'ios' ? 'apple_health' : 'google_fit',
          metadata: {},
        }));

        // Send to backend if URL is configured
        if (this.config.backendUrl) {
          try {
            const response = await fetch(
              `${this.config.backendUrl}/api/health-metrics/batch`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ metrics: payload }),
              }
            );

            if (response.ok) {
              totalSynced += payload.length;
            }
          } catch (error) {
            console.warn(`[HealthDataService] Failed to sync ${metric}, will retry later`);
          }
        } else {
          // No backend configured; log locally
          totalSynced += payload.length;
        }
      }

      return {
        success: true,
        metricsSynced: totalSynced,
      };
    } catch (error) {
      return {
        success: false,
        metricsSynced: 0,
        error: error instanceof Error ? error.message : 'Unknown sync error',
      };
    } finally {
      this.isSyncInProgress = false;
    }
  }

  /** Start auto-sync timer */
  startAutoSync(): void {
    if (this.syncTimer) return;

    this.syncTimer = setInterval(() => {
      this.syncWithBackend().catch((err) =>
        console.error('[HealthDataService] Auto-sync failed:', err)
      );
    }, this.config.syncIntervalMs);

    console.log(`[HealthDataService] Auto-sync started (interval: ${this.config.syncIntervalMs}ms)`);
  }

  /** Stop auto-sync timer */
  stopAutoSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
      console.log('[HealthDataService] Auto-sync stopped');
    }
  }

  /** Clean up resources */
  destroy(): void {
    this.stopAutoSync();
    this.provider = null;
  }
}

// Singleton instance
export const healthDataService = new HealthDataServiceImpl();