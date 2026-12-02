import { Prisma, type Variable } from '@prisma/client';
import type { Severity } from '@ciberlab/contracts';
import { prisma } from '../db';
import {
  isAboveMax,
  isBelowRecovery,
  isOutOfRange,
  isWithinSchedule,
  severityFor,
  thresholdSnapshot,
  type ScheduleWindow,
  type ThresholdLike,
} from './rules';
import {
  capacityVerdict,
  labOccupancySeries,
  type OccupancyRow,
} from './occupancy';

export interface IncomingReading {
  locationId: string;
  variable: Variable;
  value: number;
  ts: Date;
}

interface AlertCandidate {
  ruleCode: string;
  locationId: string;
  variable: Variable;
  severity: Severity;
  value: number;
  threshold: ThresholdLike;
  firstSeenAt: Date;
  lastSeenAt: Date;
  extra?: Record<string, unknown>;
}

async function openOrTouch(candidate: AlertCandidate): Promise<boolean> {
  const existing = await prisma.alert.findFirst({
    where: {
      ruleCode: candidate.ruleCode,
      locationId: candidate.locationId,
      variable: candidate.variable,
      status: { in: ['OPEN', 'ACKNOWLEDGED'] },
    },
  });

  if (existing) {
    await prisma.alert.update({
      where: { id: existing.id },
      data: {
        lastSeenAt: candidate.lastSeenAt,
        value: candidate.value,
        severity: candidate.severity,
      },
    });
    return false;
  }

  await prisma.alert.create({
    data: {
      ruleCode: candidate.ruleCode,
      locationId: candidate.locationId,
      variable: candidate.variable,
      severity: candidate.severity,
      value: candidate.value,
      thresholdSnapshot: thresholdSnapshot(
        candidate.threshold,
        candidate.extra,
      ) as Prisma.InputJsonValue,
      firstSeenAt: candidate.firstSeenAt,
      lastSeenAt: candidate.lastSeenAt,
    },
  });

  return true;
}

async function resolveOpen(
  ruleCode: string,
  locationId: string,
  variable: Variable,
  resolvedAt: Date,
): Promise<number> {
  const result = await prisma.alert.updateMany({
    where: {
      ruleCode,
      locationId,
      variable,
      status: { in: ['OPEN', 'ACKNOWLEDGED'] },
    },
    data: {
      status: 'RESOLVED',
      resolvedAt,
      notes: 'Auto-resuelta: la condición volvio al rango normal.',
    },
  });

  return result.count;
}

/**
 * Evalua las últimas 3 lecturas por flujo. Se ejecuta despues de cada ingesta.
 * No usa worker: para este volumen es suficiente y mantiene el sistema simple.
 */
