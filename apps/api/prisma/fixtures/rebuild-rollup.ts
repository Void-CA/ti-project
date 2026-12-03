import { Prisma, PrismaClient } from '@prisma/client';
import {
  BUCKET_MINUTES,
  BUCKET_MS,
  EPOCH_ORIGIN,
  naiveUtcFromEpochMs,
  powerInternalWhRows,
  rollupIdSql,
} from '../../src/lib/rollup';

/**
 * Rebuild completo de `ReadingRollup`.
 *
 * Trunca la tabla y recalcula todos los buckets de 15 minutos presentes en
 * `"Reading"`, en lotes por rango de buckets: la agregacion ocurre dentro de
 * Postgres (`sum`/`count`/`min`/`max`/`first`/`last`) y Node solo recibe el
 * conteo de filas afectadas, nunca las lecturas. Los buckets POWER suman
 * ademas `internalWh` con la MISMA formula que usa la ingesta
 * (`powerInternalWhRows`, importada de `src/lib/rollup.ts`) para que el rebuild
 * y el camino incremental no puedan divergir.
 *
 * Uso:
 *   pnpm perf:rollup-rebuild
 *   pnpm perf:rollup-rebuild --from 2026-11-30T00:00:00Z --to 2026-12-01T00:00:00Z
 *
 * `--from` / `--to` son instantes ISO absolutos; se alinean hacia abajo al
 * bucket de 15 min para no partir buckets.
 *
 * Alineado de buckets (misma trampa que `routes/summary/index.ts`): el bucket se
 * calcula con `date_bin('15 minutes', ts, TIMESTAMP '1970-01-01 00:00:00')`,
 * cuyo origen es un timestamp NAIVE. Como 900000 ms divide exacto al epoch, el
 * resultado es aritmetica naive pura equivalente a
 * `Math.floor(ts.getTime() / 900000) * 900000` en JS. Nunca se usa
 * `extract(epoch from <timestamp>)` directo, porque interpretaria el valor en
 * la zona horaria de la sesion (`TZ=America/Mexico_City`) y desplazaria 6 h.
 */

const prisma = new PrismaClient();

/** Buckets por sentencia: 96 buckets = 24 h de datos por lote. */
const CHUNK_BUCKETS = 96;

interface BoundsRow {
  first_bucket_ms: number | null;
  last_bucket_ms: number | null;
  readings: number;
}

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;

  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`Falta el valor de ${flag}`);
  }

  return value;
}

function parseIsoFlag(flag: string): Date | undefined {
  const value = argValue(flag);
  if (value === undefined) return undefined;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`${flag} invalido: "${value}" (se esperaba un instante ISO)`);
  }

  return date;
}

/** Epoch ms del inicio de bucket que contiene `date`. */
function bucketFloor(date: Date): number {
  return Math.floor(date.getTime() / BUCKET_MS) * BUCKET_MS;
}

async function bounds(fromMs: number | null, toMs: number | null): Promise<BoundsRow> {
  const lower =
    fromMs === null ? Prisma.sql`TRUE` : Prisma.sql`ts >= ${naiveUtcFromEpochMs(fromMs)}`;
  const upper = toMs === null ? Prisma.sql`TRUE` : Prisma.sql`ts < ${naiveUtcFromEpochMs(toMs)}`;

  const [row] = await prisma.$queryRaw<BoundsRow[]>`
    SELECT
      (extract(epoch from (
        date_bin(INTERVAL '15 minutes', min(ts), ${EPOCH_ORIGIN}) - ${EPOCH_ORIGIN}
      )) * 1000)::float8 AS first_bucket_ms,
      (extract(epoch from (
        date_bin(INTERVAL '15 minutes', max(ts), ${EPOCH_ORIGIN}) - ${EPOCH_ORIGIN}
      )) * 1000)::float8 AS last_bucket_ms,
      count(*)::int AS readings
    FROM "Reading"
    WHERE ${lower} AND ${upper}
  `;

  return row;
}

/**
 * Recalcula los buckets `[chunkStartMs, chunkEndMs)` a partir de `"Reading"`.
 * Un bucket completo siempre cae dentro de un solo lote porque los limites
 * estan alineados a `BUCKET_MS`.
 */
