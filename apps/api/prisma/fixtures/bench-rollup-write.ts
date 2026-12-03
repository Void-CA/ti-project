import { Prisma, PrismaClient, type Variable } from '@prisma/client';
import { performance } from 'node:perf_hooks';
import {
  BUCKET_MINUTES,
  BUCKET_MS,
  EPOCH_ORIGIN,
  affectedKeys,
  bucketStartMs,
  naiveUtcFromEpochMs,
  powerInternalWhRows,
  recomputeBuckets,
  rollupIdSql,
} from '../../src/lib/rollup';

/**
 * Costo de escritura del rollup: `internalWh` vs la version anterior.
 *
 * Mide el p50 de la sentencia de upsert de `recomputeBuckets` en sus dos
 * versiones sobre el MISMO lote de 9 claves (el del simulador):
 *
 *   - `old`: la sentencia previa a `internalWh` (sin la subconsulta de energia);
 *   - `new`: la sentencia actual, con el `CASE` que solo evalua la integral en
 *     las claves POWER.
 *
 * Todo ocurre dentro de una transaccion que se ABORTA al final (`ROLLBACK`
 * provocado), asi que no queda ninguna fila escrita y el fixture de `"Reading"`
 * no se altera. El costo de red no se mide aqui: el benchmark de ingesta
 * (`scripts/perf/bench-ingest.mjs`) lo cubre de punta a punta, y esta sentencia
 * sigue siendo UNA sola por lote en ambas versiones.
 *
 * Uso:
 *   pnpm --filter @ciberlab/api exec dotenv -e ../../.env -- \
 *     tsx prisma/fixtures/bench-rollup-write.ts
 *
 * Opcionales: BENCH_WRITE_REPEATS (100) iteraciones por version,
 *             BENCH_WRITE_WARMUP (10).
 */

const prisma = new PrismaClient({
  log: [{ emit: 'event', level: 'query' }],
});

const REPEATS = Number(process.env.BENCH_WRITE_REPEATS ?? 100);
const WARMUP = Number(process.env.BENCH_WRITE_WARMUP ?? 10);
/**
 * Ancla opcional del lote (ISO). El simulador emite 9 lecturas por timestamp;
 * con `BENCH_WRITE_AT` se mide un lote de otra zona del fixture (por ejemplo el
 * centro de un bucket lleno de 183 filas, el peor caso de la integral).
 */
const AT = process.env.BENCH_WRITE_AT;

interface KeyRow {
  locationId: string;
  variable: Variable;
  ts: Date;
}

function percentile(samples: number[], q: number): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
}

function keysSource(
  keys: ReadonlyArray<{ locationId: string; variable: Variable; bucketMs: number }>,
) {
  return Prisma.sql`unnest(
    ${keys.map((key) => key.locationId)}::text[],
    ${keys.map((key) => key.variable)}::"Variable"[],
    ${keys.map((key) => key.bucketMs)}::float8[]
  ) AS k("locationId", variable, bucket_ms)`;
}

