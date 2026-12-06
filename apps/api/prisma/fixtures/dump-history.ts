/**
 * Genera el dataset historico de 7 dias y lo deja versionado en
 * data/sample/history-7d.csv.
 *
 * El ancla es fija a proposito: el archivo commiteado debe ser el mismo para
 * todo el equipo. El seed en vivo sigue generando su ventana relativa a "ahora",
 * para que el dashboard tenga datos del dia en curso.
 *
 * Regenerar (requiere `pnpm build:packages`):
 *   pnpm dataset:7d
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateHistoricalReadings, sevenDayWindow } from '@ciberlab/simulation';

const ANCHOR = new Date('2026-12-01T05:55:00.000Z');
const EXPECTED_STREAMS = 9;
const INTERVAL_MINUTES = 5;
const DAYS = 7;

const { start, end } = sevenDayWindow(ANCHOR);
const readings = generateHistoricalReadings({
  start,
  end,
  intervalMinutes: INTERVAL_MINUTES,
  scenario: 'mixed',
});

const expected = Math.floor((end.getTime() - start.getTime()) / (INTERVAL_MINUTES * 60_000)) + 1;
const expectedRows = expected * EXPECTED_STREAMS;
if (readings.length !== expectedRows) {
  throw new Error(`Volumen inesperado: ${readings.length} lecturas, se esperaban ${expectedRows}`);
}

const header = 'ts,location,variable,value,unit';
const body = readings.map(
  (reading) =>
    `${reading.ts.toISOString()},${reading.locationCode},${reading.variable},${reading.value},${reading.unit}`,
);

const target = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../data/sample/history-7d.csv',
);

mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, `${[header, ...body].join('\n')}\n`, 'utf8');

console.log(`Dataset de ${DAYS} dias escrito en ${target}`);
console.log(`  ventana : ${start.toISOString()} -> ${end.toISOString()}`);
console.log(
  `  lecturas: ${readings.length} (${EXPECTED_STREAMS} flujos cada ${INTERVAL_MINUTES} min)`,
);
