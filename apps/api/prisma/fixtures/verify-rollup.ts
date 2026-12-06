import { Prisma } from '@prisma/client';
import { prisma } from '../../src/db';
import { BUCKET_MINUTES, BUCKET_MS } from '../../src/lib/rollup';

/**
 * Verificacion del rollup de `GET /api/summary` contra SQL crudo.
 *
 * Todo se comprueba con SQL sobre `"Reading"` y `"ReadingRollup"`: no se llama
 * al handler, no se levanta HTTP y no se escribe en la base. Tres invariantes:
 *
 *   1. `internalWh` de N buckets POWER aleatorios == trapezoides calculado a
 *      mano en Node sobre las lecturas crudas de ese bucket;
 *   2. `sum`/`count` de cada bucket del rollup == `sum`/`count` crudos del mismo
 *      rango, y no falta ningun bucket que si tenga filas crudas;
 *   3. la `energy.kwhToday` que se recompone desde el rollup (tramos internos +
 *      segmentos cruzados, ver `routes/summary/index.ts`) == la integral
 *      trapezoidal por TIMESTAMP EXACTO calculada de forma independiente en SQL.
 *
 * Un cuarto punto cubre la rama que solo se toma en zonas horarias con offset
 * no alineado a 15 min: desde un inicio arbitrario que NO cae en un limite de
 * bucket, se compone la integral con el tramo crudo del bucket de borde + los
 * buckets de rollup posteriores y se compara contra la integral cruda completa
 * de la misma ventana. Esa rama nunca se ejecuta en `America/Mexico_City`, asi
 * que sin este ejercicio quedaria sin probar.
 *
 * Uso:
 *   pnpm --filter @ciberlab/api exec dotenv -e ../../.env -- \
 *     tsx prisma/fixtures/verify-rollup.ts
 *
 * Opcional: VERIFY_SAMPLES (5) buckets POWER aleatorios para el punto 1.
 */

const SAMPLES = Number(process.env.VERIFY_SAMPLES ?? 5);
const DECIMALS = 0;

/** Origen epoch como timestamp naive: `extract(epoch ...)` no depende del TZ. */
const EPOCH_ORIGIN = Prisma.sql`TIMESTAMP '1970-01-01 00:00:00'`;

interface RawPoint {
  ts_ms: number;
  value: number;
}

interface SampledBucket {
  bucket_ms: number;
  location_id: string;
  internal_wh: number | null;
  rows: number;
  raw_rows: RawPoint[] | null;
}

interface ConsistencyRow {
  buckets: number;
  stale: number;
  count_mismatches: number;
  sum_mismatches: number;
  raw_buckets: number;
}

interface WhRow {
  wh: number;
}

/** Trapezoides a mano sobre los valores por timestamp ya redondeados. */
function handComputedWh(rows: ReadonlyArray<RawPoint>): number {
  const sorted = [...rows].sort((a, b) => a.ts_ms - b.ts_ms);
  let wh = 0;

  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    wh += ((previous.value + current.value) / 2) * ((current.ts_ms - previous.ts_ms) / 3_600_000);
  }

  return wh;
}

function kwh(wh: number): number {
  return Number((wh / 1000).toFixed(3));
}

/** Inicio de bucket alineado a epoch, igual que el lado lectura. */
function bucketStartMs(ts: Date): number {
  return Math.floor(ts.getTime() / BUCKET_MS) * BUCKET_MS;
}