/** Sentencia PREVIA a `internalWh` (linea base para el delta de escritura). */
function oldStatement(
  keys: ReadonlyArray<{ locationId: string; variable: Variable; bucketMs: number }>,
): Prisma.Sql {
  const sources = keysSource(keys);

  return Prisma.sql`
    WITH keys AS (
      SELECT * FROM ${sources}
    )
    INSERT INTO "ReadingRollup" (
      id, "locationId", variable, "bucketStart", "bucketMinutes",
      "sum", "count", "min", "max", "first", "last", "firstTs", "lastTs", "updatedAt"
    )
    SELECT
      ${rollupIdSql(Prisma.sql`k."locationId"`, Prisma.sql`k.variable`, Prisma.sql`k.bucket_ms`)},
      k."locationId",
      k.variable,
      ${EPOCH_ORIGIN} + (k.bucket_ms * INTERVAL '1 millisecond'),
      ${BUCKET_MINUTES},
      a.total,
      a.row_count,
      a.min_value,
      a.max_value,
      a.first_value,
      a.last_value,
      a.first_ts,
      a.last_ts,
      now()
    FROM keys k
    LEFT JOIN LATERAL (
      SELECT
        count(r.id)::int                                   AS row_count,
        sum(r.value)::float8                               AS total,
        min(r.value)::float8                               AS min_value,
        max(r.value)::float8                               AS max_value,
        (array_agg(r.value ORDER BY r.ts ASC))[1]::float8   AS first_value,
        (array_agg(r.value ORDER BY r.ts DESC))[1]::float8  AS last_value,
        min(r.ts)                                          AS first_ts,
        max(r.ts)                                          AS last_ts
      FROM "Reading" r
      WHERE r."locationId" = k."locationId"
        AND r.variable = k.variable
        AND r.ts >= ${EPOCH_ORIGIN} + (k.bucket_ms * INTERVAL '1 millisecond')
        AND r.ts <  ${EPOCH_ORIGIN} + ((k.bucket_ms + ${BUCKET_MS}) * INTERVAL '1 millisecond')
    ) a ON TRUE
    WHERE a.row_count > 0
    ON CONFLICT ("locationId", variable, "bucketStart", "bucketMinutes") DO UPDATE SET
      "sum" = EXCLUDED."sum",
      "count" = EXCLUDED."count",
      "min" = EXCLUDED."min",
      "max" = EXCLUDED."max",
      "first" = EXCLUDED."first",
      "last" = EXCLUDED."last",
      "firstTs" = EXCLUDED."firstTs",
      "lastTs" = EXCLUDED."lastTs",
      "updatedAt" = now()
  `;
}

/** Sentencia ACTUAL: igual, mas `internalWh` para POWER. */
function newStatement(
  keys: ReadonlyArray<{ locationId: string; variable: Variable; bucketMs: number }>,
): Prisma.Sql {
  const sources = keysSource(keys);

  return Prisma.sql`
    WITH keys AS (
      SELECT * FROM ${sources}
    )
    INSERT INTO "ReadingRollup" (
      id, "locationId", variable, "bucketStart", "bucketMinutes",
      "sum", "count", "min", "max", "first", "last", "firstTs", "lastTs",
      "internalWh", "updatedAt"
    )
    SELECT
      ${rollupIdSql(Prisma.sql`k."locationId"`, Prisma.sql`k.variable`, Prisma.sql`k.bucket_ms`)},
      k."locationId",
      k.variable,
      ${EPOCH_ORIGIN} + (k.bucket_ms * INTERVAL '1 millisecond'),
      ${BUCKET_MINUTES},
      a.total,
      a.row_count,
      a.min_value,
      a.max_value,
      a.first_value,
      a.last_value,
      a.first_ts,
      a.last_ts,
      CASE
        WHEN k.variable = 'POWER'::"Variable" THEN (
          SELECT w.internal_wh
          FROM (${powerInternalWhRows(Prisma.sql`(
            SELECT
              k."locationId" AS location_id,
              k.variable AS variable,
              k.bucket_ms AS bucket_ms,
              r2.ts AS ts,
              r2.value AS value
            FROM "Reading" r2
            WHERE r2."locationId" = k."locationId"
              AND r2.variable = k.variable
              AND r2.ts >= ${EPOCH_ORIGIN} + (k.bucket_ms * INTERVAL '1 millisecond')
              AND r2.ts <  ${EPOCH_ORIGIN} + ((k.bucket_ms + ${BUCKET_MS}) * INTERVAL '1 millisecond')
          )`)}) w
        )
        ELSE NULL
      END,
      now()
    FROM keys k
    LEFT JOIN LATERAL (
      SELECT
        count(r.id)::int                                   AS row_count,
        sum(r.value)::float8                               AS total,
        min(r.value)::float8                               AS min_value,
        max(r.value)::float8                               AS max_value,
        (array_agg(r.value ORDER BY r.ts ASC))[1]::float8   AS first_value,
        (array_agg(r.value ORDER BY r.ts DESC))[1]::float8  AS last_value,
        min(r.ts)                                          AS first_ts,
        max(r.ts)                                          AS last_ts
      FROM "Reading" r
      WHERE r."locationId" = k."locationId"
        AND r.variable = k.variable
        AND r.ts >= ${EPOCH_ORIGIN} + (k.bucket_ms * INTERVAL '1 millisecond')
        AND r.ts <  ${EPOCH_ORIGIN} + ((k.bucket_ms + ${BUCKET_MS}) * INTERVAL '1 millisecond')
    ) a ON TRUE
    WHERE a.row_count > 0
    ON CONFLICT ("locationId", variable, "bucketStart", "bucketMinutes") DO UPDATE SET
      "sum" = EXCLUDED."sum",
      "count" = EXCLUDED."count",
      "min" = EXCLUDED."min",
      "max" = EXCLUDED."max",
      "first" = EXCLUDED."first",
      "last" = EXCLUDED."last",
      "firstTs" = EXCLUDED."firstTs",
      "lastTs" = EXCLUDED."lastTs",
      "internalWh" = EXCLUDED."internalWh",
      "updatedAt" = now()
  `;
}

