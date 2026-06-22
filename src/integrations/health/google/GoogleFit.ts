// Google Fit Integration (Android)
// Uses expo-health (Health Connect API) to read health data from Android devices

import { Platform } from 'react-native';
import type { HealthDataProvider, HealthDataPoint, HealthPermission } from '../index';

const GF_PERMISSION_MAP: Record<HealthPermission, string> = {
  steps: 'Steps',
  heart_rate: 'HeartRate',
  sleep: 'SleepSession',
  weight: 'Weight',
  blood_pressure: 'BloodPressure',
  active_energy: 'CaloriesBurned',
  workouts: 'ExerciseSession',
};

export class GoogleFitProvider implements HealthDataProvider {
  private isAvailableCache: boolean | null = null;
  private grantedPermissions: Set<HealthPermission> = new Set();

  async isAvailable(): Promise<boolean> {
    if (this.isAvailableCache !== null) return this.isAvailableCache as boolean;

    if (Platform.OS !== 'android') {
      this.isAvailableCache = false;
      return false;
    }

    try {
      const Health = require('expo-health');
      this.isAvailableCache = await Health.isHealthDataAvailable();
      return this.isAvailableCache as boolean;
    } catch {
      this.isAvailableCache = false;
      return false;
    }
  }

  async requestPermissions(permissions: HealthPermission[]): Promise<boolean> {
    try {
      const Health = require('expo-health');
      const readTypes = permissions.map((p) => {
        const map: Record<HealthPermission, string> = {
          steps: 'Steps',
          heart_rate: 'HeartRate',
          sleep: 'SleepSession',
          weight: 'Weight',
          blood_pressure: 'BloodPressure',
          active_energy: 'CaloriesBurned',
          workouts: 'ExerciseSession',
        };
        return map[p] || p;
      });

      const granted = await Health.requestHealthDataPermissions({
        read: readTypes,
        write: [],
      });

      if (granted) {
        permissions.forEach((p) => this.grantedPermissions.add(p));
      }
      return granted;
    } catch (error) {
      console.error('[GoogleFit] Permission request failed:', error);
      return false;
    }
  }

  async checkPermissions(): Promise<HealthPermission[]> {
    return Array.from(this.grantedPermissions);
  }

  async fetchData(
    metric: HealthPermission,
    startDate: Date,
    endDate: Date
  ): Promise<HealthDataPoint[]> {
    try {
      const Health = require('expo-health');
      const recordType = GF_PERMISSION_MAP[metric];

      if (!recordType) {
        console.warn(`[GoogleFit] Unknown metric type: ${metric}`);
        return [];
      }

      // Use the aggregate API for daily summaries where possible
      const results = await Health.queryHealthData({
        sampleType: recordType,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        limit: 1000,
        ascending: true,
      });

      return (results?.samples || []).map((sample: any) => ({
        value: sample.value || sample.quantity || 0,
        unit: sample.unit || getUnitForMetric(metric),
        timestamp: sample.startDate || sample.date,
        source: 'google_fit',
      }));
    } catch (error) {
      console.error(`[GoogleFit] Error fetching ${metric}:`, error);
      return [];
    }
  }

  subscribeToUpdates(
    metric: HealthPermission,
    callback: (data: HealthDataPoint) => void
  ): () => void {
    let isActive = true;

    const poll = async () => {
      if (!isActive) return;
      try {
        const now = new Date();
        const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
        const data = await this.fetchData(metric, fiveMinAgo, now);

        if (data.length > 0) {
          data.forEach(callback);
        }
      } catch {
        // Silently handle
      }

      if (isActive) {
        setTimeout(poll, 5 * 60 * 1000);
      }
    };

    poll();
    return () => { isActive = false; };
  }

  /** Get today's step count via Health Connect */
  async getTodaySteps(): Promise<number> {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const data = await this.fetchData('steps', startOfDay, now);
    return data.reduce((sum, point) => sum + point.value, 0);
  }
}

function getUnitForMetric(metric: HealthPermission): string {
  const unitMap: Record<HealthPermission, string> = {
    steps: 'count',
    heart_rate: 'bpm',
    sleep: 'hours',
    weight: 'kg',
    blood_pressure: 'mmHg',
    active_energy: 'kcal',
    workouts: 'minutes',
  };
  return unitMap[metric] || 'count';
}