import { z } from 'zod';

/* ------------------------------------------------------------------ */
/* Enumeraciones y metadatos del dominio                               */
/* ------------------------------------------------------------------ */

export const VARIABLES = ['TEMPERATURE', 'HUMIDITY', 'OCCUPANCY', 'POWER'] as const;
export const variableSchema = z.enum(VARIABLES);
export type Variable = z.infer<typeof variableSchema>;

export const SEVERITIES = ['INFO', 'WARNING', 'CRITICAL'] as const;
export const severitySchema = z.enum(SEVERITIES);
export type Severity = z.infer<typeof severitySchema>;

export const ALERT_STATUSES = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const;
export const alertStatusSchema = z.enum(ALERT_STATUSES);
export type AlertStatus = z.infer<typeof alertStatusSchema>;

export const ROLES = ['ADMIN', 'COORDINATOR', 'VIEWER'] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

export const LOCATION_TYPES = ['LAB', 'ZONE', 'WORKSTATION'] as const;
export const locationTypeSchema = z.enum(LOCATION_TYPES);
export type LocationType = z.infer<typeof locationTypeSchema>;

export const QUALITIES = ['VALID', 'SUSPECT'] as const;
export const qualitySchema = z.enum(QUALITIES);
export type Quality = z.infer<typeof qualitySchema>;

/** Estado visual de una variable o ubicación. */
export type Status = Severity | 'NORMAL';

export const STATUS_ORDER: Record<Status, number> = {
  NORMAL: 0,
  INFO: 1,
  WARNING: 2,
  CRITICAL: 3,
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  INFO: 'Informativa',
  WARNING: 'Advertencia',
  CRITICAL: 'Crítica',
};

export interface VariableMeta {
  label: string;
  shortLabel: string;
  unit: string;
  decimals: number;
  physicalMin: number;
  physicalMax: number;
}

export const VARIABLE_META: Record<Variable, VariableMeta> = {
  TEMPERATURE: {
    label: 'Temperatura',
    shortLabel: 'Temp',
    unit: '\u00b0C',
    decimals: 1,
    physicalMin: -10,
    physicalMax: 60,
  },
  HUMIDITY: {
    label: 'Humedad relativa',
    shortLabel: 'Humedad',
    unit: '%',
    decimals: 1,
    physicalMin: 0,
    physicalMax: 100,
  },
  OCCUPANCY: {
    label: 'Ocupación',
    shortLabel: 'Personas',
    unit: 'personas',
    decimals: 0,
    physicalMin: 0,
    physicalMax: 80,
  },
  POWER: {
    label: 'Consumo eléctrico',
    shortLabel: 'Consumo',
    unit: 'W',
    decimals: 0,
    physicalMin: 0,
    physicalMax: 30000,
  },
};

/**
 * Variables que puede reportar cada tipo de ubicacion.
 *
 * La ingesta valida esta tabla para evitar, por ejemplo, una lectura de
 * `POWER` en un puesto de trabajo o de `OCCUPANCY` en una zona ambiental.
 */
export const LOCATION_VARIABLES: Record<LocationType, readonly Variable[]> = {
  LAB: ['POWER'],
  ZONE: ['TEMPERATURE', 'HUMIDITY'],
  WORKSTATION: ['OCCUPANCY'],
};

export function isVariableAllowedInLocation(type: LocationType, variable: Variable): boolean {
  return LOCATION_VARIABLES[type].includes(variable);
}

export interface ThresholdSeed {
  min: number | null;
  max: number | null;
  severity: Severity;
}

export const DEFAULT_THRESHOLDS: Record<Variable, ThresholdSeed> = {
  TEMPERATURE: { min: 18, max: 28, severity: 'WARNING' },
  HUMIDITY: { min: 40, max: 70, severity: 'WARNING' },
  OCCUPANCY: { min: null, max: 20, severity: 'WARNING' },
  POWER: { min: null, max: 3500, severity: 'WARNING' },
};

/* ------------------------------------------------------------------ */
/* Horario del laboratorio                                             */
/* ------------------------------------------------------------------ */

export interface ScheduleWindow {
  dayOfWeek: number; // 0 = domingo ... 6 = sabado
  startMinute: number;
  endMinute: number;
  capacity?: number;
}

export const DEFAULT_SCHEDULE: ScheduleWindow[] = [
  { dayOfWeek: 1, startMinute: 7 * 60, endMinute: 21 * 60, capacity: 20 },
  { dayOfWeek: 2, startMinute: 7 * 60, endMinute: 21 * 60, capacity: 20 },
  { dayOfWeek: 3, startMinute: 7 * 60, endMinute: 21 * 60, capacity: 20 },
  { dayOfWeek: 4, startMinute: 7 * 60, endMinute: 21 * 60, capacity: 20 },
  { dayOfWeek: 5, startMinute: 7 * 60, endMinute: 21 * 60, capacity: 20 },
  { dayOfWeek: 6, startMinute: 8 * 60, endMinute: 12 * 60, capacity: 10 },
];

