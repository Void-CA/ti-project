import { Prisma, type PrismaClient } from '@prisma/client';
import {
  VARIABLE_META,
  type ReadingPoint,
  type SummaryResponse,
  type ThresholdDto,
  type Variable,
  type VariableSummary,
} from '@ciberlab/contracts';
import { prisma } from '../../db';
import { env } from '../../env';
import { pointStats, startOfLocalDay, statusForValue, trendPercent } from '../../lib/metrics';
import {
  BUCKET_MINUTES,
  BUCKET_MS,
  EPOCH_ORIGIN,
  bucketStartMs,
  naiveUtcFromEpochMs,
  powerTrapezoidPairs,
} from '../../lib/rollup';
import { worstStatus, type ScheduleWindow, type ThresholdLike } from '../../lib/rules';
import { serializeThreshold } from '../../lib/serializers';

/**
 * GET /api/summary, servido desde el rollup de 15 min `ReadingRollup`.
 *
 * Leer la ventana cruda obliga a materializar ~158k filas de `"Reading"` para
 * producir 4 series de 15 min, 4 valores "actuales", un ultimo valor por
 * ubicacion y `max(ts)`. Todo eso ya esta resumido en `ReadingRollup` (una fila
 * por bucket de 15 min y serie ubicacion+variable), asi que este handler lee:
 *
 *   1. las filas de rollup de los buckets INTERIORES a la ventana (~882),
 *   2. el bucket de BORDE re-agregado desde `"Reading"` (escanea ~1.1k filas
 *      de <= 15 min y devuelve 9, ver "borde de ventana"),
 *   3. las filas de rollup POWER desde la medianoche local (~97) para la
 *      integral de energia (ver "energia sin filas crudas").
 *
 * Composicion de valores:
 *   - serie, variable distinta de OCCUPANCY: `sum(sum) / sum(count)` de todas
 *     las filas del bucket; como `count` es el numero de lecturas y `sum` su
 *     suma, equivale al promedio plano de todas las lecturas del bucket;
 *   - serie, OCCUPANCY: suma, sobre ubicaciones, de `sum/count` de cada
 *     ubicacion (el promedio por ubicacion se calcula y recien entonces se
 *     suma entre ubicaciones);
 *   - redondeo con `VARIABLE_META[variable].decimals` ANTES de construir el
 *     `ReadingPoint`, igual que `aggregatePoints`;
 *   - "actual" global: filas de la variable en su `lastTs` maximo (OCCUPANCY
 *     suma los `last`, el resto promedia);
 *   - "actual" por ubicacion: `last` de su bucket mas reciente (dentro de una
 *     ubicacion y variable hay como mucho UNA fila por `ts` por el indice
 *     unico `(locationId, variable, ts)`, asi que el promedio sobre las filas
 *     empatadas es ese unico valor);
 *   - `lastReadingAt` = `max(lastTs)` de la ventana;
 *   - min/max/avg y tendencia derivados de la serie con `pointStats` y
 *     `trendPercent`; estado con `statusForValue`/`worstStatus`;
 *   - umbrales, horarios, ubicaciones, `alert.count`, tarifa y moneda.
 *
 * ---------------------------------------------------------------------------
 * BORDE DE VENTANA (por que hace falta una consulta cruda)
 * Los buckets se arman con `Math.floor(ts / 900000) * 900000` sobre las filas
 * que ya se filtraron por `ts >= since`. El bucket mas viejo de la ventana
 * suele estar INCOMPLETO: solo aporta las filas de `[since, bucketEnd)`, aunque
 * su clave sea el inicio del bucket (que queda antes de `since`).
 *
 * La fila de rollup de ese bucket, en cambio, resume el bucket COMPLETO
 * (incluye filas anteriores a `since`), porque el rollup no conoce la ventana.
 * Usarla tal cual cambiaria el primer punto de la serie y, con el, `min24h`,
 * `avg24h` y `trend`.
 *
 * Regla aplicada: el bucket que contiene `since` se EXCLUYE del camino de
 * rollup (`bucketStart >= bucketDeBorde + 15 min`) y se re-agrega desde
 * `"Reading"` restringido a `ts >= since`. Asi:
 *   - no se descarta informacion de la ventana (las filas de
 *     `[since, bucketEnd)` si cuentan, como las contaria una lectura cruda), y
 *   - no se contamina con filas previas al borde.
 * El costo es una sola consulta acotada a <= 15 min de lecturas.
 *
 * Ademas, por construccion, toda fila de rollup que sobrevive tiene
 * `firstTs >= bucketStart >= since`; se agrega la condicion explicita
 * `firstTs >= since` como guarda barata: una fila de rollup cuyo `firstTs`
 * cae fuera de la ventana se descarta en vez de aportar un valor viejo.
 *
 * INVARIANTE DE FRESCURA (no se puede verificar en tiempo de lectura):
 * `ReadingRollup` es una tabla derivada que solo mantiene
 * `lib/rollup.ts#recomputeBuckets`, invocado por `POST /api/ingest` DESPUES
 * del `createMany`. Si las filas de `"Reading"` se insertan, borran o
 * modifican por fuera de ese camino (SQL manual, seeds, `prisma db push` con
 * datos vivos), el rollup queda obsoleto y este handler respondera con los
 * valores viejos mientras la tabla cruda ya tiene los reales. La diferencia es
 * silenciosa: no hay marca de version. Es el precio de no tocar la tabla
 * cruda en lectura y se documenta aqui en vez de maquillarse. Cualquier
 * escritura fuera de `ingest` debe ir seguida de `pnpm perf:rollup-rebuild`.
 *
 * ---------------------------------------------------------------------------
 * ENERGIA SIN FILAS CRUDAS (por que `internalWh` + `first`/`last`/`firstTs`/`lastTs`)
 * `energy.kwhToday` es la integral trapezoidal sobre el valor de POWER por
 * TIMESTAMP EXACTO (bucket `null`), promediado y redondeado a 0 decimales antes
 * de integrar. Un rollup de 15 min no guarda la forma intra-bucket, y promediar
 * promedios de bucket cambia la curva: sin `internalWh` habria que leer ~17k
 * filas crudas desde la medianoche local en cada peticion.
 *
 * La integral es ADITIVA sobre pares consecutivos de la serie redondeada, y
 * cada par consecutivo cae en uno de dos casos:
 *
 *   (a) ambos timestamps en el MISMO bucket  -> lo sumariza `internalWh`
 *       (columna del rollup, calculada en `lib/rollup.ts`);
 *   (b) timestamps en buckets DISTINTOS y contiguos -> el segmento se
 *       recomputa con las columnas que el rollup ya tenia:
 *         ((last(b_i) + first(b_{i+1})) / 2) * (firstTs(b_{i+1}) - lastTs(b_i)) / 3.6e6
 *
 * `internalWh` y `first`/`last` son valores CRUDOS: se redondean aqui con
 * `VARIABLE_META.POWER.decimals` antes de operar, igual que `aggregatePoints`
 * (redondear el resultado y no los operandos daria otra integral).
 *
 * Entonces `total = sum internalWh + sum crossSegment` es exacto, siempre que
 * se recorran solo buckets NO vacios en orden de `bucketStart` (los vacios no
 * existen como fila y su segmento cruzado se reconstruye entre los vecinos
 * reales). El unico resto crudo es el bucket que MONTA la medianoche local
 * cuando `startOfLocalDay` no cae en un limite de bucket (ver abajo).
 *
 * LIMITE CONOCIDO (una sola ubicacion con POWER): `internalWh` se acumula por
 * ubicacion, mientras que la serie de energia promedia POWER entre ubicaciones
 * en cada timestamp. Con una sola ubicacion con POWER (el caso del laboratorio:
 * `LAB`) ambas cosas coinciden; con dos o mas, esta composicion dejaria de ser
 * exacta. Se documenta en vez de esconderse.
 *
 * ---------------------------------------------------------------------------
 * MEDIANOCHE LOCAL Y LIMITE DE BUCKET
 * La serie de energia empieza en `startOfLocalDay(now)` y NO tiene cota
 * superior (solo se filtra `ts >= medianoche`, asi que las filas mas nuevas
 * que `now` tambien cuentan). El ultimo bucket del rollup ya contiene esas
 * filas porque la ingesta recalcula el bucket completo en cada lote.
 *
 * Con la zona del servidor (`America/Mexico_City`, offset de horas enteras) la
 * medianoche local SIEMPRE cae en un limite de bucket de 15 min, asi que el
 * bucket que la contiene es un bucket completo de la ventana y se usa tal cual:
 * el resto crudo es CERO filas. Si la zona tuviera offset no alineado (media
 * hora o DST), el bucket que monta la medianoche se recompone desde `"Reading"`
 * restringido a `ts >= medianoche` (~180 filas escaneadas, 1 fila devuelta).
 *
 * ---------------------------------------------------------------------------
 * TRAMPAS DE ZONA HORARIA:
 * `ts`, `bucketStart`, `firstTs` y `lastTs` son `timestamp(3)` SIN zona
 * horaria que guardan instantes UTC, y la sesion de Postgres fija
 * `TZ=America/Mexico_City`. Por eso:
 *   - los `Date` de JS se ligan como `timestamptz`; compararlos con una
 *     columna `timestamp` promueve la columna a timestamptz (6 h de corrimiento
 *     plausible). Aqui todo limite pasa por `naiveUtc()`, que es
 *     `($1 AT TIME ZONE 'UTC')`;
 *   - `extract(epoch from <timestamp>)` interpreta el valor en la zona de la
 *     sesion. Aqui el epoch se obtiene de un INTERVALO
 *     (`expr - TIMESTAMP '1970-01-01 00:00:00'`), inmune a la sesion.
 * ---------------------------------------------------------------------------
 */

