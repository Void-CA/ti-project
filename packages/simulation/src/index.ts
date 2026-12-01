import { VARIABLE_META, type Variable } from '@ciberlab/contracts';
import { STREAMS, valueFor, type Scenario } from './profiles';

export type { Scenario } from './profiles';
export { STREAMS, SCENARIO_LABEL, WORKSTATIONS } from './profiles';

export interface GeneratedReading {
  locationCode: string;
  variable: Variable;
  value: number;
  unit: string;
  ts: Date;
}

export interface GenerateOptions {
  start: Date;
  end: Date;
  intervalMinutes?: number;
  scenario?: Scenario;
}

/** Genera el dataset histórico determinista (7+ días por defecto). */
export function generateHistoricalReadings({
  start,
  end,
  intervalMinutes = 5,
  scenario = 'mixed',
}: GenerateOptions): GeneratedReading[] {
  const step = intervalMinutes * 60_000;
  const readings: GeneratedReading[] = [];

  for (const stream of STREAMS) {
    for (let cursor = start.getTime(); cursor <= end.getTime(); cursor += step) {
      const ts = new Date(cursor);
      readings.push({
        locationCode: stream.locationCode,
        variable: stream.variable,
        value: valueFor({
          variable: stream.variable,
          locationCode: stream.locationCode,
          date: ts,
          start,
          scenario,
          live: false,
        }),
        unit: VARIABLE_META[stream.variable].unit,
        ts,
      });
    }
  }

  return readings.sort((a, b) => a.ts.getTime() - b.ts.getTime());
}

/** Genera una lectura actual por cada flujo, aplicando el escenario en vivo. */
export function generateLiveReadings(
  at: Date = new Date(),
  scenario: Scenario = 'none',
): GeneratedReading[] {
  return STREAMS.map((stream) => ({
    locationCode: stream.locationCode,
    variable: stream.variable,
    value: valueFor({
      variable: stream.variable,
      locationCode: stream.locationCode,
      date: at,
      start: at,
      scenario,
      live: true,
    }),
    unit: VARIABLE_META[stream.variable].unit,
    ts: at,
  }));
}

export function startOfLocalDay(date: Date): Date {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

export function sevenDayWindow(now: Date = new Date()): { start: Date; end: Date } {
  const start = startOfLocalDay(now);
  start.setDate(start.getDate() - 7);
  return { start, end: now };
}
