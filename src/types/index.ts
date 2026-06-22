// Fitbod Core Types

// --- Health Metric Types ---

export interface HealthMetric {
  id: string;
  type: MetricType;
  value: number;
  unit: string;
  timestamp: string; // ISO 8601
  source: HealthSource;
}

export type MetricType = 'sleep' | 'activity' | 'blood_pressure' | 'mood' | 'weight' | 'nutrition' | 'heart_rate';

export type HealthSource = 'apple_health' | 'google_fit' | 'fitbit' | 'garmin' | 'manual';

// --- Resonance Score ---

export interface ResonanceScore {
  total: number; // 0-100
  dimensions: {
    sleep: number;     // weight 25%
    activity: number;  // weight 25%
    nutrition: number; // weight 20%
    bp: number;        // weight 15%
    mood: number;      // weight 15%
  };
  status: ResonanceStatus;
  timestamp: string;
}

export type ResonanceStatus = 'optimal' | 'balanced' | 'restricted';

// --- AI Insights ---

export interface AIInsight {
  id: string;
  title: string;
  description: string;
  type: 'alert' | 'info' | 'achievement' | 'trend';
  category: MetricType | 'general';
  timestamp: string;
  isRead: boolean;
}

// --- Correlation ---

export interface CorrelationPair {
  id: string;
  metricX: MetricType;
  metricY: MetricType;
  label: string;
  dataPoints: Array<{ x: number; y: number; label: string }>;
  trend: 'positive' | 'negative' | 'neutral';
  insight?: string;
}

// --- Predictive Alert ---

export interface PredictiveAlert {
  id: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  predictedMetric: MetricType;
  predictedChange: 'increase' | 'decrease';
  confidence: number; // 0-1
  timestamp: string;
}

// --- Source Connection ---

export interface SourceConnection {
  id: HealthSource;
  name: string;
  isConnected: boolean;
  lastSynced?: string;
  icon: string;
}

// --- Navigation Types ---

export type RootStackParamList = {
  Onboarding: undefined;
  Main: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  Insights: undefined;
  Profile: undefined;
};

// --- Voice Logging ---

export interface VoiceLogEntry {
  id: string;
  transcription: string;
  parsedMetric?: {
    type: MetricType;
    value: number;
    unit: string;
  };
  timestamp: string;
  status: 'processing' | 'confirmed' | 'cancelled';
}

// --- Metric Card Display ---

export interface MetricCardData {
  icon: string;
  label: string;
  value: string;
  unit: string;
  trend: 'up' | 'down' | 'flat';
  color: string;
}