/** Columnas que el lado lectura necesita de una fila de bucket. */
interface BucketRow {
  variable: string;
  locationId: string;
  bucket_ms: number;
  total: number;
  row_count: number;
  last_value: number;
  last_ts_ms: number;
}

/**
 * Fila de rollup POWER con lo que hace falta para recomponer la integral:
 * el tramo interno al bucket y los extremos (valor + instante) que lo unen con
 * el bucket contiguo.
 */
interface PowerBucketRow {
  bucket_ms: number;
  internal_wh: number | null;
  first_value: number;
  last_value: number;
  first_ts_ms: number;
  last_ts_ms: number;
}

/** `Date` de JS -> naive UTC, para comparar con columnas `timestamp`. */
function naiveUtc(date: Date): Prisma.Sql {
  return Prisma.sql`(${date} AT TIME ZONE 'UTC')`;
}

/**
 * Milisegundos epoch de una expresion `timestamp` naive. Resta el origen epoch
 * como naive y extrae el epoch del INTERVALO resultante: no depende de la zona
 * horaria de la sesion.
 */
function epochMs(expression: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`(extract(epoch from (${expression} - ${EPOCH_ORIGIN})) * 1000)::float8`;
}

function rounded(value: number, variable: Variable): number {
  // Mismo redondeo que lib/metrics.ts (VARIABLE_META.decimals).
  return Number(value.toFixed(VARIABLE_META[variable].decimals));
}

