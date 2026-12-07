import type { ThresholdLike } from './rules';

/**
 * Ocupacion a nivel de laboratorio.
 *
 * La ocupacion se reporta por puesto de trabajo (P01..P04). El aforo, en
 * cambio, es una propiedad del laboratorio: por eso el motor de alertas no
 * puede comparar el valor de un puesto contra el aforo global.
 *
 * Estas funciones son puras a proposito: el calculo que usa la ingesta es el
 * mismo que se puede probar sin base de datos.
 */

export interface OccupancyRow {
  ts: Date;
  locationId: string;
  value: number;
}

export interface OccupancySample {
  ts: Date;
  total: number;
}

export type CapacityVerdict = 'BREACH' | 'RECOVERED' | 'UNKNOWN';

/**
 * Suma la ocupacion de todos los puestos por marca de tiempo y devuelve las
 * `samples` marcas mas recientes en orden ascendente.
 *
 * Nota: si un lote llega incompleto (no todos los puestos en el mismo `ts`),
 * la suma de esa marca queda subestimada. El emisor externo emite los cuatro
 * puestos en el mismo lote, asi que en la practica no ocurre.
 */
export function labOccupancySeries(rows: OccupancyRow[], samples = 3): OccupancySample[] {
  const byTimestamp = new Map<number, number>();

  for (const row of rows) {
    const key = row.ts.getTime();
    byTimestamp.set(key, (byTimestamp.get(key) ?? 0) + row.value);
  }

  return [...byTimestamp.entries()]
    .sort((left, right) => right[0] - left[0])
    .slice(0, samples)
    .sort((left, right) => left[0] - right[0])
    .map(([key, total]) => ({ ts: new Date(key), total: Number(total.toFixed(0)) }));
}

/**
 * Decide el estado del aforo a partir de las ultimas `samples` muestras.
 *
 * - BREACH: todas las muestras superan el maximo.
 * - RECOVERED: ninguna muestra lo supera.
 * - UNKNOWN: ventana mixta o datos insuficientes; no se toca la alerta.
 */
export function capacityVerdict(
  series: OccupancySample[],
  threshold: ThresholdLike,
  samples = 3,
): CapacityVerdict {
  if (threshold.max === null || series.length < samples) return 'UNKNOWN';

  const recent = series.slice(-samples);
  const isAbove = (sample: OccupancySample) => sample.total > (threshold.max as number);

  if (recent.every(isAbove)) return 'BREACH';
  if (recent.every((sample) => !isAbove(sample))) return 'RECOVERED';
  return 'UNKNOWN';
}
