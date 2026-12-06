import { describe, expect, it } from 'vitest';
import {
  buildHistoricalAlerts,
  type SeedReading,
  type SeedSchedule,
  type SeedThreshold,
} from '../prisma/historical-alerts';

const schedule: SeedSchedule[] = [
  { dayOfWeek: 1, startMinute: 7 * 60, endMinute: 21 * 60, capacity: 20 },
];

const saturdaySchedule: SeedSchedule[] = [
  { dayOfWeek: 6, startMinute: 8 * 60, endMinute: 12 * 60, capacity: 10 },
];

const thresholds: SeedThreshold[] = [
  { variable: 'TEMPERATURE', min: 18, max: 28, severity: 'WARNING' },
  { variable: 'HUMIDITY', min: 40, max: 70, severity: 'WARNING' },
  { variable: 'OCCUPANCY', min: null, max: 20, severity: 'WARNING' },
  { variable: 'POWER', min: null, max: 3500, severity: 'WARNING' },
];

function at(minute: number): Date {
  return new Date(2026, 10, 30, 10, minute);
}

function reading(
  locationCode: string,
  variable: SeedReading['variable'],
  value: number,
  minute: number,
  date: Date = at(minute),
): SeedReading {
  return { locationCode, variable, value, ts: date };
}

function saturdayAt(minute: number): Date {
  return new Date(2026, 11, 5, 10, minute);
}

describe('alertas historicas del seed', () => {
  it('calcula el aforo sumando los puestos, no comparando cada puesto', () => {
    const readings: SeedReading[] = [];

    for (const minute of [0, 5, 10]) {
      for (const locationCode of ['P01', 'P02', 'P03', 'P04']) {
        readings.push(reading(locationCode, 'OCCUPANCY', 6, minute));
      }
    }

    const alerts = buildHistoricalAlerts(readings, thresholds, schedule);
    const capacity = alerts.filter((alert) => alert.ruleCode === 'OCC_CAPACITY');

    expect(capacity).toHaveLength(1);
    expect(capacity[0]).toMatchObject({
      locationCode: 'LAB',
      value: 24,
      severity: 'CRITICAL',
    });
  });

  it('usa la capacidad de la ventana horaria para el aforo', () => {
    const readings: SeedReading[] = [];

    for (const minute of [0, 5, 10]) {
      for (const locationCode of ['P01', 'P02', 'P03', 'P04']) {
        readings.push(reading(locationCode, 'OCCUPANCY', 3, minute, saturdayAt(minute)));
      }
    }

    const alerts = buildHistoricalAlerts(readings, thresholds, saturdaySchedule);
    const capacity = alerts.filter((alert) => alert.ruleCode === 'OCC_CAPACITY');

    expect(capacity).toHaveLength(1);
    expect(capacity[0]).toMatchObject({
      locationCode: 'LAB',
      value: 12,
      severity: 'CRITICAL',
    });
  });

  it('no crea aforo por puesto cuando cada puesto esta bajo el maximo', () => {
    const readings: SeedReading[] = [];

    for (const minute of [0, 5, 10]) {
      for (const locationCode of ['P01', 'P02', 'P03', 'P04']) {
        readings.push(reading(locationCode, 'OCCUPANCY', 4, minute));
      }
    }

    const alerts = buildHistoricalAlerts(readings, thresholds, schedule);

    expect(alerts.filter((alert) => alert.ruleCode === 'OCC_CAPACITY')).toHaveLength(0);
  });

  it('escala la severidad igual que el motor vivo', () => {
    const alerts = buildHistoricalAlerts(
      [0, 5, 10].map((minute) => reading('Z01', 'TEMPERATURE', 33, minute)),
      thresholds,
      schedule,
    );

    expect(alerts[0]).toMatchObject({
      ruleCode: 'TEMP_OUT',
      severity: 'CRITICAL',
    });
  });

  it('deja una sola alerta activa por serie aunque haya varios episodios', () => {
    const alerts = buildHistoricalAlerts(
      [
        reading('Z01', 'TEMPERATURE', 33, 0),
        reading('Z01', 'TEMPERATURE', 33, 5),
        reading('Z01', 'TEMPERATURE', 33, 10),
        reading('Z01', 'TEMPERATURE', 22, 15),
        reading('Z01', 'TEMPERATURE', 22, 20),
        reading('Z01', 'TEMPERATURE', 22, 25),
        reading('Z01', 'TEMPERATURE', 33, 30),
        reading('Z01', 'TEMPERATURE', 33, 35),
        reading('Z01', 'TEMPERATURE', 33, 40),
      ],
      thresholds,
      schedule,
    );

    const activeKeys = alerts
      .filter((alert) => alert.status !== 'RESOLVED')
      .map((alert) => `${alert.ruleCode}:${alert.locationCode}:${alert.variable}`);

    expect(activeKeys).toHaveLength(new Set(activeKeys).size);
  });
});