/** 1. `internalWh` vs trapezoides a mano sobre las filas crudas del bucket. */
async function verifyInternalWh(): Promise<number> {
  const buckets = await prisma.$queryRaw<SampledBucket[]>`
    SELECT
      (extract(epoch from (rr."bucketStart" - ${EPOCH_ORIGIN})) * 1000)::float8 AS bucket_ms,
      rr."locationId" AS location_id,
      rr."internalWh"::float8 AS internal_wh,
      rr."count"::int AS rows,
      (
        SELECT json_agg(json_build_object('ts_ms', q.ts_ms, 'value', q.v) ORDER BY q.ts_ms)
        FROM (
          SELECT
            (extract(epoch from (r.ts - ${EPOCH_ORIGIN})) * 1000)::float8 AS ts_ms,
            round(avg(r.value)::numeric, ${DECIMALS}::int)::float8 AS v
          FROM "Reading" r
          WHERE r."locationId" = rr."locationId"
            AND r.variable = rr.variable
            AND r.ts >= rr."bucketStart"
            AND r.ts <  rr."bucketStart" + (${BUCKET_MINUTES}::int * INTERVAL '1 minute')
          GROUP BY r.ts
        ) q
      ) AS raw_rows
    FROM "ReadingRollup" rr
    WHERE rr.variable = 'POWER'
      AND rr."bucketMinutes" = ${BUCKET_MINUTES}
    ORDER BY random()
    LIMIT ${SAMPLES}
  `;

  console.info(`1. internalWh en ${buckets.length} buckets POWER aleatorios:`);

  let mismatches = 0;
  for (const bucket of buckets) {
    const expected = handComputedWh(bucket.raw_rows ?? []);
    const written = bucket.internal_wh;
    const delta = written === null ? Number.NaN : Math.abs(expected - written);
    const match = delta < 1e-9;
    if (!match) mismatches += 1;

    console.info(
      `  ${new Date(Number(bucket.bucket_ms)).toISOString()} ${bucket.location_id}` +
        `  rows=${bucket.rows}` +
        `  internalWh=${written === null ? 'NULL' : written.toFixed(6)}` +
        `  mano=${expected.toFixed(6)}  delta=${delta.toExponential(2)}  ${match ? 'OK' : 'MISMATCH'}`,
    );
  }

  console.info(`  mismatches: ${mismatches}`);
  return mismatches;
}

/** 2. `sum`/`count` del rollup vs crudo, y buckets de rollup faltantes. */
async function verifySumCount(since: Date): Promise<number> {
  const [row] = await prisma.$queryRaw<ConsistencyRow[]>`
    WITH compared AS (
      SELECT
        rr."count"::int AS rollup_count,
        rr."sum"::float8 AS rollup_sum,
        a.raw_count,
        a.raw_sum
      FROM "ReadingRollup" rr
      LEFT JOIN LATERAL (
        SELECT count(*)::int AS raw_count, sum(r.value)::float8 AS raw_sum
        FROM "Reading" r
        WHERE r."locationId" = rr."locationId"
          AND r.variable = rr.variable
          AND r.ts >= rr."bucketStart"
          AND r.ts <  rr."bucketStart" + (${BUCKET_MINUTES}::int * INTERVAL '1 minute')
      ) a ON TRUE
      WHERE rr."bucketMinutes" = ${BUCKET_MINUTES}
        AND rr."bucketStart" >= (${since} AT TIME ZONE 'UTC')
    ),
    raw AS (
      SELECT count(*)::int AS raw_buckets
      FROM (
        SELECT DISTINCT
          r."locationId",
          r.variable,
          date_bin(
            ${BUCKET_MINUTES}::int * INTERVAL '1 minute',
            r.ts,
            ${EPOCH_ORIGIN}
          ) AS bucket
        FROM "Reading" r
        WHERE r.ts >= (${since} AT TIME ZONE 'UTC')
      ) x
      -- Mismo filtro que el rollup: el bucket PARCIAL que contiene el borde
      -- (su inicio queda antes de la ventana) se cuenta en la comparacion por
      -- bucket, no en el conteo de buckets presentes.
      WHERE x.bucket >= (${since} AT TIME ZONE 'UTC')
    )
    SELECT
      count(*)::int AS buckets,
      count(*) FILTER (WHERE raw_count = 0)::int AS stale,
      count(*) FILTER (WHERE raw_count > 0 AND rollup_count <> raw_count)::int AS count_mismatches,
      count(*) FILTER (
        WHERE raw_count > 0 AND abs(rollup_sum - raw_sum) > 1e-9 * greatest(1, abs(raw_sum))
      )::int AS sum_mismatches,
      (SELECT raw_buckets FROM raw) AS raw_buckets
    FROM compared
  `;

  const buckets = row?.buckets ?? 0;
  const stale = row?.stale ?? 0;
  const countMismatches = row?.count_mismatches ?? 0;
  const sumMismatches = row?.sum_mismatches ?? 0;
  const rawBuckets = row?.raw_buckets ?? 0;
  const missing = Math.max(0, rawBuckets - (buckets - stale));

  console.info('2. sum/count por bucket (ultimas 24 h):');
  console.info(`  buckets de rollup      : ${buckets}`);
  console.info(`  buckets crudos         : ${rawBuckets}`);
  console.info(`  sin filas crudas       : ${stale}`);
  console.info(`  faltantes en el rollup : ${missing}`);
  console.info(`  mismatches de count    : ${countMismatches}`);
  console.info(`  mismatches de sum      : ${sumMismatches}`);

  return stale + countMismatches + sumMismatches + missing;
}