/**
 * Buckets interiores a la ventana. `fromMs` es el inicio del primer bucket
 * completo dentro de la ventana (borde + 15 min); el bucket de borde se
 * re-agrega desde `"Reading"` porque su fila de rollup incluye filas previas a
 * `since`.
 */
function rollupRows(client: PrismaClient, fromMs: number, since: Date): Promise<BucketRow[]> {
  const from = naiveUtcFromEpochMs(fromMs);
  const sinceNaive = naiveUtc(since);

  return client.$queryRaw<BucketRow[]>`
    SELECT
      rr.variable::text AS variable,
      rr."locationId" AS "locationId",
      ${epochMs(Prisma.sql`rr."bucketStart"`)} AS bucket_ms,
      rr."sum"::float8 AS total,
      rr."count"::int AS row_count,
      rr."last"::float8 AS last_value,
      ${epochMs(Prisma.sql`rr."lastTs"`)} AS last_ts_ms
    FROM "ReadingRollup" rr
    WHERE rr."bucketMinutes" = ${BUCKET_MINUTES}
      AND rr."bucketStart" >= ${from}
      -- Guarda de ventana: una fila de rollup cuyo primer instante cae antes
      -- del borde no puede aportar un valor de la ventana.
      AND rr."firstTs" >= ${sinceNaive}
    ORDER BY rr.variable, rr."bucketStart", rr."locationId"
  `;
}

