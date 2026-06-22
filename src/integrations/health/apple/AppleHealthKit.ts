// Apple HealthKit Integration (iOS)
// Uses expo-health to read HealthKit data from iOS devices

import { Platform } from 'react-native';
import type { HealthDataProvider, HealthDataPoint, HealthPermission } from '../index';

// Map our permissions to HealthKit quantity types
const HK_PERMISSION_MAP: Record<HealthPermission, string> = {
  steps: 'HKQuantityTypeIdentifierStepCount',
  heart_rate: 'HKQuantityTypeIdentifierHeartRate',
  sleep: 'HKCategoryTypeIdentifierSleepAnalysis',
  weight: 'HKQuantityTypeIdentifierBodyMass',
  blood_pressure: 'HKQuantityTypeIdentifierBloodPressureSystolic',
  active_energy: 'HKQuantityTypeIdentifierActiveEnergyBurned',
  workouts: 'HKWorkoutTypeIdentifier',
};

// Map our permissions to expo-health permission types
function mapPermissionToExpo(permission: HealthPermission): string {
  const map: Record<HealthPermission, string> = {
    steps: 'StepCount',
    heart_rate: 'HeartRate',
    sleep: 'SleepAnalysis',
    weight: 'BodyMass',
    blood_pressure: 'BloodPressureSystolic',
    active_energy: 'ActiveEnergyBurned',
    workouts: 'Workout',
  };
  return map[permission] || permission;
}

export class AppleHealthKitProvider implements HealthDataProvider {
  private isAvailableCache: boolean | null = null;
  private grantedPermissions: Set<HealthPermission> = new Set();

  async isAvailable(): Promise<boolean> {
    if (this.isAvailableCache !== null) return this.isAvailableCache as boolean;

    if (Platform.OS !== 'ios') {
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
      const writeTypes: string[] = ['BloodPressureSystolic', 'BodyMass', 'MindfulSession'];
      const readTypes = permissions.map(mapPermissionToExpo);

      const granted = await Health.requestHealthDataPermissions({
        read: readTypes,
        write: writeTypes,
      });

      if (granted) {
        permissions.forEach((p) => this.grantedPermissions.add(p));
      }
      return granted;
    } catch (error) {
      console.error('[AppleHealthKit] Permission request failed:', error);
      return false;
    }
  }

  async checkPermissions(): Promise<HealthPermission[]> {
    // Return the currently stored granted permissions
    // In production, this would call Health.getRequestStatusForAuthorization
    return Array.from(this.grantedPermissions);
  }

  async fetchData(
    metric: HealthPermission,
    startDate: Date,
    endDate: Date
  ): Promise<HealthDataPoint[]> {
    try {
      const Health = require('expo-health');

      // Build query based on metric type
      const sampleType = HK_PERMISSION_MAP[metric];
      if (!sampleType) {
        console.warn(`[AppleHealthKit] Unknown metric type: ${metric}`);
        return [];
      }

      const results = await Health.queryHealthData({
        sampleType,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        limit: 1000,
        ascending: true,
      });

      // Transform expo-health results to our unified format
      return (results?.samples || []).map((sample: any) => ({
        value: sample.value || sample.quantity || 0,
        unit: sample.unit || getUnitForMetric(metric),
        timestamp: sample.startDate || sample.date,
        source: 'apple_health',
      }));
    } catch (error) {
      console.error(`[AppleHealthKit] Error fetching ${metric}:`, error);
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
      } catch (e) {
        // Silently handle polling errors
      }

      if (isActive) {
        setTimeout(poll, 5 * 60 * 1000); // Poll every 5 minutes
      }
    };

    poll();

    return () => {
      isActive = false;
    };
  }

  /** Get the active energy burned (calories) for a given day */
  async getActiveEnergy(date: Date): Promise<HealthDataPoint | null> {
    const data = await this.fetchData('active_energy', date, date);
    return data.length > 0 ? data[data.length - 1] : null;
  }

  /** Get today's step count in a single call */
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