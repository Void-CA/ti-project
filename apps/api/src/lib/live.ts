import {
  LOCATION_VARIABLES,
  VARIABLES,
  VARIABLE_META,
  type LiveReadingDto,
  type LiveStreamDto,
  type LocationType,
  type ReadingPoint,
  type Variable,
} from '@ciberlab/contracts';
import { aggregatePoints, rounded } from './metrics';

/**
 * Ventana corta de la vista de monitoreo continuo.
 *
 * No usa `ReadingRollup` a proposito: el rollup es de 15 minutos y esta
 * pensado para la analitica de 24 h. Para ver "que acaba de llegar" hace falta
 * la tabla cruda. Con `@@index([ts])` y 9 flujos cada 5 s son ~540 filas.
 */
export const LIVE_WINDOW_MS = 5 * 60_000;

/** Cantidad de lecturas del feed. */
export const LIVE_FEED_SIZE = 20;

/** Orden visual de los grupos de ubicaciones. */
const LOCATION_ORDER: Record<LocationType, number> = {
  ZONE: 0,
  WORKSTATION: 1,
  LAB: 2,
};

const VARIABLE_ORDER = new Map(VARIABLES.map((variable, index) => [variable, index]));

export interface LiveLocation {
  id: string;
  code: string;
  name: string;
  type: LocationType;
}

/** Ultima fila del rollup por flujo (`ReadingRollup.last`/`lastTs`). */
export interface LiveLatestRow {
  locationId: string;
  variable: Variable;
  last: number;
  lastTs: Date;
}

/** Lectura cruda de la ventana corta. */
export interface LiveRawReading {
  id: number;
  locationId: string;
  variable: Variable;
  value: number;
  ts: Date;
}

/** Fila cruda del feed con su ubicacion. */
export interface LiveRecentRow {
  id: number;
  variable: Variable;
  value: number;
  ts: Date;
  location: { code: string; name: string };
}

function streamKey(locationId: string, variable: Variable): string {
  return `${locationId}|${variable}`;
}

/**
 * Construye los flujos esperados a partir de las ubicaciones y las variables
 * que cada tipo puede reportar. Un flujo sin lecturas se conserva con
 * `value: null` para que la UI muestre "sin datos" en vez de un cero falso.
 *
 * La ultima lectura sale del rollup (`last`/`lastTs`), que la ingesta recalcula
 * de forma sincrona; si la ventana cruda tiene una lectura mas nueva se usa
 * esa, lo que tambien cubre un recompute que haya fallado.
 */
export function buildLiveStreams(
  locations: LiveLocation[],
  latest: LiveLatestRow[],
  raw: LiveRawReading[],
): LiveStreamDto[] {
  const latestByStream = new Map<string, LiveLatestRow>();
  for (const row of latest) latestByStream.set(streamKey(row.locationId, row.variable), row);

  const rawByStream = new Map<string, ReadingPoint[]>();
  const rawLatestByStream = new Map<string, { value: number; ts: Date }>();

  for (const row of raw) {
    const key = streamKey(row.locationId, row.variable);

    let points = rawByStream.get(key);
    if (!points) {
      points = [];
      rawByStream.set(key, points);
    }
    points.push({ ts: row.ts.toISOString(), value: rounded(row.value, row.variable) });

    const current = rawLatestByStream.get(key);
    if (!current || row.ts.getTime() > current.ts.getTime()) {
      rawLatestByStream.set(key, { value: row.value, ts: row.ts });
    }
  }

  const streams: LiveStreamDto[] = [];
  for (const location of locations) {
    for (const variable of LOCATION_VARIABLES[location.type]) {
      const key = streamKey(location.id, variable);
      const rollup = latestByStream.get(key);
      const newestRaw = rawLatestByStream.get(key);
      const useRaw = newestRaw !== undefined && (!rollup || newestRaw.ts > rollup.lastTs);

      streams.push({
        locationId: location.id,
        locationCode: location.code,
        locationName: location.name,
        locationType: location.type,
        variable,
        unit: VARIABLE_META[variable].unit,
        value: useRaw
          ? rounded(newestRaw.value, variable)
          : rollup
            ? rounded(rollup.last, variable)
            : null,
        ts: useRaw ? newestRaw.ts.toISOString() : rollup ? rollup.lastTs.toISOString() : null,
        series: rawByStream.get(key) ?? [],
      });
    }
  }

  return streams.sort((a, b) => {
    const byType = LOCATION_ORDER[a.locationType] - LOCATION_ORDER[b.locationType];
    if (byType !== 0) return byType;

    const byLocation = a.locationCode.localeCompare(b.locationCode);
    if (byLocation !== 0) return byLocation;

    return (VARIABLE_ORDER.get(a.variable) ?? 0) - (VARIABLE_ORDER.get(b.variable) ?? 0);
  });
}

/**
 * Series agregadas de la ventana corta, con la misma semantica que el resumen
 * de 24 h: temperatura/humedad promedio entre zonas, ocupacion suma de puestos
 * y consumo promedio del laboratorio.
 */
export function liveSeries(raw: LiveRawReading[]): Record<Variable, ReadingPoint[]> {
  return Object.fromEntries(
    VARIABLES.map((variable) => [variable, aggregatePoints(raw, variable, null)]),
  ) as Record<Variable, ReadingPoint[]>;
}

/** Convierte las filas recientes al contrato del feed. */
export function buildRecentFeed(rows: LiveRecentRow[]): LiveReadingDto[] {
  return rows.map((row) => ({
    id: row.id,
    locationCode: row.location.code,
    locationName: row.location.name,
    variable: row.variable,
    value: rounded(row.value, row.variable),
    unit: VARIABLE_META[row.variable].unit,
    ts: row.ts.toISOString(),
  }));
}

/** Timestamp ISO mas reciente de los flujos, o `null` si no hay datos. */
export function latestStreamTs(streams: LiveStreamDto[]): string | null {
  let latest: string | null = null;
  for (const stream of streams) {
    if (stream.ts && (!latest || stream.ts > latest)) latest = stream.ts;
  }
  return latest;
}