/**
 * Integral cruda por TIMESTAMP EXACTO, calculada en SQL: agrupa por `ts`,
 * redondea el promedio y suma los trapezoides entre instantes consecutivos.
 * `to` es opcional (sin cota superior, como la serie de energia real).
 */
async function rawWh(from: Date, to: Date | null): Promise<number> {
  const [row] = await prisma.$queryRaw<WhRow[]>`
    WITH series AS (
      SELECT
        r.ts,
        round(avg(r.value)::numeric, ${DECIMALS}::int)::float8 AS v
      FROM "Reading" r
      WHERE r.variable = 'POWER'
        AND r.ts >= (${from} AT TIME ZONE 'UTC')
        AND (${to}::timestamptz IS NULL OR r.ts < (${to}::timestamptz AT TIME ZONE 'UTC'))
      GROUP BY r.ts
    ),
    pairs AS (
      SELECT
        v,
        ts,
        lag(v) OVER (ORDER BY ts) AS prev_v,
        lag(ts) OVER (ORDER BY ts) AS prev_ts
      FROM series
    )
    SELECT coalesce(
      sum(((prev_v + v) / 2) * (extract(epoch from (ts - prev_ts)) / 3600.0)),
      0
    )::float8 AS wh
    FROM pairs
    WHERE prev_ts IS NOT NULL
  `;

  return row?.wh ?? 0;
}

/**
 * Integral recompuesta desde el rollup, en SQL: el tramo crudo del bucket de
 * borde (`[boundaryFrom, boundaryTo)`) mas los buckets de rollup desde
 * `bucketFrom`, uniendo cada bucket con el anterior no vacio.
 *
 * Es la MISMA composicion que hace `energyKwhFromBuckets` en
 * `routes/summary/index.ts`, pero escrita de forma independiente (ventana `lag`
 * sobre los buckets) para que la verificacion no reutilice el codigo bajo prueba.
 */