export async function evaluateAlerts(
  readings: IncomingReading[],
): Promise<{ opened: number; resolved: number }> {
  if (readings.length === 0) return { opened: 0, resolved: 0 };

  const thresholds = await prisma.threshold.findMany();
  const thresholdMap = new Map(thresholds.map((threshold) => [threshold.variable, threshold]));
  const schedules = (await prisma.schedule.findMany()) as ScheduleWindow[];

  const groups = new Map<string, IncomingReading>();
  for (const reading of readings) {
    groups.set(`${reading.locationId}:${reading.variable}`, reading);
  }

  let opened = 0;
  let resolved = 0;

  for (const group of groups.values()) {
    const threshold = thresholdMap.get(group.variable) as ThresholdLike | undefined;
    if (!threshold) continue;

    const recent = await prisma.reading.findMany({
      where: { locationId: group.locationId, variable: group.variable },
      orderBy: { ts: 'desc' },
      take: 3,
    });

    if (recent.length < 3) continue;

    const latest = recent[0];
    const earliest = recent[recent.length - 1];

    if (group.variable === 'TEMPERATURE' || group.variable === 'HUMIDITY') {
      const breach = recent.every((reading) => isOutOfRange(reading.value, threshold));
      const normal = recent.every((reading) => !isOutOfRange(reading.value, threshold));
      const ruleCode = group.variable === 'TEMPERATURE' ? 'TEMP_OUT' : 'HUM_OUT';

      if (breach) {
        const created = await openOrTouch({
          ruleCode,
          locationId: group.locationId,
          variable: group.variable,
          severity: severityFor(group.variable, latest.value, threshold),
          value: latest.value,
          threshold,
          firstSeenAt: earliest.ts,
          lastSeenAt: latest.ts,
        });
        if (created) opened += 1;
      } else if (normal) {
        resolved += await resolveOpen(ruleCode, group.locationId, group.variable, latest.ts);
      }
      continue;
    }

    if (group.variable === 'OCCUPANCY') {
      const outside = recent.every(
        (reading) => reading.value > 0 && !isWithinSchedule(reading.ts, schedules),
      );
      const inside = recent.every(
        (reading) => reading.value === 0 || isWithinSchedule(reading.ts, schedules),
      );

      if (outside) {
        const created = await openOrTouch({
          ruleCode: 'OCC_SCHEDULE',
          locationId: group.locationId,
          variable: group.variable,
          severity: 'WARNING',
          value: latest.value,
          threshold,
          firstSeenAt: earliest.ts,
          lastSeenAt: latest.ts,
          extra: { schedule: 'horario configurado del laboratorio' },
        });
        if (created) opened += 1;
      } else if (inside) {
        resolved += await resolveOpen('OCC_SCHEDULE', group.locationId, group.variable, latest.ts);
      }

      // El aforo no se evalua por puesto: se resuelve una sola vez para todo el
      // laboratorio al terminar el recorrido de grupos.
      continue;
    }

    if (group.variable === 'POWER') {
      const above = recent.every((reading) => isAboveMax(reading.value, threshold));
      const recovered = recent.every((reading) => isBelowRecovery(reading.value, threshold));

      if (above) {
        const created = await openOrTouch({
          ruleCode: 'POWER_HIGH',
          locationId: group.locationId,
          variable: group.variable,
          severity: severityFor(group.variable, latest.value, threshold),
          value: latest.value,
          threshold,
          firstSeenAt: earliest.ts,
          lastSeenAt: latest.ts,
        });
        if (created) opened += 1;
      } else if (recovered) {
        resolved += await resolveOpen('POWER_HIGH', group.locationId, group.variable, latest.ts);
      }
    }
  }

  // El aforo solo cambia cuando el lote trae ocupacion: evitamos dos consultas
  // extra en los lotes de temperatura, humedad o consumo.
  const touchesOccupancy = readings.some((reading) => reading.variable === 'OCCUPANCY');
  const capacity = touchesOccupancy
    ? await evaluateLabCapacity(thresholdMap.get('OCCUPANCY') as ThresholdLike | undefined)
    : { opened: 0, resolved: 0 };
  opened += capacity.opened;
  resolved += capacity.resolved;

  return { opened, resolved };
}

/**
 * Evalua el aforo del laboratorio sumando la ocupacion de todos los puestos.
 * La alerta se ancla a la ubicacion de tipo LAB porque el aforo es global.
 */
async function evaluateLabCapacity(
  threshold: ThresholdLike | undefined,
): Promise<{ opened: number; resolved: number }> {
  if (!threshold || threshold.max === null) return { opened: 0, resolved: 0 };

  const lab = await prisma.location.findFirst({ where: { type: 'LAB' } });
  if (!lab) return { opened: 0, resolved: 0 };

  // 240 filas cubren de sobra los ultimos 3 timestamps de los 4 puestos.
  const rows = await prisma.reading.findMany({
    where: { variable: 'OCCUPANCY' },
    orderBy: { ts: 'desc' },
    take: 240,
    select: { ts: true, locationId: true, value: true },
  });

  const series = labOccupancySeries(rows as OccupancyRow[]);
  const verdict = capacityVerdict(series, threshold);
  const latest = series[series.length - 1];
  if (!latest) return { opened: 0, resolved: 0 };

  if (verdict === 'BREACH') {
    const created = await openOrTouch({
      ruleCode: 'OCC_CAPACITY',
      locationId: lab.id,
      variable: 'OCCUPANCY',
      severity: 'CRITICAL',
      value: latest.total,
      threshold,
      firstSeenAt: series[Math.max(0, series.length - 3)].ts,
      lastSeenAt: latest.ts,
      extra: { scope: 'laboratorio', aggregation: 'suma de puestos' },
    });
    return { opened: created ? 1 : 0, resolved: 0 };
  }

  if (verdict === 'RECOVERED') {
    return {
      opened: 0,
      resolved: await resolveOpen('OCC_CAPACITY', lab.id, 'OCCUPANCY', latest.ts),
    };
  }

  return { opened: 0, resolved: 0 };
}