/**
 * Bucket de borde re-agregado desde la tabla cruda, restringido a la ventana.
 * Devuelve las mismas columnas que `rollupRows` (sin `bucketStart` ni
 * `first*`, que el lado lectura no necesita) para que ambos conjuntos se
 * procesen con el mismo codigo.
 */
function boundaryRows(
  client: PrismaClient,
  since: Date,
  untilMs: number,
): Promise<Omit<BucketRow, 'bucket_ms'>[]> {
  const sinceNaive = naiveUtc(since);
  const until = naiveUtcFromEpochMs(untilMs);

  return client.$queryRaw<Omit<BucketRow, 'bucket_ms'>[]>`
    SELECT
      r.variable::text AS variable,
      r."locationId" AS "locationId",
      sum(r.value)::float8 AS total,
      count(*)::int AS row_count,
      (array_agg(r.value ORDER BY r.ts DESC))[1]::float8 AS last_value,
      ${epochMs(Prisma.sql`max(r.ts)`)} AS last_ts_ms
    FROM "Reading" r
    WHERE r.ts >= ${sinceNaive}
      AND r.ts <  ${until}
    GROUP BY r.variable, r."locationId"
    ORDER BY r.variable, r."locationId"
  `;
}

/**
 * Buckets POWER del rollup desde `fromMs` (inclusive), en orden de bucket.
 *
 * Es el reemplazo de la lectura cruda: una fila por bucket de 15 min, con
 * `internalWh` y los extremos necesarios para los segmentos cruzados.
 */
function powerRollupRows(client: PrismaClient, fromMs: number): Promise<PowerBucketRow[]> {
  return client.$queryRaw<PowerBucketRow[]>`
    SELECT
      ${epochMs(Prisma.sql`rr."bucketStart"`)} AS bucket_ms,
      rr."internalWh"::float8 AS internal_wh,
      rr."first"::float8 AS first_value,
      rr."last"::float8 AS last_value,
      ${epochMs(Prisma.sql`rr."firstTs"`)} AS first_ts_ms,
      ${epochMs(Prisma.sql`rr."lastTs"`)} AS last_ts_ms
    FROM "ReadingRollup" rr
    WHERE rr.variable = 'POWER'
      AND rr."bucketMinutes" = ${BUCKET_MINUTES}
      AND rr."bucketStart" >= ${naiveUtcFromEpochMs(fromMs)}
    ORDER BY rr."bucketStart"
  `;
}

/**
 * Tramo de energia del bucket que MONTA la medianoche local, recompuesto desde
 * la tabla cruda y restringido a `ts >= medianoche`.
 *
 * Solo se usa cuando `startOfLocalDay(now)` no cae en un limite de bucket (zona
 * con offset no alineado a 15 min): en ese caso el bucket que contiene la
 * medianoche incluye filas previas, que la integral NO cuenta, y su
 * `internalWh` no sirve. Devuelve como maximo UNA fila con el mismo contrato
 * que `powerRollupRows` para poder anteponerla a la lista sin codigo especial.
 *
 * La integral reusa `powerTrapezoidPairs` (la MISMA definicion de
 * `lib/rollup.ts`), asi que este camino no puede desincronizarse del rollup;
 * el agrupado es por ubicacion y luego se suma, igual que la composicion de
 * buckets (ver "LIMITE CONOCIDO" arriba).
 */