async function measure(
  client: Prisma.TransactionClient,
  statement: Prisma.Sql,
  repeats: number,
): Promise<number[]> {
  const samples: number[] = [];

  for (let index = 0; index < repeats; index += 1) {
    const startedAt = performance.now();
    await client.$executeRaw(statement);
    samples.push(performance.now() - startedAt);
  }

  return samples;
}

/**
 * Sanity del camino REAL de ingesta (`recomputeBuckets`) dentro de la misma
 * transaccion abortada: comprueba que el UPSERT con `internalWh` funciona y que
 * el valor escrito coincide con el trapezoides calculado en JS sobre las
 * lecturas crudas del bucket POWER.
 */
async function verifyIngestPath(
  tx: Prisma.TransactionClient,
  rows: ReadonlyArray<KeyRow>,
): Promise<void> {
  const result = await recomputeBuckets(
    rows.map((row) => ({ locationId: row.locationId, variable: row.variable, ts: row.ts })),
    tx,
  );

  const powerRow = rows.find((row) => row.variable === 'POWER');
  if (!powerRow) throw new Error('El lote no incluye POWER');

  const bucketMs = bucketStartMs(powerRow.ts);
  const [rollup] = await tx.$queryRaw<{ internal_wh: number | null }[]>`
    SELECT rr."internalWh"::float8 AS internal_wh
    FROM "ReadingRollup" rr
    WHERE rr."locationId" = ${powerRow.locationId}
      AND rr.variable = 'POWER'
      AND rr."bucketMinutes" = ${BUCKET_MINUTES}
      AND rr."bucketStart" = ${naiveUtcFromEpochMs(bucketMs)}
  `;

  const series = await tx.$queryRaw<{ ts_ms: number; value: number }[]>`
    SELECT
      (extract(epoch from (r.ts - ${EPOCH_ORIGIN})) * 1000)::float8 AS ts_ms,
      round(avg(r.value)::numeric, 0)::float8 AS value
    FROM "Reading" r
    WHERE r."locationId" = ${powerRow.locationId}
      AND r.variable = 'POWER'
      AND r.ts >= ${naiveUtcFromEpochMs(bucketMs)}
      AND r.ts <  ${naiveUtcFromEpochMs(bucketMs + BUCKET_MS)}
    GROUP BY r.ts
    ORDER BY r.ts
  `;

  let expected = 0;
  for (let index = 1; index < series.length; index += 1) {
    expected +=
      ((series[index - 1].value + series[index].value) / 2) *
      ((series[index].ts_ms - series[index - 1].ts_ms) / 3_600_000);
  }

  const written = rollup?.internal_wh ?? null;
  const ok = written !== null && Math.abs(written - expected) < 1e-9;

  console.info('');
  console.info('Camino real de ingesta (recomputeBuckets) dentro de la transaccion:');
  console.info(`  claves                 : ${result.keys}, upserted ${result.upserted}`);
  console.info(`  internalWh escrito     : ${written === null ? 'NULL' : written.toFixed(6)}`);
  console.info(`  trapezoides en JS      : ${expected.toFixed(6)}`);
  console.info(`  coincide               : ${ok ? 'SI' : 'NO'}`);

  if (!ok)
    throw new Error('internalWh escrito por recomputeBuckets no coincide con el trapezoides');
}

