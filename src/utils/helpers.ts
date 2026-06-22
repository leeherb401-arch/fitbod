// Utility helpers

/**
 * Format a date to a readable string
 */
export function formatDate(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Format time from minutes to "Xh Ym"
 */
export function formatSleepDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
}

/**
 * Get gradient colors based on resonance score
 */
export function getResonanceGradient(score: number): { start: string; end: string } {
  if (score <= 40) {
    return { start: '#F43F5E', end: '#FB7185' }; // Rose - Restricted
  }
  if (score <= 70) {
    return { start: '#F59E0B', end: '#FBBF24' }; // Amber - Balanced
  }
  return { start: '#10B981', end: '#34D399' }; // Emerald - Optimal
}

/**
 * Get resonance status label
 */
export function getResonanceStatus(score: number): string {
  if (score <= 40) return 'Restricted';
  if (score <= 70) return 'Balanced';
  return 'Optimal';
}

/**
 * Calculate stroke dash offset for circular progress
 * circumference = 2 * PI * r = 2 * 3.14159 * 100 = 628.318
 */
export function calculateStrokeOffset(score: number, circumference: number = 628): number {
  return circumference - (circumference * score) / 100;
}

/**
 * Clamp a number between min and max
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}