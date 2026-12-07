import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Variable as ContractVariable } from '@ciberlab/contracts';

/**
 * Carga el dataset historico versionado (`data/sample/history-7d.csv`).
 *
 * El repo principal no genera datos: el CSV es la fuente de verdad para el
 * seed y se produce con el proyecto externo `../ciberlab-simulator`. Aqui se
 * parsea y se desplaza su ventana a "ahora" para que el dashboard tenga datos
 * recientes sin depender de un simulador.
 */

export interface DatasetReading {
  ts: Date;
  locationCode: string;
  variable: ContractVariable;
  value: number;
  unit: string;
}

const DEFAULT_DATASET_PATH = fileURLToPath(
  new URL('../../../data/sample/history-7d.csv', import.meta.url),
);

const EXPECTED_HEADER = ['ts', 'location', 'variable', 'value', 'unit'];

export function readDataset(path = DEFAULT_DATASET_PATH): DatasetReading[] {
  const lines = readFileSync(path, 'utf8').trim().split(/\r?\n/);
  const header = lines.shift()?.split(',') ?? [];

  if (
    header.length !== EXPECTED_HEADER.length ||
    header.some((column, index) => column.trim() !== EXPECTED_HEADER[index])
  ) {
    throw new Error(`Encabezado inesperado en ${path}: ${header.join(',')}`);
  }

  return lines.map((line, index) => {
    const [ts, locationCode, variable, value, unit] = line.split(',');
    const parsed = new Date(ts);
    const numeric = Number(value);

    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Timestamp invalido en ${path}:${index + 2}: ${ts}`);
    }
    if (!Number.isFinite(numeric)) {
      throw new Error(`Valor invalido en ${path}:${index + 2}: ${value}`);
    }
    if (!locationCode || !variable || !unit) {
      throw new Error(`Fila incompleta en ${path}:${index + 2}`);
    }

    return {
      ts: parsed,
      locationCode,
      variable: variable as ContractVariable,
      value: numeric,
      unit,
    };
  });
}

/** Desplaza la ventana del dataset para que su ultima lectura caiga en `now`. */
export function shiftDatasetToNow(
  readings: DatasetReading[],
  now: Date = new Date(),
): { readings: DatasetReading[]; start: Date; end: Date } {
  if (readings.length === 0) {
    throw new Error('El dataset esta vacio');
  }

  const last = readings.reduce(
    (max, reading) => (reading.ts > max ? reading.ts : max),
    readings[0].ts,
  );
  const target = new Date(now);
  target.setSeconds(0, 0);
  target.setMinutes(Math.floor(target.getMinutes() / 5) * 5);

  const offset = target.getTime() - last.getTime();
  const shifted = readings.map((reading) => ({
    ...reading,
    ts: new Date(reading.ts.getTime() + offset),
  }));
  const start = shifted.reduce(
    (min, reading) => (reading.ts < min ? reading.ts : min),
    shifted[0].ts,
  );

  return { readings: shifted, start, end: target };
}