async function composedWh(input: {
  boundaryFrom: Date;
  boundaryTo: Date;
  bucketFrom: Date;
}): Promise<number> {
  const [row] = await prisma.$queryRaw<WhRow[]>`
    WITH boundary_points AS (
      SELECT
        r.ts,
        round(avg(r.value)::numeric, ${DECIMALS}::int)::float8 AS v
      FROM "Reading" r
      WHERE r.variable = 'POWER'
        AND r.ts >= (${input.boundaryFrom} AT TIME ZONE 'UTC')
        AND r.ts <  (${input.boundaryTo} AT TIME ZONE 'UTC')
      GROUP BY r.ts
    ),
    boundary_pairs AS (
      SELECT
        v,
        ts,
        lag(v) OVER (ORDER BY ts) AS prev_v,
        lag(ts) OVER (ORDER BY ts) AS prev_ts
      FROM boundary_points
    ),
    boundary AS (
      SELECT
        coalesce(
          sum(((prev_v + v) / 2) * (extract(epoch from (ts - prev_ts)) / 3600.0)),
          0
        )::float8 AS wh,
        (array_agg(v ORDER BY ts ASC))[1]::float8 AS first_value,
        (array_agg(v ORDER BY ts DESC))[1]::float8 AS last_value,
        min(ts) AS first_ts,
        max(ts) AS last_ts
      FROM boundary_pairs
    ),
    buckets AS (
      SELECT
        rr."bucketStart",
        coalesce(rr."internalWh", 0)::float8 AS internal_wh,
        round(rr."first"::numeric, ${DECIMALS}::int)::float8 AS first_value,
        round(rr."last"::numeric, ${DECIMALS}::int)::float8 AS last_value,
        rr."firstTs",
        rr."lastTs"
      FROM "ReadingRollup" rr
      WHERE rr.variable = 'POWER'
        AND rr."bucketMinutes" = ${BUCKET_MINUTES}
        AND rr."bucketStart" >= (${input.bucketFrom} AT TIME ZONE 'UTC')
      UNION ALL
      -- El tramo de borde es un bucket sintetico: su integral interna y sus
      -- extremos permiten recomponer el segmento cruzado contra el primer
      -- bucket de rollup, igual que energyKwhFromBuckets.
      SELECT
        ${input.boundaryFrom}::timestamptz AT TIME ZONE 'UTC' AS "bucketStart",
        b.wh AS internal_wh,
        b.first_value,
        b.last_value,
        b.first_ts AS "firstTs",
        b.last_ts AS "lastTs"
      FROM boundary b
      WHERE b.first_ts IS NOT NULL
    ),
    composed AS (
      SELECT
        b.*,
        lag(b.last_value) OVER (ORDER BY b."bucketStart") AS prev_last_value,
        lag(b."lastTs") OVER (ORDER BY b."bucketStart") AS prev_last_ts
      FROM buckets b
    )
    SELECT coalesce(sum(
      internal_wh + CASE
        WHEN prev_last_ts IS NULL THEN 0
        ELSE ((prev_last_value + first_value) / 2)
          * (extract(epoch from ("firstTs" - prev_last_ts)) / 3600.0)
      END
    ), 0)::float8 AS wh
    FROM composed
  `;

  return row?.wh ?? 0;
}

/** Numero de ubicaciones distintas con POWER (la composicion asume una sola). */
async function powerLocations(): Promise<number> {
  const [row] = await prisma.$queryRaw<{ count: number }[]>`
    SELECT count(DISTINCT r."locationId")::int AS count
    FROM "Reading" r
    WHERE r.variable = 'POWER'
  `;

  return row?.count ?? 0;
}