export function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function isWithinSchedule(date: Date, windows: ScheduleWindow[]): boolean {
  const day = date.getDay();
  const minute = minutesOfDay(date);
  return windows.some(
    (window) =>
      window.dayOfWeek === day && minute >= window.startMinute && minute < window.endMinute,
  );
}

export function capacityFor(date: Date, windows: ScheduleWindow[], fallback = 20): number {
  const day = date.getDay();
  const minute = minutesOfDay(date);
  const current = windows.find(
    (window) =>
      window.dayOfWeek === day && minute >= window.startMinute && minute < window.endMinute,
  );
  return current?.capacity ?? fallback;
}

/* ------------------------------------------------------------------ */
/* Esquemas de entrada                                                 */
/* ------------------------------------------------------------------ */

const isoDateSchema = z
  .string()
  .min(1)
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Fecha invalida');

export const readingInputSchema = z.object({
  locationCode: z.string().min(1).max(24),
  variable: variableSchema,
  value: z.number().finite(),
  unit: z.string().min(1).max(8),
  ts: isoDateSchema,
  source: z.string().min(1).max(40).optional(),
});

export type ReadingInput = z.infer<typeof readingInputSchema>;

export const ingestRequestSchema = z.object({
  readings: z.array(readingInputSchema).min(1).max(500),
});

export type IngestRequest = z.infer<typeof ingestRequestSchema>;

export const loginSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(6).max(120),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const alertActionSchema = z.object({
  action: z.enum(['ack', 'resolve']),
  note: z.string().max(500).optional(),
});

export type AlertActionInput = z.infer<typeof alertActionSchema>;

export const thresholdUpdateSchema = z
  .object({
    min: z.number().finite().nullable(),
    max: z.number().finite().nullable(),
    severity: severitySchema,
  })
  .refine((value) => value.min === null || value.max === null || value.min < value.max, {
    message: 'El mínimo debe ser menor que el máximo',
    path: ['min'],
  });

export type ThresholdUpdateInput = z.infer<typeof thresholdUpdateSchema>;

/* ------------------------------------------------------------------ */
/* DTOs de respuesta                                                   */
/* ------------------------------------------------------------------ */

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface MeResponse {
  user: SessionUser;
}

export interface LoginResponse {
  user: SessionUser;
}

export interface ReadingPoint {
  ts: string;
  value: number;
}

export interface VariableSummary {
  variable: Variable;
  current: number | null;
  unit: string;
  min24h: number | null;
  max24h: number | null;
  avg24h: number | null;
  status: Status;
  trend: number | null;
  series: ReadingPoint[];
}

export interface EnergySummary {
  kwhToday: number;
  costToday: number;
  tariff: number;
  currency: string;
}

export interface LocationSummary {
  id: string;
  code: string;
  name: string;
  type: LocationType;
  x: number;
  y: number;
  values: Partial<Record<Variable, number>>;
  status: Status;
}

export interface ThresholdDto {
  variable: Variable;
  min: number | null;
  max: number | null;
  severity: Severity;
  updatedAt: string;
}

export interface SummaryResponse {
  generatedAt: string;
  variables: Record<Variable, VariableSummary>;
  locations: LocationSummary[];
  energy: EnergySummary;
  activeAlerts: number;
  lastReadingAt: string | null;
  thresholds: ThresholdDto[];
}

/** Ultima lectura de un flujo (ubicacion + variable) para la vista en vivo. */
export interface LiveStreamDto {
  locationId: string;
  locationCode: string;
  locationName: string;
  locationType: LocationType;
  variable: Variable;
  unit: string;
  value: number | null;
  ts: string | null;
  /** Lecturas crudas de la ventana corta, en orden ascendente. */
  series: ReadingPoint[];
}

/** Lectura individual del feed en vivo. */
export interface LiveReadingDto {
  id: number;
  locationCode: string;
  locationName: string;
  variable: Variable;
  value: number;
  unit: string;
  ts: string;
}

/**
 * Snapshot de monitoreo continuo.
 *
 * `series` trae la ventana corta agregada con la misma semantica que
 * `SummaryResponse.variables[v].series` (temperatura/humedad promedio entre
 * zonas, ocupacion suma de puestos, consumo promedio del laboratorio), pero a
 * resolucion cruda. Los `streams` permiten detectar un flujo caido aunque la
 * variable siga teniendo datos de otras ubicaciones.
 */
