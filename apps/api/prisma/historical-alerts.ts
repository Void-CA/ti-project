import type { Severity, Variable } from '@ciberlab/contracts';
import { isWithinSchedule, type ThresholdLike } from '../src/lib/rules';

export interface SeedReading {
  locationCode: string;
  variable: Variable;
  value: number;
  ts: Date;
}

export interface SeedThreshold {
  variable: Variable;
  min: number | null;
  max: number | null;
  severity: Severity;
}

export interface SeedSchedule {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  capacity: number;
}

export interface SeedAlert {
  ruleCode: string;
  locationCode: string;
  variable: Variable;
  severity: Severity;
  value: number;
  thresholdSnapshot: Record<string, unknown>;
  firstSeenAt: Date;
  lastSeenAt: Date;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  notes: string | null;
}

function snapshot(threshold: SeedThreshold, extra: Record<string, unknown> = {}) {
  return {
    min: threshold.min,
    max: threshold.max,
    window: '3 lecturas consecutivas',
    severity: threshold.severity,
    ...extra,
  };
}

function collectThresholdAlerts(
  readings: SeedReading[],
  threshold: SeedThreshold,
  ruleCode: string,
  isBreach: (reading: SeedReading) => boolean,
  severity: Severity,
): SeedAlert[] {
  const alerts: SeedAlert[] = [];
  let breachStreak = 0;
  let normalStreak = 0;
  let active: SeedAlert | null = null;

  for (let index = 0; index < readings.length; index += 1) {
    const reading = readings[index];

    if (isBreach(reading)) {
      breachStreak += 1;
      normalStreak = 0;

      if (!active && breachStreak >= 3) {
        active = {
          ruleCode,
          locationCode: reading.locationCode,
          variable: reading.variable,
          severity,
          value: reading.value,
          thresholdSnapshot: snapshot(threshold),
          firstSeenAt: readings[index - 2].ts,
          lastSeenAt: reading.ts,
          status: 'RESOLVED',
          notes: null,
        };
      } else if (active) {
        active.lastSeenAt = reading.ts;
        active.value = reading.value;
      }
    } else {
      normalStreak += 1;
      breachStreak = 0;

      if (active && normalStreak >= 3) {
        alerts.push(active);
        active = null;
      }
    }
  }

  if (active) alerts.push(active);
  return alerts;
}

/**
 * Reconstruye alertas historicas con la misma logica de 3 lecturas consecutivas
 * que usa el motor en vivo. El seed las usa para poblar el dashboard.
 */
export function buildHistoricalAlerts(
  readings: SeedReading[],
  thresholds: SeedThreshold[],
  schedules: SeedSchedule[],
): SeedAlert[] {
  const groups = new Map<string, SeedReading[]>();

  for (const reading of readings) {
    const key = `${reading.locationCode}:${reading.variable}`;
    const group = groups.get(key) ?? [];
    group.push(reading);
    groups.set(key, group);
  }

  const thresholdMap = new Map(thresholds.map((threshold) => [threshold.variable, threshold]));
  const alerts: SeedAlert[] = [];

  for (const group of groups.values()) {
    group.sort((a, b) => a.ts.getTime() - b.ts.getTime());
    const threshold = thresholdMap.get(group[0].variable);
    if (!threshold) continue;

    if (group[0].variable === 'TEMPERATURE' || group[0].variable === 'HUMIDITY') {
      const ruleCode = group[0].variable === 'TEMPERATURE' ? 'TEMP_OUT' : 'HUM_OUT';

      alerts.push(
        ...collectThresholdAlerts(
          group,
          threshold,
          ruleCode,
          (reading) =>
            (threshold.min !== null && reading.value < threshold.min) ||
            (threshold.max !== null && reading.value > threshold.max),
          threshold.severity,
        ),
      );
    }

    if (group[0].variable === 'POWER') {
      alerts.push(
        ...collectThresholdAlerts(
          group,
          threshold,
          'POWER_HIGH',
          (reading) => threshold.max !== null && reading.value > threshold.max,
          threshold.severity,
        ),
      );
    }

    if (group[0].variable === 'OCCUPANCY') {
      alerts.push(
        ...collectThresholdAlerts(
          group,
          threshold,
          'OCC_SCHEDULE',
          (reading) => reading.value > 0 && !isWithinSchedule(reading.ts, schedules),
          'WARNING',
        ).map((alert) => ({
          ...alert,
          thresholdSnapshot: snapshot(threshold, {
            schedule: 'horario configurado del laboratorio',
          }),
        })),
      );

      if (threshold.max !== null) {
        alerts.push(
          ...collectThresholdAlerts(
            group,
            threshold,
            'OCC_CAPACITY',
            (reading) => threshold.max !== null && reading.value > threshold.max,
            'CRITICAL',
          ),
        );
      }
    }
  }

  alerts.sort((a, b) => b.firstSeenAt.getTime() - a.firstSeenAt.getTime());

  return alerts.slice(0, 16).map((alert, index) => ({
    ...alert,
    status: index < 3 ? 'OPEN' : index < 5 ? 'ACKNOWLEDGED' : 'RESOLVED',
    notes:
      index < 3
        ? null
        : index < 5
          ? 'Alerta reconocida por el coordinador durante la operacion simulada.'
          : 'Resuelta durante la operacion simulada.',
  }));
}