async function main(): Promise<void> {
  const now = new Date();
  const since = new Date(now.getTime() - 24 * 60 * 60_000);

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayStartMs = todayStart.getTime();
  const todayAligned = todayStartMs % BUCKET_MS === 0;

  // Bucket que monta la medianoche local: si la medianoche no esta alineada, el
  // rollup arranca en el bucket siguiente y el tramo crudo cubre el resto.
  const midnightBucketMs = bucketStartMs(todayStart);
  const powerFromMs = todayAligned ? todayStartMs : midnightBucketMs + BUCKET_MS;

  console.info(`now                : ${now.toISOString()}`);
  console.info(
    `medianoche local   : ${todayStart.toISOString()} (alineada: ${todayAligned ? 'si' : 'no'})`,
  );
  console.info(`POWER ubicaciones  : ${await powerLocations()}`);
  console.info('');

  const internalWhMismatches = await verifyInternalWh();

  const sumCountIssues = await verifySumCount(since);

  // 3. kwhToday: composicion desde el rollup vs integral cruda independiente.
  const rawToday = await rawWh(todayStart, null);
  const composedToday = await composedWh({
    boundaryFrom: todayStart,
    // Vacio cuando la medianoche cae en un limite de bucket: aporta 0.
    boundaryTo: todayAligned ? todayStart : new Date(powerFromMs),
    bucketFrom: new Date(powerFromMs),
  });

  const rawTodayText = kwh(rawToday).toFixed(3);
  const composedTodayText = kwh(composedToday).toFixed(3);
  const todayEqual = rawTodayText === composedTodayText;

  console.info('');
  console.info('3. energy.kwhToday (medianoche local, sin cota superior):');
  console.info(`  crudo (SQL)            : ${rawTodayText} kWh`);
  console.info(`  rollup compuesto (SQL) : ${composedTodayText} kWh`);
  console.info(`  coincide               : ${todayEqual ? 'SI' : 'NO'}`);

  // 4. Misma comparacion desde un inicio NO alineado a 15 min: ejercita el
  // tramo crudo del bucket de borde, que en esta zona horaria no se usa.
  // Un instante NO alineado e INTERIOR al ultimo bucket POWER con mas de una
  // lectura: el punto medio entre su primera y su ultima lectura garantiza
  // filas crudas antes y despues dentro del mismo bucket, que es exactamente lo
  // que ejercita el tramo de borde. Tomarlo de los datos evita depender de
  // huecos del fixture (un hueco dejaria el tramo vacio y la comparacion vacua).
  const [probe] = await prisma.$queryRaw<{ probe_ms: number | null }[]>`
    WITH target AS (
      SELECT max(rr."bucketStart") AS bucket_start
      FROM "ReadingRollup" rr
      WHERE rr.variable = 'POWER'
        AND rr."bucketMinutes" = ${BUCKET_MINUTES}
        AND rr."count" > 1
    )
    SELECT (
      extract(epoch from (
        (min(r.ts) + (max(r.ts) - min(r.ts)) / 2) - ${EPOCH_ORIGIN}
      )) * 1000
    )::float8 AS probe_ms
    FROM "Reading" r, target t
    WHERE r.variable = 'POWER'
      AND r.ts >= t.bucket_start
      AND r.ts <  t.bucket_start + (${BUCKET_MINUTES}::int * INTERVAL '1 minute')
  `;
  const probeMs = probe?.probe_ms ?? Number.NaN;
  const probeStart = new Date(probeMs);
  const probeBucketMs = bucketStartMs(probeStart);
  const probeBoundaryEnd = new Date(probeBucketMs + BUCKET_MS);

  // Sin filas en el tramo de borde la comparacion seria vacua (ambos lados
  // arrancarian en el mismo bucket), asi que se exige que el tramo exista.
  const [probeBoundary] = await prisma.$queryRaw<{ points: number }[]>`
    SELECT count(DISTINCT r.ts)::int AS points
    FROM "Reading" r
    WHERE r.variable = 'POWER'
      AND r.ts >= (${probeStart} AT TIME ZONE 'UTC')
      AND r.ts <  (${probeBoundaryEnd} AT TIME ZONE 'UTC')
  `;
  const probeBoundaryPoints = probeBoundary?.points ?? 0;

  const rawProbe = Number.isFinite(probeMs) ? await rawWh(probeStart, null) : Number.NaN;
  const composedProbe = Number.isFinite(probeMs)
    ? await composedWh({
        boundaryFrom: probeStart,
        boundaryTo: probeBoundaryEnd,
        bucketFrom: probeBoundaryEnd,
      })
    : Number.NaN;

  const rawProbeText = Number.isFinite(rawProbe) ? kwh(rawProbe).toFixed(3) : 'n/a';
  const composedProbeText = Number.isFinite(composedProbe) ? kwh(composedProbe).toFixed(3) : 'n/a';
  const probeEqual = rawProbeText === composedProbeText;

  console.info('');
  console.info(`4. inicio NO alineado a bucket (${probeStart.toISOString()}):`);
  console.info(`  instantes en el borde  : ${probeBoundaryPoints}`);
  console.info(`  crudo (SQL)            : ${rawProbeText} kWh`);
  console.info(`  borde + rollup (SQL)   : ${composedProbeText} kWh`);
  console.info(`  coincide               : ${probeEqual ? 'SI' : 'NO'}`);

  const ok =
    internalWhMismatches === 0 &&
    sumCountIssues === 0 &&
    todayEqual &&
    probeEqual &&
    probeBoundaryPoints > 0;

  console.info('');
  console.info(ok ? 'RESULTADO: OK' : 'RESULTADO: FALLO');
  if (!ok) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error('Error en la verificacion del rollup:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