export interface LiveResponse {
  generatedAt: string;
  lastReadingAt: string | null;
  streams: LiveStreamDto[];
  series: Record<Variable, ReadingPoint[]>;
  recent: LiveReadingDto[];
  readingsPerMinute: number;
  activeAlerts: number;
}

export interface AlertLocationDto {
  id: string;
  code: string;
  name: string;
  type: LocationType;
}

export interface AlertUserDto {
  id: string;
  name: string;
  email: string;
}

export interface AlertDto {
  id: string;
  ruleCode: string;
  variable: Variable;
  severity: Severity;
  status: AlertStatus;
  value: number;
  thresholdSnapshot: Record<string, unknown>;
  firstSeenAt: string;
  lastSeenAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  notes: string | null;
  location: AlertLocationDto;
  acknowledgedBy: AlertUserDto | null;
}

export interface ReadingsResponse {
  variable: Variable;
  unit: string;
  points: ReadingPoint[];
  stats: {
    min: number | null;
    max: number | null;
    avg: number | null;
    count: number;
  };
}

export interface UserDto {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
}

export interface AuditDto {
  id: number;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: string;
  user: AlertUserDto | null;
}

export interface ScheduleDto {
  id: string;
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  capacity: number;
}

export interface IngestResult {
  accepted: number;
  inserted: number;
  duplicates: number;
  rejected: number;
  errors: Array<{ locationCode?: string; variable?: string; reason: string }>;
}

/* ------------------------------------------------------------------ */
/* Runbooks por regla de alerta                                        */
/* ------------------------------------------------------------------ */

export interface RuleMeta {
  title: string;
  description: string;
  variable: Variable;
  runbook: string[];
}

export const RULE_META: Record<string, RuleMeta> = {
  TEMP_OUT: {
    title: 'Temperatura fuera de rango',
    description: 'La temperatura se mantuvo fuera del rango operativo durante 3 lecturas.',
    variable: 'TEMPERATURE',
    runbook: [
      'Verificar que el aire acondicionado este encendido y sin filtros obstruidos.',
      'Revisar puertas y ventanas abiertas que rompan el aislamiento.',
      'Identificar equipos con alta disipacion termica encendidos sin necesidad.',
      'Si la temperatura supera 32 C o baja de 15 C, desalojar equipos sensibles y escalar.',
    ],
  },
  HUM_OUT: {
    title: 'Humedad fuera de rango',
    description: 'La humedad relativa se mantuvo fuera del rango operativo durante 3 lecturas.',
    variable: 'HUMIDITY',
    runbook: [
      'Revisar el deshumidificador o humidificador y su deposito.',
      'Ventilar el laboratorio si la humedad es alta y el clima exterior lo permite.',
      'Verificar filtraciones, condensacion o derrames cercanos a equipos.',
      'Registrar la acción y repetir la medición en 15 minutos.',
    ],
  },
  OCC_SCHEDULE: {
    title: 'Ocupación fuera de horario',
    description: 'Se detectaron personas en el laboratorio fuera del horario autorizado.',
    variable: 'OCCUPANCY',
    runbook: [
      'Confirmar con el responsable del laboratorio si existe una actividad autorizada.',
      'Revisar el registro de acceso o el calendario de reservas.',
      'Si no hay autorización, solicitar la salida y documentar la incidencia.',
      'Verificar el cierre de puertas y equipos al finalizar.',
    ],
  },
  OCC_CAPACITY: {
    title: 'Aforo excedido',
    description: 'La ocupación supero la capacidad configurada para el laboratorio.',
    variable: 'OCCUPANCY',
    runbook: [
      'Contabilizar personas presentes y comparar contra la capacidad autorizada.',
      'Pedir a las personas excedentes que esperen fuera del laboratorio.',
      'Revisar si el aforo se configuro correctamente para la actividad.',
      'Documentar la incidencia para el informe de seguridad.',
    ],
  },
  POWER_HIGH: {
    title: 'Consumo eléctrico elevado',
    description: 'El consumo supero el umbral configurado durante 3 lecturas.',
    variable: 'POWER',
    runbook: [
      'Identificar equipos encendidos fuera del horario o en modo de espera.',
      'Revisar cargas simultaneas: soldadura, fuentes, hornos y compresores.',
      'Comparar contra la línea base y el horario de ocupación.',
      'Si el consumo es anomalo, desconectar cargas no críticas y escalar mantenimiento.',
    ],
  },
  SENSOR_STALE: {
    title: 'Sensor sin datos',
    description: 'No se recibieron lecturas durante el intervalo esperado.',
    variable: 'TEMPERATURE',
    runbook: [
      'Verificar alimentacion y conectividad del nodo.',
      'Revisar el estado del emisor o gateway de captura.',
      'Confirmar que el topico o endpoint de ingesta sea correcto.',
      'Marcar el periodo como dato faltante en el informe de calidad.',
    ],
  },
};