async function writeChunk(chunkStartMs: number, chunkEndMs: number): Promise<number> {
  return prisma.$executeRaw`
    WITH src AS (
      SELECT
        r."locationId" AS location_id,
        r.variable     AS variable,
        r.value        AS value,
        r.ts           AS ts,
        (extract(epoch from (
          date_bin(INTERVAL '15 minutes', r.ts, ${EPOCH_ORIGIN}) - ${EPOCH_ORIGIN}
        )) * 1000)::float8 AS bucket_ms
      FROM "Reading" r
      WHERE r.ts >= ${naiveUtcFromEpochMs(chunkStartMs)}
        AND r.ts <  ${naiveUtcFromEpochMs(chunkEndMs)}
    ),
    agg AS (
      SELECT
        g.location_id,
        g.variable,
        g.bucket_ms,
        sum(g.value)::float8                                AS total,
        count(*)::int                                       AS row_count,
        min(g.value)::float8                                AS min_value,
        max(g.value)::float8                                AS max_value,
        (array_agg(g.value ORDER BY g.ts ASC))[1]::float8    AS first_value,
        (array_agg(g.value ORDER BY g.ts DESC))[1]::float8   AS last_value,
        min(g.ts)                                           AS first_ts,
        max(g.ts)                                           AS last_ts
      FROM src g
      GROUP BY g.location_id, g.variable, g.bucket_ms
    ),
    wh AS (
      ${powerInternalWhRows(Prisma.sql`(
        SELECT p.location_id, p.variable, p.bucket_ms, p.ts, p.value
        FROM src p
        WHERE p.variable = 'POWER'::"Variable"
      )`)}
    )
    INSERT INTO "ReadingRollup" (
      id, "locationId", variable, "bucketStart", "bucketMinutes",
      "sum", "count", "min", "max", "first", "last", "firstTs", "lastTs",
      "internalWh", "updatedAt"
    )
    SELECT
      ${rollupIdSql(Prisma.sql`a.location_id`, Prisma.sql`a.variable`, Prisma.sql`a.bucket_ms`)},
      a.location_id,
      a.variable,
      ${EPOCH_ORIGIN} + (a.bucket_ms * INTERVAL '1 millisecond'),
      ${BUCKET_MINUTES},
      a.total,
      a.row_count,
      a.min_value,
      a.max_value,
      a.first_value,
      a.last_value,
      a.first_ts,
      a.last_ts,
      w.internal_wh,
      now()
    FROM agg a
    LEFT JOIN wh w
      ON w.location_id = a.location_id
     AND w.variable = a.variable
     AND w.bucket_ms = a.bucket_ms
  `;
}

async function main(): Promise<void> {
  const fromDate = parseIsoFlag('--from');
  const toDate = parseIsoFlag('--to');
  const fromMs = fromDate ? bucketFloor(fromDate) : null;
  const toMs = toDate ? bucketFloor(toDate) : null;

  if (fromMs !== null && toMs !== null && toMs <= fromMs) {
    throw new Error('--to debe ser posterior a --from');
  }

  const startedAt = performance.now();

  await prisma.$executeRaw`TRUNCATE TABLE "ReadingRollup"`;
  console.log('ReadingRollup truncado');

  const range = await bounds(fromMs, toMs);

  if (range.first_bucket_ms === null || range.last_bucket_ms === null) {
    console.log('No hay lecturas en el rango solicitado; nada que recalcular.');
    return;
  }

  const firstBucketMs = Math.max(range.first_bucket_ms, fromMs ?? range.first_bucket_ms);
  const lastBucketMs = Math.min(range.last_bucket_ms, toMs === null ? Infinity : toMs - BUCKET_MS);

  console.log('Rebuild de ReadingRollup');
  console.log(`  lecturas en rango    : ${range.readings}`);
  console.log(
    `  primer bucket        : ${new Date(firstBucketMs).toISOString()} (${firstBucketMs})`,
  );
  console.log(`  ultimo bucket        : ${new Date(lastBucketMs).toISOString()} (${lastBucketMs})`);
  console.log(`  bucket               : ${BUCKET_MINUTES} min, ${CHUNK_BUCKETS} por lote`);

  const totalBuckets = Math.floor((lastBucketMs - firstBucketMs) / BUCKET_MS) + 1;
  let written = 0;
  let chunks = 0;

  for (let start = firstBucketMs; start <= lastBucketMs; start += CHUNK_BUCKETS * BUCKET_MS) {
    const end = Math.min(start + CHUNK_BUCKETS * BUCKET_MS, lastBucketMs + BUCKET_MS);
    written += await writeChunk(start, end);
    chunks += 1;
    process.stdout.write(
      `\r  lotes: ${chunks}  buckets cubiertos: ${Math.min(
        (start - firstBucketMs) / BUCKET_MS + CHUNK_BUCKETS,
        totalBuckets,
      )}/${totalBuckets}  filas escritas: ${written}`,
    );
  }
  process.stdout.write('\n');

  const finalCount = await prisma.readingRollup.count();
  const elapsedMs = performance.now() - startedAt;

  console.log('');
  console.log('Rebuild completado:');
  console.log(`  buckets escritos     : ${written}`);
  console.log(`  elapsed              : ${elapsedMs.toFixed(1)} ms`);
  console.log(`  filas ReadingRollup  : ${finalCount}`);
}

main()
  .catch((error) => {
    console.error('Error en el rebuild del rollup:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
