import { describe, expect, it } from 'vitest';
import type { ScheduleWindow, ThresholdLike } from '../src/lib/rules';
import {
  isAboveMax,
  isBelowRecovery,
  isOutOfRange,
  isWithinSchedule,
  severityFor,
  thresholdSnapshot,
  worstStatus,
} from '../src/lib/rules';

const temperatureThreshold: ThresholdLike = {
  variable: 'TEMPERATURE',
  min: 18,
  max: 28,
  severity: 'WARNING',
};

const schedule: ScheduleWindow[] = [
  { dayOfWeek: 1, startMinute: 7 * 60, endMinute: 21 * 60, capacity: 20 },
];

describe('reglas de umbral', () => {
  it('detecta temperatura fuera de rango por arriba y por abajo', () => {
    expect(isOutOfRange(29, temperatureThreshold)).toBe(true);
    expect(isOutOfRange(17.9, temperatureThreshold)).toBe(true);
    expect(isOutOfRange(23, temperatureThreshold)).toBe(false);
  });

  it('escala la severidad a critica cuando la desviacion es grande', () => {
    expect(severityFor('TEMPERATURE', 33, temperatureThreshold)).toBe('CRITICAL');
    expect(severityFor('TEMPERATURE', 29, temperatureThreshold)).toBe('WARNING');
  });

  it('usa una ventana de recuperacion del 90% para consumo', () => {
    const powerThreshold: ThresholdLike = {
      variable: 'POWER',
      min: null,
      max: 3500,
      severity: 'WARNING',
    };

    expect(isAboveMax(3600, powerThreshold)).toBe(true);
    expect(isBelowRecovery(3000, powerThreshold)).toBe(true);
    expect(isBelowRecovery(3400, powerThreshold)).toBe(false);
  });

  it('incluye el contexto en el snapshot del umbral', () => {
    const snapshot = thresholdSnapshot(temperatureThreshold, { zone: 'Z01' });
    expect(snapshot).toMatchObject({
      min: 18,
      max: 28,
      zone: 'Z01',
      window: '3 lecturas consecutivas',
    });
  });
});

describe('horario del laboratorio', () => {
  it('acepta un lunes a media manana', () => {
    const monday = new Date(2026, 10, 30, 10, 0);
    expect(isWithinSchedule(monday, schedule)).toBe(true);
  });

  it('rechaza un lunes por la noche y un domingo', () => {
    const mondayNight = new Date(2026, 10, 30, 22, 0);
    const sunday = new Date(2026, 10, 29, 10, 0);
    expect(isWithinSchedule(mondayNight, schedule)).toBe(false);
    expect(isWithinSchedule(sunday, schedule)).toBe(false);
  });
});

describe('estado agregado', () => {
  it('elige el peor estado de una lista', () => {
    expect(worstStatus(['NORMAL', 'WARNING', 'CRITICAL'])).toBe('CRITICAL');
    expect(worstStatus(['NORMAL', 'WARNING'])).toBe('WARNING');
    expect(worstStatus([])).toBe('NORMAL');
  });
});
