import { describe, expect, it } from 'vitest';
import type { ThresholdLike } from '../src/lib/rules';
import {
  capacityVerdict,
  labOccupancySeries,
  type OccupancyRow,
} from '../src/lib/occupancy';

const occupancyThreshold: ThresholdLike = {
  variable: 'OCCUPANCY',
  min: null,
  max: 20,
  severity: 'WARNING',
};

function at(minute: number): Date {
  return new Date(`2026-12-01T10:${String(minute).padStart(2, '0')}:00.000Z`);
}

function row(minute: number, locationId: string, value: number): OccupancyRow {
  return { ts: at(minute), locationId, value };
}

describe('ocupacion a nivel de laboratorio', () => {
  it('suma los puestos de la misma marca de tiempo', () => {
    const series = labOccupancySeries([
      row(0, 'P01', 6),
      row(0, 'P02', 6),
      row(0, 'P03', 6),
      row(0, 'P04', 6),
    ]);

    expect(series).toHaveLength(1);
    expect(series[0].total).toBe(24);
  });

  it('devuelve solo las tres marcas mas recientes en orden ascendente', () => {
    const rows: OccupancyRow[] = [];
    for (const minute of [0, 5, 10, 15]) {
      rows.push(row(minute, 'P01', 1), row(minute, 'P02', 1));
    }

    const series = labOccupancySeries(rows);

    expect(series).toHaveLength(3);
    expect(series.map((sample) => sample.ts.getTime())).toEqual([
      at(5).getTime(),
      at(10).getTime(),
      at(15).getTime(),
    ]);
  });

  it('declara aforo excedido cuando el total supera el maximo en las tres muestras', () => {
    const series = [
      { ts: at(0), total: 24 },
      { ts: at(5), total: 25 },
      { ts: at(10), total: 23 },
    ];

    expect(capacityVerdict(series, occupancyThreshold)).toBe('BREACH');
  });

  it('declara recuperacion cuando ninguna muestra supera el maximo', () => {
    const series = [
      { ts: at(0), total: 12 },
      { ts: at(5), total: 18 },
      { ts: at(10), total: 20 },
    ];

    expect(capacityVerdict(series, occupancyThreshold)).toBe('RECOVERED');
  });

  it('no decide con ventana mixta', () => {
    const series = [
      { ts: at(0), total: 24 },
      { ts: at(5), total: 12 },
      { ts: at(10), total: 24 },
    ];

    expect(capacityVerdict(series, occupancyThreshold)).toBe('UNKNOWN');
  });

  it('no decide con menos de tres muestras', () => {
    const series = [
      { ts: at(0), total: 24 },
      { ts: at(5), total: 24 },
    ];

    expect(capacityVerdict(series, occupancyThreshold)).toBe('UNKNOWN');
  });

  it('no decide si el umbral no tiene maximo', () => {
    const series = [
      { ts: at(0), total: 24 },
      { ts: at(5), total: 24 },
      { ts: at(10), total: 24 },
    ];

    expect(
      capacityVerdict(series, { ...occupancyThreshold, max: null }),
    ).toBe('UNKNOWN');
  });

  it('detecta el aforo excedido aunque ningun puesto lo supere por separado', () => {
    // Regresion: el motor anterior comparaba un puesto (5) contra el aforo (20)
    // y nunca disparaba. El laboratorio tiene 4 puestos x 6 = 24 > 20.
    const rows: OccupancyRow[] = [];
    for (const minute of [0, 5, 10]) {
      rows.push(
        row(minute, 'P01', 6),
        row(minute, 'P02', 6),
        row(minute, 'P03', 6),
        row(minute, 'P04', 6),
      );
    }

    const series = labOccupancySeries(rows);

    expect(series.every((sample) => sample.total === 24)).toBe(true);
    expect(capacityVerdict(series, occupancyThreshold)).toBe('BREACH');
  });
});