function powerBoundaryRow(
  client: PrismaClient,
  todayStart: Date,
  bucketMs: number,
  bucketEndMs: number,
): Promise<PowerBucketRow[]> {
  const source = Prisma.sql`(
    SELECT
      r."locationId" AS location_id,
      r.variable AS variable,
      ${bucketMs}::float8 AS bucket_ms,
      r.ts AS ts,
      r.value AS value
    FROM "Reading" r
    WHERE r.variable = 'POWER'
      AND r.ts >= ${naiveUtc(todayStart)}
      AND r.ts <  ${naiveUtcFromEpochMs(bucketEndMs)}
  )`;

  return client.$queryRaw<PowerBucketRow[]>`
    WITH pairs AS (
      ${powerTrapezoidPairs(source)}
    )
    SELECT
      ${bucketMs}::float8 AS bucket_ms,
      coalesce(sum(p.wh), 0)::float8 AS internal_wh,
      ${epochMs(Prisma.sql`min(p.ts)`)} AS first_ts_ms,
      ${epochMs(Prisma.sql`max(p.ts)`)} AS last_ts_ms,
      (array_agg(p.v ORDER BY p.ts ASC))[1]::float8 AS first_value,
      (array_agg(p.v ORDER BY p.ts DESC))[1]::float8 AS last_value
    FROM pairs p
    HAVING count(*) > 0
  `;
}

/** Milisegundos de una hora: la integral trabaja en horas. */
const HOUR_MS = 3_600_000;

/**
 * `energy.kwhToday` recompuesto desde buckets POWER, exacto y sin filas crudas.
 *
 * `sum(internalWh)` cubre los pares consecutivos dentro de un mismo bucket y el
 * segmento cruzado cubre el par que une dos buckets contiguos no vacios:
 *
 *   ((round(last_i) + round(first_{i+1})) / 2) * (firstTs_{i+1} - lastTs_i) / 3.6e6
 *
 * `first`/`last` son valores CRUDOS: se redondean aqui, igual que
 * `aggregatePoints` redondea cada punto antes de integrar. Formato de salida
 * identico a `integrateKwh`: `Number((wattHours / 1000).toFixed(3))`.
 *
 * Los buckets deben venir ordenados por `bucketStart` (los vacios no existen
 * como fila, y entre dos vecinos reales el segmento cruzado se reconstruye
 * solo). Con cero o un bucket la composicion coincide con la lectura cruda:
 * `internalWh` de un bucket sin pares es 0 y, si es > 0, es porque la serie
 * cruda tambien tiene >= 2 puntos.
 */
function energyKwhFromBuckets(buckets: ReadonlyArray<PowerBucketRow>): number {
  let wattHours = 0;
  let previous: PowerBucketRow | null = null;

  for (const bucket of buckets) {
    wattHours += bucket.internal_wh ?? 0;

    if (previous) {
      const lastValue = rounded(previous.last_value, 'POWER');
      const firstValue = rounded(bucket.first_value, 'POWER');
      wattHours +=
        ((lastValue + firstValue) / 2) * ((bucket.first_ts_ms - previous.last_ts_ms) / HOUR_MS);
    }

    previous = bucket;
  }

  return Number((wattHours / 1000).toFixed(3));
}

/** Acumulador de un bucket de la serie, por variable. */
interface BucketAccumulator {
  total: number;
  count: number;
  /** Suma de los promedios por ubicacion (solo OCCUPANCY). */
  occupancy: number;
}

/** Filas de una variable en su `lastTs` maximo. */
interface LatestSlot {
  tsMs: number;
  sum: number;
  count: number;
}

/** Handler de `GET /api/summary`: solo devuelve el payload, sin cabeceras extra. */
export function summaryHandler(): () => Promise<SummaryResponse> {
  return buildSummary;
}

