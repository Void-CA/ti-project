import { VARIABLE_META } from '@ciberlab/contracts';
import { Prisma, type PrismaClient, type Variable } from '@prisma/client';
import { prisma } from '../db';

/**
 * Rollup incremental de 15 minutos (lado escritura).
 *
 * Cada fila de `ReadingRollup` resume UN bucket de 15 minutos de UNA serie
 * (ubicacion, variable) y guarda `sum`, `count`, `min`, `max`, `first`, `last`,
 * los timestamps de `first`/`last` y —solo para POWER— `internalWh`, la
 * integral trapezoidal interna al bucket (ver `powerInternalWhRows`).
 *
 * Por que `internalWh` existe:
 *   `energy.kwhToday` es una integral sobre valores por TIMESTAMP EXACTO, y
 *   ninguna composicion de `sum`/`count`/`min`/`max` puede reconstruir la forma
 *   intra-bucket. Con `internalWh` (pares internos) + `first`/`last`/`firstTs`/
 *   `lastTs` (pares entre buckets contiguos) la integral total se recompone
 *   exacta sin leer la tabla cruda: es la unica razon por la que la lectura de
 *   `/api/summary` no materializa ~17k filas POWER en cada peticion.
 *
 * Por que `sum`/`count` y no `avg`:
 *   AVG no es aditivo, un promedio de promedios pondera mal los buckets
 *   incompletos. El lado lectura debe componer rangos como
 *   `sum(sum) / sum(count)`. Por la misma razon `OCCUPANCY` (que se define
 *   como la SUMA de los promedios por ubicacion) exige que el rollup este
 *   keyed por ubicacion y nunca pre-sumado entre ubicaciones.
 *
 * Por que se recalcula desde `"Reading"` en lugar de incrementar contadores:
 *   `POST /api/ingest` es idempotente por construccion
 *   (`createMany({ skipDuplicates: true })`), asi que un reintento del mismo
 *   lote no debe duplicar nada. Recalcular el bucket completo a partir de la
 *   tabla cruda hace que la operacion sea idempotente sin logica extra:
 *   llamarla dos veces con el mismo lote produce filas identicas.
 *
 * ---------------------------------------------------------------------------
 * TRAMPA DE ZONA HORARIA (misma que `routes/summary/index.ts`):
 * `ts` es `timestamp(3)` SIN zona horaria que guarda instantes UTC, y la
 * sesion de Postgres fija `TZ=America/Mexico_City`. Por eso:
 *   - `extract(epoch from <timestamp>)` interpreta el valor en la zona de la
 *     sesion y desplazaria cada bucket 6 h "de forma plausible";
 *   - `$queryRaw` liga un `Date` de JS como `timestamptz`, y comparar
 *     `ts >= $1::timestamptz` promueve la columna a timestamptz (otra vez 6 h).
 *
 * Aqui los limites se construyen con aritmetica naive pura sobre el origen
 * epoch, sin pasar nunca por la zona de la sesion:
 *
 *   TIMESTAMP '1970-01-01 00:00:00' + (<epoch_ms>::float8 * INTERVAL '1 millisecond')
 *
 * `<epoch_ms>` viene de `Math.floor(ts.getTime() / 900000) * 900000`, es decir
 * del mismo redondeo a epoch que usa el lado JS. `timestamp + interval` es un
 * timestamp naive, asi que la comparacion es aritmetica pura y el bucket
 * calculado en SQL coincide bit a bit con el de JS.
 * ---------------------------------------------------------------------------
 */

/** Tamano del bucket en minutos. Debe coincidir con el lado lectura. */
export const BUCKET_MINUTES = 15;
/** Tamano del bucket en milisegundos. */
export const BUCKET_MS = BUCKET_MINUTES * 60_000;

/** Origen epoch como timestamp naive; compartido con el script de rebuild. */
export const EPOCH_ORIGIN = Prisma.sql`TIMESTAMP '1970-01-01 00:00:00'`;

