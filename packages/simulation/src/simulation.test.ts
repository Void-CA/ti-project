import { describe, expect, it } from 'vitest';
import { generateHistoricalReadings, generateLiveReadings, sevenDayWindow } from './index';

describe('generador de simulación', () => {
  it('genera un dia completo con los 9 flujos cada 5 minutos', () => {
    const start = new Date(2026, 10, 24, 0, 0, 0, 0);
    const end = new Date(2026, 10, 24, 23, 59, 0, 0);
    const readings = generateHistoricalReadings({
      start,
      end,
      intervalMinutes: 5,
      scenario: 'none',
    });

    expect(readings).toHaveLength(9 * 288);
    expect(readings.every((reading) => reading.value >= 0)).toBe(true);
  });

  it('es determinista para el mismo inicio', () => {
    const start = new Date(2026, 10, 24, 8, 0, 0, 0);
    const end = new Date(2026, 10, 24, 9, 0, 0, 0);
    const first = generateHistoricalReadings({ start, end, scenario: 'none' });
    const second = generateHistoricalReadings({ start, end, scenario: 'none' });

    expect(first.map((reading) => reading.value)).toEqual(second.map((reading) => reading.value));
  });

  it('inyecta ocupación fuera de horario en P02', () => {
    const readings = generateLiveReadings(new Date(2026, 10, 30, 15, 0, 0), 'after-hours');
    const p02 = readings.find(
      (reading) => reading.locationCode === 'P02' && reading.variable === 'OCCUPANCY',
    );

    expect(p02?.value).toBe(3);
  });

  it('calcula una ventana de siete días', () => {
    const now = new Date(2026, 10, 30, 18, 0, 0);
    const { start, end } = sevenDayWindow(now);

    expect(start.getTime()).toBeLessThan(end.getTime());
    expect(end.getTime() - start.getTime()).toBeGreaterThanOrEqual(6.9 * 24 * 60 * 60 * 1000);
  });
});
