import type { Severity, Variable } from '@ciberlab/contracts';
import { capacityFor, isWithinSchedule, severityFor } from '../src/lib/rules';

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

type SeverityResolver = Severity | ((reading: SeedReading) => Severity);

function collectThresholdAlerts(
  readings: SeedReading[],
  threshold: SeedThreshold,
  ruleCode: string,
  isBreach: (reading: SeedReading) => boolean,
  severity: SeverityResolver,
): SeedAlert[] {
  const alerts: SeedAlert[] = [];
  let breachStreak = 0;
  let normalStreak = 0;
  let active: SeedAlert | null = null;

  const severityOf = (reading: SeedReading): Severity =>
    typeof severity === 'function' ? severity(reading) : severity;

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
          severity: severityOf(reading),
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
        active.severity = severityOf(reading);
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
          (reading) => severityFor(reading.variable, reading.value, threshold),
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
          (reading) => severityFor(reading.variable, reading.value, threshold),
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
    }
  }

  // El aforo es una propiedad del laboratorio, no de cada puesto. El motor
  // vivo suma la ocupacion de todos los puestos por timestamp; el seed debe
  // hacer exactamente lo mismo para no generar alertas historicas distintas.
  const occupancyThreshold = thresholdMap.get('OCCUPANCY');
  if (occupancyThreshold && occupancyThreshold.max !== null) {
    const totalByTimestamp = new Map<number, number>();

    for (const reading of readings) {
      if (reading.variable !== 'OCCUPANCY') continue;
      const key = reading.ts.getTime();
      totalByTimestamp.set(key, (totalByTimestamp.get(key) ?? 0) + reading.value);
    }

    const labOccupancy: SeedReading[] = [...totalByTimestamp.entries()]
      .sort((left, right) => left[0] - right[0])
      .map(([timestamp, value]) => ({
        locationCode: 'LAB',
        variable: 'OCCUPANCY',
        value,
        ts: new Date(timestamp),
      }));

    alerts.push(
      ...collectThresholdAlerts(
        labOccupancy,
        occupancyThreshold,
        'OCC_CAPACITY',
        (reading) =>
          reading.value > capacityFor(reading.ts, schedules, occupancyThreshold.max ?? 20),
        'CRITICAL',
      ).map((alert) => ({
        ...alert,
        thresholdSnapshot: snapshot(occupancyThreshold, {
          max: capacityFor(alert.firstSeenAt, schedules, occupancyThreshold.max ?? 20),
          scope: 'laboratorio',
          aggregation: 'suma de puestos',
          capacitySource: 'horario',
        }),
      })),
    );
  }

  alerts.sort((a, b) => b.firstSeenAt.getTime() - a.firstSeenAt.getTime());

  // El indice unico parcial solo permite UNA alerta activa por
  // regla/ubicacion/variable. Se eligen las ultimas 5 series distintas para el
  // estado demo (3 abiertas + 2 reconocidas); las demás, incluidas las
  // repeticiones antiguas de la misma serie, quedan resueltas.
  const visible = alerts.slice(0, 16);
  const latestBySeries = new Map<string, SeedAlert>();
  for (const alert of visible) {
    const key = `${alert.ruleCode}:${alert.locationCode}:${alert.variable}`;
    if (!latestBySeries.has(key)) latestBySeries.set(key, alert);
  }

  const activeStatus = new Map<SeedAlert, 'OPEN' | 'ACKNOWLEDGED'>();
  [...latestBySeries.values()].slice(0, 5).forEach((alert, index) => {
    activeStatus.set(alert, index < 3 ? 'OPEN' : 'ACKNOWLEDGED');
  });

  return visible.map((alert) => {
    const status = activeStatus.get(alert) ?? 'RESOLVED';

    return {
      ...alert,
      status,
      notes:
        status === 'OPEN'
          ? null
          : status === 'ACKNOWLEDGED'
            ? 'Alerta reconocida por el coordinador durante la operacion simulada.'
            : 'Resuelta durante la operacion simulada.',
    };
  });
}