/**
 * Decimales con los que se integra la energia.
 *
 * `energy.kwhToday` es `integrateKwh(aggregatePoints(rows, 'POWER', null))`:
 * agrupa por timestamp EXACTO, promedia, redondea con
 * `VARIABLE_META.POWER.decimals` y recien entonces integra. La integral se
 * calcula sobre esos valores redondeados, asi que el rollup tiene que
 * redondear ANTES de integrar (no despues) para poder sumar segmentos.
 */
export const POWER_DECIMALS = VARIABLE_META.POWER.decimals;

/** Identifica la serie y el bucket que hay que recalcular. */
export interface RollupInput {
  locationId: string;
  variable: Variable;
  ts: Date;
}

export interface RollupKey {
  locationId: string;
  variable: Variable;
  /** Inicio del bucket en milisegundos epoch (alineado a `BUCKET_MS`). */
  bucketMs: number;
}

/**
 * Serie de tramos trapezoidales por bucket, a partir de lecturas crudas.
 *
 * `source` es una relacion (subconsulta o CTE) con columnas
 * `(location_id, variable, bucket_ms, ts, value)`; la sentencia devuelve una
 * fila por `(location_id, variable, bucket_ms, ts)` con `v` (el valor
 * redondeado de ese instante) y `wh` (el tramo trapezoidal contra el instante
 * anterior del mismo bucket, NULL para el primero).
 *
 * Definicion unica compartida por el camino de ingesta (`recomputeBuckets`), el
 * rebuild (`prisma/fixtures/rebuild-rollup.ts`) y el resto crudo del bucket de
 * medianoche en `routes/summary/index.ts`: si la formula viviera duplicada, alguna
 * de las rutas quedaria desincronizada sin aviso.
 *
 * Formula (identica a `integrateKwh`, en watt-hora porque el tiempo va en horas):
 *
 *   1. serie por timestamp EXACTO dentro del bucket: `v = round(avg(value), 0)`
 *      (`round(...::numeric)` redondea mitades hacia afuera, como
 *      `Number(x.toFixed(0))` de JS; `round(float8)` redondearia a par,
 *      que no es lo mismo);
 *   2. pares consecutivos via `lag` ordenado por `ts` dentro del bucket:
 *      `((v_prev + v) / 2) * (epoch(v) - epoch(v_prev)) / 3600`;
 *   3. la suma la hace el consumidor. Un bucket con un solo timestamp no tiene
 *      pares internos y aporta 0 (no NULL): la fila existe y su integral
 *      interna es cero.
 *
 * `epoch(...)` se obtiene de `ts - TIMESTAMP '1970-01-01'` (un INTERVALO), no
 * de `extract(epoch from ts)` directo, que interpretaria el valor en la zona
 * de la sesion (`TZ=America/Mexico_City`) y correria todo 6 h.
 */
export function powerTrapezoidPairs(source: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`
    SELECT
      g.location_id,
      g.variable,
      g.bucket_ms,
      g.ts,
      g.v,
      ((lag(g.v) OVER w + g.v) / 2)
        * (extract(epoch from (g.ts - lag(g.ts) OVER w)) / 3600.0) AS wh
    FROM (
      SELECT
        s.location_id,
        s.variable,
        s.bucket_ms,
        s.ts,
        round(avg(s.value)::numeric, ${POWER_DECIMALS}::int)::float8 AS v
      FROM ${source} s
      GROUP BY s.location_id, s.variable, s.bucket_ms, s.ts
    ) g
    WINDOW w AS (PARTITION BY g.location_id, g.variable, g.bucket_ms ORDER BY g.ts)
  `;
}

/**
 * Suma de los tramos internos por bucket: `sum(internalWh)` por
 * `(location_id, variable, bucket_ms)`. Es la forma que consumen la ingesta y
 * el rebuild; el lado lectura recompone los segmentos cruzados por su cuenta.
 */
