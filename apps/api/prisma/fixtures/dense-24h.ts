import { PrismaClient, type Variable } from '@prisma/client';
import { readDataset, shiftDatasetToNow } from '../dataset';

/**
 * Dense 24h fixture.
 *
 * Appends a deterministic dataset on top of the regular seed, emulating a
 * sensor stream that has been running continuously for the last 24 hours at
 * the documented default cadence (5 seconds, 9 readings per batch).
 *
 * El repo no genera datos: el fixture remuestrea el dataset versionado
 * (`data/sample/history-7d.csv`) a 5 s. Sirve para medir volumen, no para
 * evaluar la fidelidad del modelo.
 *
 * Every row is tagged with `source = 'fixture-dense'` so it can be identified
 * and removed again with `--cleanup`.
 *
 * Usage:
 *   pnpm perf:fixture            # append the dense window
 *   pnpm perf:fixture --cleanup  # delete every fixture-dense row
 */

const prisma = new PrismaClient();

const SOURCE = 'fixture-dense';
const CHUNK = 2000;
const WINDOW_MS = 24 * 3600_000;
const STEP_MS = 5_000;
const STEPS_PER_SAMPLE = 60;

async function cleanup(): Promise<void> {
  const deleted = await prisma.reading.deleteMany({ where: { source: SOURCE } });
  console.log(`Fixture denso eliminado: ${deleted.count} lecturas (source='${SOURCE}')`);
}

async function generate(): Promise<void> {
  const startedAt = performance.now();
  const { readings: dataset } = shiftDatasetToNow(readDataset());
  const end = dataset.reduce(
    (max, reading) => (reading.ts > max ? reading.ts : max),
    dataset[0].ts,
  );
  const start = new Date(end.getTime() - WINDOW_MS);
  const window = dataset.filter((reading) => reading.ts >= start);

  console.log('Generando fixture denso de 24 h...');
  console.log(`  ventana : ${start.toISOString()} -> ${end.toISOString()}`);
  console.log(`  cadencia: ${STEP_MS / 1000} s (remuestreo del dataset)`);

  const locations = await prisma.location.findMany();
  const locationIdByCode = new Map(
    locations.map((location) => [location.code.toUpperCase(), location.id]),
  );

  const rows: Array<{
    locationId: string;
    variable: Variable;
    value: number;
    unit: string;
    ts: Date;
    source: string;
  }> = [];
  for (const reading of window) {
    const locationId = locationIdByCode.get(reading.locationCode.toUpperCase());
    if (!locationId) {
      throw new Error(
        `No se encontro una Location para el codigo "${reading.locationCode}". ` +
          'Ejecute el seed antes de generar el fixture denso.',
      );
    }

    for (let step = 0; step < STEPS_PER_SAMPLE; step += 1) {
      rows.push({
        locationId,
        variable: reading.variable as Variable,
        value: reading.value,
        unit: reading.unit,
        ts: new Date(reading.ts.getTime() + step * STEP_MS),
        source: SOURCE,
      });
    }
  }

  console.log(`  lecturas generadas: ${rows.length}`);

  let inserted = 0;
  for (let index = 0; index < rows.length; index += CHUNK) {
    const result = await prisma.reading.createMany({
      data: rows.slice(index, index + CHUNK),
      skipDuplicates: true,
    });
    inserted += result.count;
    process.stdout.write(`\r  filas procesadas   : ${Math.min(index + CHUNK, rows.length)}`);
  }
  process.stdout.write('\n');

  const total = await prisma.reading.count();
  const elapsedMs = performance.now() - startedAt;

  console.log('');
  console.log('Fixture denso completado:');
  console.log(`  generadas : ${rows.length}`);
  console.log(`  insertadas: ${inserted}`);
  console.log(`  duplicadas: ${rows.length - inserted}`);
  console.log(`  elapsed   : ${elapsedMs.toFixed(1)} ms`);
  console.log(`  total Reading: ${total}`);
}

async function main(): Promise<void> {
  const shouldCleanup = process.argv.includes('--cleanup');

  if (shouldCleanup) {
    await cleanup();
    return;
  }

  await generate();
}

main()
  .catch((error) => {
    console.error('Error en el fixture denso:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
