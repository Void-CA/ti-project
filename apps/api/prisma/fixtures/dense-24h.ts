import { PrismaClient, type Variable } from '@prisma/client';
import { generateHistoricalReadings } from '@ciberlab/simulation';

/**
 * Dense 24h fixture.
 *
 * Appends a deterministic dataset on top of the regular seed, emulating a
 * simulator that has been running continuously for the last 24 hours at the
 * documented default cadence (SIM_INTERVAL=5 seconds, 9 readings per batch).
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
// SIM_INTERVAL=5 seconds expressed in minutes (generateHistoricalReadings accepts fractions).
const INTERVAL_MINUTES = 5 / 60;

async function cleanup(): Promise<void> {
  const deleted = await prisma.reading.deleteMany({ where: { source: SOURCE } });
  console.log(`Fixture denso eliminado: ${deleted.count} lecturas (source='${SOURCE}')`);
}

async function generate(): Promise<void> {
  const startedAt = performance.now();
  const start = new Date(Date.now() - WINDOW_MS);
  const end = new Date();

  console.log('Generando fixture denso de 24 h...');
  console.log(`  ventana : ${start.toISOString()} -> ${end.toISOString()}`);
  console.log(`  cadencia: ${INTERVAL_MINUTES * 60} s (escenario 'none')`);

  const generated = generateHistoricalReadings({
    start,
    end,
    intervalMinutes: INTERVAL_MINUTES,
    scenario: 'none',
  });

  const locations = await prisma.location.findMany();
  const locationIdByCode = new Map(
    locations.map((location) => [location.code.toUpperCase(), location.id]),
  );

  const rows = generated.map((reading) => {
    const locationId = locationIdByCode.get(reading.locationCode.toUpperCase());
    if (!locationId) {
      throw new Error(
        `No se encontro una Location para el codigo "${reading.locationCode}". ` +
          'Ejecute el seed antes de generar el fixture denso.',
      );
    }

    return {
      locationId,
      variable: reading.variable as Variable,
      value: reading.value,
      unit: reading.unit,
      ts: reading.ts,
      source: SOURCE,
    };
  });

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