async function main(): Promise<void> {
  // Lote realista: las 9 lecturas del ultimo lote del simulador (o del instante
  // indicado con BENCH_WRITE_AT).
  const anchor =
    AT === undefined || AT.trim() === ''
      ? Prisma.sql`(SELECT max(ts) FROM "Reading")`
      : Prisma.sql`(SELECT max(ts) FROM "Reading" WHERE ts <= ${new Date(
          Date.parse(AT),
        )} AT TIME ZONE 'UTC')`;

  const latest = await prisma.$queryRaw<KeyRow[]>`
    SELECT r."locationId" AS "locationId", r.variable AS variable, r.ts AS ts
    FROM "Reading" r
    WHERE r.ts = ${anchor}
    ORDER BY r."locationId", r.variable
    LIMIT 9
  `;

  if (latest.length === 0) throw new Error('No hay lecturas para construir el lote');

  const keys = affectedKeys(latest).map((key) => ({
    locationId: key.locationId,
    variable: key.variable,
    bucketMs: key.bucketMs,
  }));

  const bucketCounts = await prisma.$queryRaw<{ variable: string; rows: number }[]>`
    SELECT k.variable::text AS variable, (
      SELECT count(*)::int FROM "Reading" r
      WHERE r."locationId" = k."locationId" AND r.variable = k.variable
        AND r.ts >= ${naiveUtcFromEpochMs(bucketStartMs(latest[0].ts))}
        AND r.ts <  ${naiveUtcFromEpochMs(bucketStartMs(latest[0].ts) + BUCKET_MS)}
    ) AS rows
    FROM (SELECT * FROM ${keysSource(keys)}) k
    ORDER BY 1
  `;

  console.info('Lote de escritura (mismo lote para las dos versiones):');
  console.info(`  instante del lote      : ${latest[0].ts.toISOString()}`);
  console.info(`  claves                 : ${keys.length}`);
  console.info(`  variables              : ${keys.map((key) => key.variable).join(', ')}`);
  console.info(
    `  filas por bucket       : ${bucketCounts.map((row) => `${row.variable}=${row.rows}`).join(' ')}`,
  );
  console.info(`  repeticiones           : ${WARMUP} warmup + ${REPEATS} medidas por version`);

  const oldSql = oldStatement(keys);
  const newSql = newStatement(keys);

  let oldSamples: number[] = [];
  let newSamples: number[] = [];

  // Transaccion abortada a proposito: nada de esto se persiste.
  const rollback = new Error('rollback intencional del benchmark');

  try {
    await prisma.$transaction(
      async (tx) => {
        await verifyIngestPath(tx, latest);
        await measure(tx, oldSql, WARMUP);
        await measure(tx, newSql, WARMUP);
        oldSamples = await measure(tx, oldSql, REPEATS);
        newSamples = await measure(tx, newSql, REPEATS);
        throw rollback;
      },
      { timeout: 120_000, maxWait: 30_000 },
    );
  } catch (error) {
    if (error !== rollback) throw error;
  }

  const oldP50 = percentile(oldSamples, 0.5);
  const newP50 = percentile(newSamples, 0.5);
  const oldP95 = percentile(oldSamples, 0.95);
  const newP95 = percentile(newSamples, 0.95);

  console.info('');
  console.info('Costo de la sentencia de upsert (una sola por lote en ambas):');
  console.info(`  old p50                : ${oldP50.toFixed(3)} ms   p95 ${oldP95.toFixed(3)} ms`);
  console.info(`  new p50                : ${newP50.toFixed(3)} ms   p95 ${newP95.toFixed(3)} ms`);
  console.info(`  delta p50              : ${(newP50 - oldP50).toFixed(3)} ms`);
  console.info('');
  console.info('Transaccion abortada: no se persistio ninguna fila.');
}

main()
  .catch((error) => {
    console.error('Error en el benchmark de escritura del rollup:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
