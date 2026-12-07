import {
  VARIABLE_META,
  type ReadingPoint,
  type Severity,
  type Variable,
} from '@ciberlab/contracts';
import {
  capacityFor,
  isWithinSchedule,
  severityFor,
  type ScheduleWindow,
  type ThresholdLike,
} from './rules';

export interface ReadingLike {
  ts: Date;
  value: number;
  variable: Variable;
  locationId: string;
}

/** Fila minima de `ReadingRollup` que necesita el historico. */
export interface RollupReading {
  locationId: string;
  bucketStart: Date;
  sum: number;
  count: number;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function rounded(value: number, variable: Variable): number {
  const decimals = VARIABLE_META[variable].decimals;
  return Number(value.toFixed(decimals));
}

/**
 * Agrupa lecturas por ventana temporal.
 * - Temperatura/humedad: promedio entre zonas.
 * - Ocupación: suma de puestos (promedio por puesto dentro del bucket).
 * - Consumo: promedio del laboratorio.
 */
export function aggregatePoints(
  readings: ReadingLike[],
  variable: Variable,
  bucketMinutes: number | null,
): ReadingPoint[] {
  const filtered = readings.filter((reading) => reading.variable === variable);
  if (filtered.length === 0) return [];

  const bucketMs = bucketMinutes ? bucketMinutes * 60_000 : null;
  const buckets = new Map<number, Map<string, number[]>>();

  for (const reading of filtered) {
    const key = bucketMs
      ? Math.floor(reading.ts.getTime() / bucketMs) * bucketMs
      : reading.ts.getTime();

    let byLocation = buckets.get(key);
    if (!byLocation) {
      byLocation = new Map();
      buckets.set(key, byLocation);
    }

    const values = byLocation.get(reading.locationId) ?? [];
    values.push(reading.value);
    byLocation.set(reading.locationId, values);
  }

  const points: ReadingPoint[] = [];
  const sortedKeys = [...buckets.keys()].sort((a, b) => a - b);

  for (const key of sortedKeys) {
    const byLocation = buckets.get(key);
    if (!byLocation) continue;

    let value: number;
    if (variable === 'OCCUPANCY') {
      const perLocation = [...byLocation.values()].map((values) => average(values));
      value = perLocation.reduce((sum, current) => sum + current, 0);
    } else {
      const all = [...byLocation.values()].flat();
      value = average(all);
    }

    points.push({ ts: new Date(key).toISOString(), value: rounded(value, variable) });
  }

  return points;
}

/**
 * Compone la serie historica desde `ReadingRollup` sin leer la tabla cruda.
 *
 * Los rollups son de 15 minutos y guardan `sum`/`count` por ubicacion. Para
 * buckets mayores se suman los `sum` y los `count` antes de promediar; para
 * OCCUPANCY se promedia por ubicacion y recien despues se suman las
 * ubicaciones, igual que `aggregatePoints`.
 */
export function aggregateRollupPoints(
  rows: RollupReading[],
  variable: Variable,
  bucketMinutes: number,
): ReadingPoint[] {
  if (rows.length === 0) return [];

  const bucketMs = bucketMinutes * 60_000;
  interface Accumulator {
    total: number;
    count: number;
    perLocation: Map<string, { total: number; count: number }>;
  }

  const buckets = new Map<number, Accumulator>();

  for (const row of rows) {
    const key = Math.floor(row.bucketStart.getTime() / bucketMs) * bucketMs;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { total: 0, count: 0, perLocation: new Map() };
      buckets.set(key, bucket);
    }

    bucket.total += row.sum;
    bucket.count += row.count;

    if (variable === 'OCCUPANCY') {
      const location = bucket.perLocation.get(row.locationId) ?? { total: 0, count: 0 };
      location.total += row.sum;
      location.count += row.count;
      bucket.perLocation.set(row.locationId, location);
    }
  }

  return [...buckets.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([key, bucket]) => {
      const value =
        variable === 'OCCUPANCY'
          ? [...bucket.perLocation.values()].reduce(
              (sum, location) => sum + (location.count === 0 ? 0 : location.total / location.count),
              0,
            )
          : bucket.count === 0
            ? 0
            : bucket.total / bucket.count;

      return { ts: new Date(key).toISOString(), value: rounded(value, variable) };
    });
}

export function latestValue(
  readings: ReadingLike[],
  variable: Variable,
): { value: number; ts: Date } | null {
  const filtered = readings.filter((reading) => reading.variable === variable);
  if (filtered.length === 0) return null;

  const maxTs = Math.max(...filtered.map((reading) => reading.ts.getTime()));
  const latest = filtered.filter((reading) => reading.ts.getTime() === maxTs);

  const value =
    variable === 'OCCUPANCY'
      ? latest.reduce((sum, reading) => sum + reading.value, 0)
      : average(latest.map((reading) => reading.value));

  return { value: rounded(value, variable), ts: new Date(maxTs) };
}

export function pointStats(points: ReadingPoint[]): {
  min: number | null;
  max: number | null;
  avg: number | null;
  count: number;
} {
  if (points.length === 0) {
    return { min: null, max: null, avg: null, count: 0 };
  }

  const values = points.map((point) => point.value);
  return {
    min: Math.min(...values),
    max: Math.max(...values),
    avg: average(values),
    count: points.length,
  };
}

export function trendPercent(points: ReadingPoint[]): number | null {
  if (points.length < 2) return null;

  const last = points[points.length - 1];
  const target = new Date(last.ts).getTime() - 60 * 60_000;

  let closest = points[0];
  for (const point of points) {
    const distance = Math.abs(new Date(point.ts).getTime() - target);
    const bestDistance = Math.abs(new Date(closest.ts).getTime() - target);
    if (distance < bestDistance) closest = point;
  }

  if (closest.value === 0) return null;
  return Number((((last.value - closest.value) / Math.abs(closest.value)) * 100).toFixed(1));
}

export function integrateKwh(points: ReadingPoint[]): number {
  if (points.length < 2) return 0;

  let wattHours = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const hours = (new Date(current.ts).getTime() - new Date(previous.ts).getTime()) / 3_600_000;
    wattHours += ((previous.value + current.value) / 2) * hours;
  }

  return Number((wattHours / 1000).toFixed(3));
}

export function startOfLocalDay(now: Date = new Date()): Date {
  const value = new Date(now);
  value.setHours(0, 0, 0, 0);
  return value;
}

export function statusForValue(input: {
  variable: Variable;
  value: number | null;
  at: Date | null;
  threshold: ThresholdLike | undefined;
  schedules: ScheduleWindow[];
}): 'NORMAL' | Severity {
  const { variable, value, at, threshold, schedules } = input;
  if (value === null || !threshold) return 'NORMAL';

  if (variable === 'OCCUPANCY') {
    if (threshold.max !== null && value > threshold.max) return 'CRITICAL';
    if (at && !isWithinSchedule(at, schedules) && value > 0) return 'WARNING';
    return 'NORMAL';
  }

  if (variable === 'POWER') {
    if (threshold.max !== null && value > threshold.max) {
      return severityFor(variable, value, threshold);
    }
    return 'NORMAL';
  }

  if (threshold.min !== null && value < threshold.min) {
    return severityFor(variable, value, threshold);
  }
  if (threshold.max !== null && value > threshold.max) {
    return severityFor(variable, value, threshold);
  }

  return 'NORMAL';
}

export function occupancyCapacity(at: Date, schedules: ScheduleWindow[]): number {
  return capacityFor(at, schedules);
}