export function powerInternalWhRows(source: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`
    SELECT
      p.location_id,
      p.variable,
      p.bucket_ms,
      coalesce(sum(p.wh), 0)::float8 AS internal_wh
    FROM (${powerTrapezoidPairs(source)}) p
    GROUP BY p.location_id, p.variable, p.bucket_ms
  `;
}

/**
 * Inicio de bucket alineado a epoch, identico al que usa el lado JS:
 * `Math.floor(ts.getTime() / bucketMs) * bucketMs`.
 */
export function bucketStartMs(ts: Date): number {
  return Math.floor(ts.getTime() / BUCKET_MS) * BUCKET_MS;
}

/**
 * Timestamp naive (UTC) equivalente a un epoch en milisegundos.
 *
 * Se usa `::float8 * INTERVAL '1 millisecond'` en vez de cualquier conversion
 * con zona horaria: el resultado no depende de `TimeZone` de la sesion.
 */
export function naiveUtcFromEpochMs(epochMs: number): Prisma.Sql {
  return Prisma.sql`(${EPOCH_ORIGIN} + (${epochMs}::float8 * INTERVAL '1 millisecond'))`;
}

/** Limites naive `[fromMs, fromMs + BUCKET_MS)` para una columna de bucket. */
function bucketRange(expression: Prisma.Sql): { from: Prisma.Sql; to: Prisma.Sql } {
  return {
    from: Prisma.sql`${EPOCH_ORIGIN} + (${expression} * INTERVAL '1 millisecond')`,
    to: Prisma.sql`${EPOCH_ORIGIN} + ((${expression} + ${BUCKET_MS}) * INTERVAL '1 millisecond')`,
  };
}

/**
 * `id` de la fila de rollup. `ReadingRollup.id` usa `@default(cuid())`, que es
 * un default del cliente Prisma (no existe en la base), asi que un INSERT con
 * SQL crudo tiene que aportarlo. Se deriva de la clave natural para que el
 * rebuild sea reproducible: mismo bucket -> mismo id.
 */
export function rollupIdSql(
  locationId: Prisma.Sql,
  variable: Prisma.Sql,
  bucketMs: Prisma.Sql,
): Prisma.Sql {
  return Prisma.sql`'rl_' || md5(
    ${locationId} || ':' || ${variable}::text || ':' ||
    ${bucketMs}::bigint::text || ':' || ${BUCKET_MINUTES}::text
  )`;
}

/**
 * Conjunto de buckets afectados por un lote de lecturas, deduplicado.
 * Un lote de 9 lecturas toca como maximo 9 buckets, normalmente 1-3.
 */
export function affectedKeys(inputs: ReadonlyArray<RollupInput>): RollupKey[] {
  const seen = new Map<string, RollupKey>();

  for (const input of inputs) {
    const timestamp = input.ts.getTime();
    if (Number.isNaN(timestamp)) continue;

    const bucketMs = bucketStartMs(input.ts);
    const id = `${input.locationId}|${input.variable}|${bucketMs}`;
    if (seen.has(id)) continue;

    seen.set(id, { locationId: input.locationId, variable: input.variable, bucketMs });
  }

  return [...seen.values()];
}

/**
 * Fuente de claves como tres arrays: la sentencia tiene la misma forma sin
 * importar cuantas claves traiga el lote (plan estable y barato de calcular).
 */
function keysSource(keys: ReadonlyArray<RollupKey>): Prisma.Sql {
  return Prisma.sql`unnest(
    ${keys.map((key) => key.locationId)}::text[],
    ${keys.map((key) => key.variable)}::"Variable"[],
    ${keys.map((key) => key.bucketMs)}::float8[]
  ) AS k("locationId", variable, bucket_ms)`;
}

/** Solo lo que este modulo necesita del cliente Prisma. */
type RawClient = Pick<PrismaClient, '$executeRaw'>;

