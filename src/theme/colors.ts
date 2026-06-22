// Fitbod Design System - Colors
// Based on design specs from /home/team/shared/design-specs.md

// Primary palette
export const colors = {
  background: '#0F172A', // Deep Navy
  surface: '#1E293B',    // Slate
  surfaceLight: '#334155',
  text: '#FFFFFF',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',

  // Accent - Resonance
  emerald: '#10B981',
  emeraldLight: '#34D399',
  amber: '#F59E0B',
  amberLight: '#FBBF24',
  red: '#EF4444',
  redLight: '#FB7185',

  // Metric colors
  sleep: '#8B5CF6',     // Violet
  activity: '#F43F5E',  // Rose
  bp: '#3B82F6',        // Blue
  mood: '#FDE047',      // Yellow
  weight: '#06B6D4',    // Cyan

  // Utility
  border: '#1E293B',
  divider: '#334155',
  overlay: 'rgba(0,0,0,0.5)',
  error: '#EF4444',
  success: '#10B981',
} as const;

export type MetricColorKey = keyof typeof metricColors;

export const metricColors = {
  sleep: colors.sleep,
  activity: colors.activity,
  bp: colors.bp,
  mood: colors.mood,
  weight: colors.weight,
} as const;