async function buildSummary(): Promise<SummaryResponse> {
  const now = new Date();
  const since = new Date(now.getTime() - 24 * 60 * 60_000);
  const todayStart = startOfLocalDay(now);

  // Borde de ventana: el bucket que contiene `since` se re-agrega desde la
  // tabla cruda; los interiores salen del rollup.
  const boundaryBucketMs = bucketStartMs(since);
  const interiorFromMs = boundaryBucketMs + BUCKET_MS;

  // Energia: buckets POWER del rollup desde la medianoche local y, solo si la
  // medianoche no cae en un limite de bucket, el tramo crudo del bucket que la
  // monta (~180 filas escaneadas, 1 devuelta). Ver "ENERGIA SIN FILAS CRUDAS".
  const todayStartMs = todayStart.getTime();
  const todayAligned = todayStartMs % BUCKET_MS === 0;
  const powerFromMs = todayAligned ? todayStartMs : bucketStartMs(todayStart) + BUCKET_MS;

  const energyPromise = Promise.all([
    powerRollupRows(prisma, powerFromMs),
    todayAligned
      ? Promise.resolve<PowerBucketRow[]>([])
      : powerBoundaryRow(
          prisma,
          todayStart,
          bucketStartMs(todayStart),
          bucketStartMs(todayStart) + BUCKET_MS,
        ),
  ]).then(([rollupRows_, boundaryRow]) => ({ rollupRows: rollupRows_, boundaryRow }));

  const [rollups, boundary, energy, thresholds, schedules, locations, activeAlerts] =
    await Promise.all([
      rollupRows(prisma, interiorFromMs, since),
      boundaryRows(prisma, since, interiorFromMs),
      energyPromise,
      prisma.threshold.findMany(),
      prisma.schedule.findMany(),
      prisma.location.findMany({ orderBy: { code: 'asc' } }),
      prisma.alert.count({ where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } } }),
    ]);

  const bucketsByVariable = new Map<Variable, Map<number, BucketAccumulator>>();
  const latestByVariable = new Map<Variable, LatestSlot>();
  const latestByLocation = new Map<string, Map<Variable, { tsMs: number; value: number }>>();
  let lastReadingMs: number | null = null;

  const consume = (
    variable: Variable,
    locationId: string,
    bucketMs: number,
    total: number,
    count: number,
    lastValue: number,
    lastTsMs: number,
  ): void => {
    // (a) serie: acumula el bucket completo (todas las ubicaciones).
    let buckets = bucketsByVariable.get(variable);
    if (!buckets) {
      buckets = new Map();
      bucketsByVariable.set(variable, buckets);
    }
    let bucket = buckets.get(bucketMs);
    if (!bucket) {
      bucket = { total: 0, count: 0, occupancy: 0 };
      buckets.set(bucketMs, bucket);
    }
    bucket.total += total;
    bucket.count += count;
    if (variable === 'OCCUPANCY') {
      // Promedio por ubicacion, luego suma entre ubicaciones.
      bucket.occupancy += count === 0 ? 0 : total / count;
    }

    // (b) "actual" global: filas de la variable en su `lastTs` maximo.
    const latest = latestByVariable.get(variable);
    if (!latest) {
      latestByVariable.set(variable, { tsMs: lastTsMs, sum: lastValue, count: 1 });
    } else if (lastTsMs > latest.tsMs) {
      latest.tsMs = lastTsMs;
      latest.sum = lastValue;
      latest.count = 1;
    } else if (lastTsMs === latest.tsMs) {
      latest.sum += lastValue;
      latest.count += 1;
    }

    // (c) "actual" por ubicacion: una sola fila por `ts` dentro de una
    // ubicacion (indice unico), asi que el valor es `last`, sin promediar.
    let perLocation = latestByLocation.get(locationId);
    if (!perLocation) {
      perLocation = new Map();
      latestByLocation.set(locationId, perLocation);
    }
    const current = perLocation.get(variable);
    if (!current || lastTsMs > current.tsMs) {
      perLocation.set(variable, { tsMs: lastTsMs, value: lastValue });
    }

    // (d) `lastReadingAt` = max(ts) de la ventana.
    if (lastReadingMs === null || lastTsMs > lastReadingMs) lastReadingMs = lastTsMs;
  };

  for (const row of rollups) {
    consume(
      row.variable as Variable,
      row.locationId,
      row.bucket_ms,
      row.total,
      row.row_count,
      row.last_value,
      row.last_ts_ms,
    );
  }

  // El bucket de borde usa como clave el mismo inicio alineado a epoch que
  // usaria la agrupacion cruda: `bucketStart(since)`.
  for (const row of boundary) {
    consume(
      row.variable as Variable,
      row.locationId,
      boundaryBucketMs,
      row.total,
      row.row_count,
      row.last_value,
      row.last_ts_ms,
    );
  }

  const seriesFor = (variable: Variable): ReadingPoint[] => {
    const buckets = bucketsByVariable.get(variable);
    if (!buckets || buckets.size === 0) return [];

    const keys = [...buckets.keys()].sort((a, b) => a - b);
    const points: ReadingPoint[] = [];

    for (const key of keys) {
      const bucket = buckets.get(key);
      if (!bucket) continue;

      const value =
        variable === 'OCCUPANCY'
          ? bucket.occupancy
          : bucket.count === 0
            ? 0
            : bucket.total / bucket.count;

      // Mismo epoch alineado -> el mismo ISO que producia la agrupacion cruda.
      points.push({ ts: new Date(key).toISOString(), value: rounded(value, variable) });
    }

    return points;
  };

  const currentFor = (variable: Variable): { value: number; ts: Date } | null => {
    const slot = latestByVariable.get(variable);
    if (!slot || slot.count === 0) return null;

    const value = variable === 'OCCUPANCY' ? slot.sum : slot.sum / slot.count;
    return { value: rounded(value, variable), ts: new Date(slot.tsMs) };
  };

  const scheduleWindows = schedules as ScheduleWindow[];
  const thresholdMap = new Map(thresholds.map((threshold) => [threshold.variable, threshold]));
  const variables = {} as Record<Variable, VariableSummary>;

  for (const variable of Object.keys(VARIABLE_META) as Variable[]) {
    const series = seriesFor(variable);
    const latest = currentFor(variable);
    const threshold = thresholdMap.get(variable) as ThresholdLike | undefined;
    const stats = pointStats(series);

    variables[variable] = {
      variable,
      current: latest?.value ?? null,
      unit: VARIABLE_META[variable].unit,
      min24h: stats.min,
      max24h: stats.max,
      avg24h: stats.avg,
      status: statusForValue({
        variable,
        value: latest?.value ?? null,
        at: latest?.ts ?? null,
        threshold,
        schedules: scheduleWindows,
      }),
      trend: trendPercent(series),
      series,
    };
  }

  const locationSummaries = locations.map((location) => {
    const perVariable = latestByLocation.get(location.id);
    const values: Partial<Record<Variable, number>> = {};
    const statuses: string[] = [];

    for (const variable of Object.keys(VARIABLE_META) as Variable[]) {
      const latest = perVariable?.get(variable);
      if (!latest) continue;

      values[variable] = rounded(latest.value, variable);
      const threshold = thresholdMap.get(variable) as ThresholdLike | undefined;
      statuses.push(
        statusForValue({
          variable,
          value: values[variable] as number,
          at: new Date(latest.tsMs),
          threshold,
          schedules: scheduleWindows,
        }),
      );
    }

    return {
      id: location.id,
      code: location.code,
      name: location.name,
      type: location.type,
      x: location.x,
      y: location.y,
      values,
      status: worstStatus(statuses),
    };
  });

  // --- Energia: composicion exacta sin filas crudas. ---
  const powerBuckets =
    energy.boundaryRow.length > 0
      ? [...energy.boundaryRow, ...energy.rollupRows]
      : energy.rollupRows;
  const kwhToday = energyKwhFromBuckets(powerBuckets);

  const lastReadingAt = lastReadingMs === null ? null : new Date(lastReadingMs).toISOString();

  return {
    generatedAt: now.toISOString(),
    variables,
    locations: locationSummaries,
    energy: {
      kwhToday,
      costToday: Number((kwhToday * env.ENERGY_TARIFF).toFixed(2)),
      tariff: env.ENERGY_TARIFF,
      currency: env.CURRENCY,
    },
    activeAlerts,
    lastReadingAt,
    thresholds: thresholds.map(serializeThreshold) as ThresholdDto[],
  };
}