/**
 * Recalcula los buckets afectados por `inputs` a partir de la tabla cruda
 * `"Reading"`.
 *
 * Se emite una sentencia parametrizada de upsert sin importar cuantos buckets
 * se toquen (una por lote, no una por bucket), mas una limpieza opcional:
 *
 *  1. `INSERT ... SELECT ... ON CONFLICT ... DO UPDATE`: agrega cada bucket en
 *     SQL y hace upsert. Toca solo los buckets del lote gracias al indice
 *     unico `(locationId, variable, ts)` de `"Reading"`.
 *  2. `DELETE ... WHERE NOT EXISTS (...)`: borra la fila de rollup de los
 *     buckets que se quedaron sin filas crudas (p. ej. tras un borrado). Solo
 *     se ejecuta si el upsert no escribio todas las claves.
 *
 * Ambas son idempotentes: el estado final depende solo de `"Reading"`.
 */
export async function recomputeBuckets(
  inputs: ReadonlyArray<RollupInput>,
  client: RawClient = prisma,
): Promise<{ keys: number; upserted: number; deleted: number }> {
  const keys = affectedKeys(inputs);
  if (keys.length === 0) return { keys: 0, upserted: 0, deleted: 0 };

  const sources = keysSource(keys);
  const bucketFrom = bucketRange(Prisma.sql`k.bucket_ms`);
  const bucketTo = bucketFrom.to;

  // Serie cruda del bucket, ya etiquetada con la clave. Es la entrada de
  // `powerInternalWhRows`; solo se evalua para claves POWER (ver el CASE del
  // SELECT), asi que las 8 claves no-POWER de un lote no pagan nada.
  const powerSource = Prisma.sql`(
    SELECT
      k."locationId" AS location_id,
      k.variable AS variable,
      k.bucket_ms AS bucket_ms,
      r2.ts AS ts,
      r2.value AS value
    FROM "Reading" r2
    WHERE r2."locationId" = k."locationId"
      AND r2.variable = k.variable
      AND r2.ts >= ${bucketFrom.from}
      AND r2.ts <  ${bucketTo}
  )`;

  const upserted = await client.$executeRaw`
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
      -- CASE (no un segundo LATERAL): la subconsulta correlacionada de la
      -- integral solo se evalua en la rama elegida, asi que sigue siendo UNA
      -- sentencia y las claves no-POWER conservan su costo.
      CASE
        WHEN k.variable = 'POWER'::"Variable" THEN (
          SELECT w.internal_wh
          FROM (${powerInternalWhRows(powerSource)}) w
        )
        ELSE NULL
      END,
      now()
    FROM keys k
    -- LATERAL a proposito: si el rango de ts se expresa como condicion de
    -- JOIN, el planner no puede usarlo como condicion de indice y cae a un
    -- Seq Scan de "Reading" completo (medido: 35 ms por lote, el presupuesto
    -- entero de ingesta). Como subconsulta lateral correlacionada el rango es
    -- constante en cada iteracion y se usa el indice unico
    -- (locationId, variable, ts) (medido: 0.5 ms para 9 buckets).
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
        AND r.ts >= ${bucketFrom.from}
        AND r.ts <  ${bucketFrom.to}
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

  // El upsert escribe como maximo una fila por clave. Si escribio todas, ningun
  // bucket se quedo vacio y la limpieza no puede borrar nada: se evita el
  // segundo round trip en el camino caliente de la ingesta.
  let deleted = 0;
  if (upserted < keys.length) {
    deleted = await client.$executeRaw`
      DELETE FROM "ReadingRollup" rr
      USING (SELECT * FROM ${sources}) k
      WHERE rr."locationId" = k."locationId"
        AND rr.variable = k.variable
        AND rr."bucketMinutes" = ${BUCKET_MINUTES}
        AND rr."bucketStart" = ${EPOCH_ORIGIN} + (k.bucket_ms * INTERVAL '1 millisecond')
        AND NOT EXISTS (
          SELECT 1
          FROM "Reading" r
          WHERE r."locationId" = k."locationId"
            AND r.variable = k.variable
            AND r.ts >= ${bucketFrom.from}
            AND r.ts <  ${bucketFrom.to}
        )
    `;
  }

  return { keys: keys.length, upserted, deleted };
}
