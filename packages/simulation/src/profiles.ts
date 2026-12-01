import {
  DEFAULT_SCHEDULE,
  VARIABLE_META,
  capacityFor,
  isWithinSchedule,
  type Variable,
} from '@ciberlab/contracts';

export type Scenario =
  'none' | 'normal' | 'heatwave' | 'humidity' | 'power-spike' | 'after-hours' | 'mixed';

export interface Stream {
  locationCode: string;
  variable: Variable;
}

export const STREAMS: Stream[] = [
  { locationCode: 'Z01', variable: 'TEMPERATURE' },
  { locationCode: 'Z01', variable: 'HUMIDITY' },
  { locationCode: 'Z02', variable: 'TEMPERATURE' },
  { locationCode: 'Z02', variable: 'HUMIDITY' },
  { locationCode: 'P01', variable: 'OCCUPANCY' },
  { locationCode: 'P02', variable: 'OCCUPANCY' },
  { locationCode: 'P03', variable: 'OCCUPANCY' },
  { locationCode: 'P04', variable: 'OCCUPANCY' },
  { locationCode: 'LAB', variable: 'POWER' },
];

export const WORKSTATIONS = ['P01', 'P02', 'P03', 'P04'] as const;

export const SCENARIO_LABEL: Record<string, string> = {
  none: 'operación normal',
  normal: 'operación normal',
  heatwave: 'ola de calor en Z01',
  humidity: 'pico de humedad en Z02',
  'power-spike': 'pico de consumo en LAB',
  'after-hours': 'ocupación fuera de horario en P02',
  mixed: 'histórico con todos los eventos',
};

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function noise(seed: string, amplitude: number): number {
  const raw = Math.sin(hashString(seed)) * 10000;
  const fraction = raw - Math.floor(raw);
  return (fraction - 0.5) * 2 * amplitude;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function bucketKey(date: Date, minutes: number): string {
  const bucket = Math.floor(date.getTime() / (minutes * 60_000));
  return String(bucket);
}

/** Ocupación total simulada del laboratorio (0-20). */
export function totalOccupancyFor(date: Date): number {
  if (!isWithinSchedule(date, DEFAULT_SCHEDULE)) return 0;

  const hour = date.getHours() + date.getMinutes() / 60;
  const day = date.getDay();
  let base: number;

  if (day === 6) {
    base = 5 + 2 * Math.sin((hour - 8) * 0.8);
  } else if (hour < 9) {
    base = 8 + 4 * Math.sin((hour - 7) * 1.2);
  } else if (hour < 13) {
    base = 17 + 2 * Math.sin((hour - 9) * 0.9);
  } else if (hour < 14) {
    base = 6;
  } else if (hour < 18) {
    base = 15 + 3 * Math.sin((hour - 14) * 0.8);
  } else {
    base = 7 + 3 * Math.sin((hour - 18) * 1.1);
  }

  const value = base + noise(`occ:${bucketKey(date, 15)}`, 1.8);
  return Math.round(clamp(value, 0, capacityFor(date, DEFAULT_SCHEDULE)));
}

/** Ocupación simulada por puesto de trabajo. */
export function occupancyFor(date: Date, locationCode: string): number {
  if (!isWithinSchedule(date, DEFAULT_SCHEDULE)) return 0;

  const weights: Record<string, number> = {
    P01: 0.29,
    P02: 0.27,
    P03: 0.24,
    P04: 0.2,
  };
  const weight = weights[locationCode] ?? 0.25;
  const value =
    totalOccupancyFor(date) * weight + noise(`occ:${locationCode}:${bucketKey(date, 15)}`, 1.4);
  return Math.max(0, Math.round(value));
}

/** Temperatura base del laboratorio antes de escenarios. */
export function temperatureFor(date: Date, locationCode: string, totalOccupancy: number): number {
  const hour = date.getHours() + date.getMinutes() / 60;
  const open = isWithinSchedule(date, DEFAULT_SCHEDULE);

  let value = 22.4 + 1.8 * Math.sin(((hour - 9) / 24) * 2 * Math.PI) + totalOccupancy * 0.035;

  if (open) {
    value = value * 0.72 + 22.2 * 0.28;
  } else {
    value += 0.4;
  }

  if (locationCode === 'Z02') value += 0.35;
  value += noise(`temp:${locationCode}:${bucketKey(date, 5)}`, 0.28);

  return clamp(Number(value.toFixed(2)), 15, 40);
}

/** Humedad relativa base antes de escenarios. */
export function humidityFor(date: Date, locationCode: string, temperature: number): number {
  const hour = date.getHours() + date.getMinutes() / 60;
  const open = isWithinSchedule(date, DEFAULT_SCHEDULE);

  let value =
    53 -
    0.9 * (temperature - 22) +
    3.2 * Math.sin(((hour - 15) / 24) * 2 * Math.PI) +
    (locationCode === 'Z01' ? 1.2 : 0);

  value += open ? -1.5 : 2.5;
  value += noise(`hum:${locationCode}:${bucketKey(date, 5)}`, 1.3);

  return clamp(Number(value.toFixed(1)), 25, 92);
}

/** Consumo eléctrico base del laboratorio (W). */
export function powerFor(date: Date, totalOccupancy: number, temperature: number): number {
  const hour = date.getHours() + date.getMinutes() / 60;
  const open = isWithinSchedule(date, DEFAULT_SCHEDULE);

  let watts = 360 + totalOccupancy * 68;
  if (open) watts += 850;
  if (temperature > 24.5) watts += 450;
  if (temperature > 26) watts += 350;

  const duty = ((Math.sin((hour * 2 * Math.PI) / 3) + 1) / 2) * 160;
  watts += duty + noise(`power:${bucketKey(date, 5)}`, 90);

  return Math.round(clamp(watts, 180, 9000));
}

/* ------------------------------------------------------------------ */
/* Escenarios historicos                                               */
/* ------------------------------------------------------------------ */

interface ScenarioWindow {
  days: number;
  hour: number;
  minute: number;
  durationMinutes: number;
}

const SCENARIO_WINDOWS: Record<string, ScenarioWindow> = {
  heatwave: { days: 5, hour: 10, minute: 0, durationMinutes: 360 },
  humidity: { days: 4, hour: 14, minute: 0, durationMinutes: 240 },
  'power-spike': { days: 6, hour: 15, minute: 0, durationMinutes: 20 },
  'after-hours': { days: 4, hour: 22, minute: 30, durationMinutes: 30 },
};

function windowStart(start: Date, window: ScenarioWindow): Date {
  const value = new Date(start);
  value.setDate(value.getDate() + window.days);
  value.setHours(window.hour, window.minute, 0, 0);
  return value;
}

function isActiveWindow(name: string, start: Date, at: Date, live: boolean): boolean {
  const window = SCENARIO_WINDOWS[name];
  if (!window) return false;
  if (live) return true;

  const from = windowStart(start, window).getTime();
  const to = from + window.durationMinutes * 60_000;
  return at.getTime() >= from && at.getTime() <= to;
}

export interface ValueOptions {
  variable: Variable;
  locationCode: string;
  date: Date;
  start: Date;
  scenario: Scenario;
  live?: boolean;
}

/** Valor simulado para un flujo (ubicación + variable). */
export function valueFor({
  variable,
  locationCode,
  date,
  start,
  scenario,
  live = false,
}: ValueOptions): number {
  const totalOccupancy = totalOccupancyFor(date);
  let occupancy = occupancyFor(date, locationCode);
  let temperature = temperatureFor(date, locationCode, totalOccupancy);
  let humidity = humidityFor(date, locationCode, temperature);
  let power = powerFor(date, totalOccupancy, temperature);

  const active = (name: string) => {
    if (scenario === 'none' || scenario === 'normal') return false;
    const matches = scenario === 'mixed' || scenario === name;
    return matches && isActiveWindow(name, start, date, live);
  };

  if (active('heatwave')) {
    temperature += locationCode === 'Z01' ? 7 : 4.5;
    humidity -= 12;
    power += 450;
  }

  if (active('humidity') && locationCode === 'Z02') {
    humidity += 25;
  }

  if (active('power-spike')) {
    power += 2400;
  }

  if (active('after-hours')) {
    occupancy = locationCode === 'P02' ? 3 : 0;
    power += 120;
    temperature += 0.2;
  }

  const meta = VARIABLE_META[variable];
  const raw =
    variable === 'TEMPERATURE'
      ? temperature
      : variable === 'HUMIDITY'
        ? humidity
        : variable === 'OCCUPANCY'
          ? occupancy
          : power;

  return Number(clamp(raw, meta.physicalMin, meta.physicalMax).toFixed(meta.decimals));
}
