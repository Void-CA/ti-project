import { describe, expect, it } from 'vitest';
import {
  aggregatePoints,
  integrateKwh,
  latestValue,
  pointStats,
  statusForValue,
  trendPercent,
} from '../src/lib/metrics';
import type { ReadingLike } from '../src/lib/metrics';
import type { ScheduleWindow, ThresholdLike } from '../src/lib/rules';

const schedule: ScheduleWindow[] = [
  { dayOfWeek: 1, startMinute: 7 * 60, endMinute: 21 * 60, capacity: 20 },
];

function reading(
  variable: ReadingLike['variable'],
  locationId: string,
  value: number,
  ts: Date,
): ReadingLike {
  return {
    variable,
    locationId,
    value,
    ts,
    location: { code: locationId },
  };
}

describe('agregacion de series', () => {
  it('promedia temperatura entre zonas en el mismo bucket', () => {
    const ts = new Date('2026-11-30T15:00:00.000Z');
    const points = aggregatePoints(
      [reading('TEMPERATURE', 'z1', 22, ts), reading('TEMPERATURE', 'z2', 24, ts)],
      'TEMPERATURE',
      15,
    );

    expect(points).toHaveLength(1);
    expect(points[0].value).toBe(23);
  });

  it('suma ocupacion de todos los puestos', () => {
    const ts = new Date('2026-11-30T15:00:00.000Z');
    const points = aggregatePoints(
      [
        reading('OCCUPANCY', 'p1', 4, ts),
        reading('OCCUPANCY', 'p2', 3, ts),
        reading('OCCUPANCY', 'p3', 5, ts),
      ],
      'OCCUPANCY',
      15,
    );

    expect(points[0].value).toBe(12);
  });

  it('calcula el ultimo valor y sus estadisticas', () => {
    const now = new Date('2026-11-30T15:00:00.000Z');
    const readings = [
      reading('HUMIDITY', 'z1', 50, new Date(now.getTime() - 60_000)),
      reading('HUMIDITY', 'z1', 55, now),
    ];

    expect(latestValue(readings, 'HUMIDITY')?.value).toBe(55);
    expect(pointStats([{ ts: now.toISOString(), value: 55 }])).toMatchObject({
      min: 55,
      max: 55,
      count: 1,
    });
  });

  it('integra energia con la regla del trapecio', () => {
    const start = new Date('2026-11-30T15:00:00.000Z');
    const end = new Date('2026-11-30T16:00:00.000Z');
    const kwh = integrateKwh([
      { ts: start.toISOString(), value: 1000 },
      { ts: end.toISOString(), value: 1000 },
    ]);

    expect(kwh).toBe(1);
  });

  it('calcula tendencia contra la hora anterior', () => {
    const start = new Date('2026-11-30T14:00:00.000Z');
    const end = new Date('2026-11-30T15:00:00.000Z');
    const trend = trendPercent([
      { ts: start.toISOString(), value: 100 },
      { ts: end.toISOString(), value: 110 },
    ]);

    expect(trend).toBe(10);
  });
});

describe('estado por variable', () => {
  const temperatureThreshold: ThresholdLike = {
    variable: 'TEMPERATURE',
    min: 18,
    max: 28,
    severity: 'WARNING',
  };

  it('marca alerta de temperatura', () => {
    const status = statusForValue({
      variable: 'TEMPERATURE',
      value: 29,
      at: new Date(2026, 10, 30, 10, 0),
      threshold: temperatureThreshold,
      schedules: schedule,
    });

    expect(status).toBe('WARNING');
  });

  it('marca ocupacion fuera de horario', () => {
    const status = statusForValue({
      variable: 'OCCUPANCY',
      value: 3,
      at: new Date(2026, 10, 30, 22, 0),
      threshold: {
        variable: 'OCCUPANCY',
        min: null,
        max: 20,
        severity: 'WARNING',
      },
      schedules: schedule,
    });

    expect(status).toBe('WARNING');
  });
});
