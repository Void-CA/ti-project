import { describe, expect, it } from 'vitest';
import { readDataset, shiftDatasetToNow } from '../prisma/dataset';

describe('dataset versionado', () => {
  it('carga 20 736 lecturas y 9 flujos', () => {
    const readings = readDataset();
    const streams = new Set(
      readings.map((reading) => `${reading.locationCode}:${reading.variable}`),
    );

    expect(readings).toHaveLength(20_736);
    expect(streams.size).toBe(9);
    expect(readings.every((reading) => reading.value >= 0)).toBe(true);
  });

  it('desplaza la ultima lectura a la ventana actual', () => {
    const readings = readDataset();
    const now = new Date(2026, 11, 6, 12, 7, 0, 0);
    const { readings: shifted, start, end } = shiftDatasetToNow(readings, now);
    const last = shifted.reduce(
      (max, reading) => (reading.ts > max ? reading.ts : max),
      shifted[0].ts,
    );

    expect(shifted).toHaveLength(readings.length);
    expect(end.getTime()).toBe(new Date(2026, 11, 6, 12, 5, 0, 0).getTime());
    expect(last.getTime()).toBe(end.getTime());
    expect(start.getTime()).toBeLessThan(end.getTime());
  });
});
