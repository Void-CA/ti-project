import type { AlertStatus, Severity, Variable } from '@ciberlab/contracts';

export interface ScheduleWindow {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  capacity: number;
}

export interface ThresholdLike {
  variable: Variable;
  min: number | null;
  max: number | null;
  severity: Severity;
}

export function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function isWithinSchedule(date: Date, windows: ScheduleWindow[]): boolean {
  const day = date.getDay();
  const minute = minutesOfDay(date);
  return windows.some(
    (window) =>
      window.dayOfWeek === day && minute >= window.startMinute && minute < window.endMinute,
  );
}

export function capacityFor(date: Date, windows: ScheduleWindow[], fallback = 20): number {
  const day = date.getDay();
  const minute = minutesOfDay(date);
  const current = windows.find(
    (window) =>
      window.dayOfWeek === day && minute >= window.startMinute && minute < window.endMinute,
  );
  return current?.capacity ?? fallback;
}

export function isOutOfRange(value: number, threshold: ThresholdLike): boolean {
  if (threshold.min !== null && value < threshold.min) return true;
  if (threshold.max !== null && value > threshold.max) return true;
  return false;
}

export function isAboveMax(value: number, threshold: ThresholdLike): boolean {
  return threshold.max !== null && value > threshold.max;
}

export function isBelowRecovery(value: number, threshold: ThresholdLike): boolean {
  if (threshold.max === null) return false;
  return value < threshold.max * 0.9;
}

export function severityFor(variable: Variable, value: number, threshold: ThresholdLike): Severity {
  if (variable === 'TEMPERATURE') {
    if (threshold.max !== null && value > threshold.max + 4) return 'CRITICAL';
    if (threshold.min !== null && value < threshold.min - 3) return 'CRITICAL';
  }
  if (variable === 'HUMIDITY') {
    if (threshold.max !== null && value > threshold.max + 10) return 'CRITICAL';
    if (threshold.min !== null && value < threshold.min - 10) return 'CRITICAL';
  }
  if (variable === 'POWER' && threshold.max !== null && value > threshold.max * 1.3) {
    return 'CRITICAL';
  }
  return threshold.severity;
}

export function thresholdSnapshot(
  threshold: ThresholdLike,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    min: threshold.min,
    max: threshold.max,
    unit: 'segun variable',
    window: '3 lecturas consecutivas',
    severity: threshold.severity,
    ...extra,
  };
}

export function worstStatus(statuses: string[]): 'NORMAL' | Severity {
  const rank: Record<string, number> = { NORMAL: 0, INFO: 1, WARNING: 2, CRITICAL: 3 };
  return statuses.reduce<'NORMAL' | Severity>((worst, current) => {
    return (rank[current] ?? 0) > (rank[worst] ?? 0) ? (current as Severity) : worst;
  }, 'NORMAL');
}

export function isOpenStatus(status: AlertStatus): boolean {
  return status === 'OPEN' || status === 'ACKNOWLEDGED';
}
