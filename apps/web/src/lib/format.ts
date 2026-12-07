import {
  RULE_META,
  VARIABLE_META,
  type AlertStatus,
  type Role,
  type Severity,
  type Status,
  type Variable,
} from '@ciberlab/contracts';
import { format, formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

export function formatDateTime(value: string | Date): string {
  return format(new Date(value), "d 'de' MMM yyyy, HH:mm", { locale: es });
}

export function formatTableDate(value: string | Date): string {
  return format(new Date(value), 'dd/MM/yyyy HH:mm');
}

export function formatTime(value: string | Date): string {
  return format(new Date(value), 'HH:mm');
}

export function formatClock(value: string | Date): string {
  return format(new Date(value), 'HH:mm:ss');
}

export function formatShortDate(value: string | Date): string {
  return format(new Date(value), 'd MMM', { locale: es });
}

export function formatRelative(value: string | Date): string {
  return formatDistanceToNow(new Date(value), { addSuffix: true, locale: es });
}

export function formatNumber(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCurrency(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${formatNumber(value, 2)} ${currency}`;
  }
}

export function formatVariableValue(variable: Variable, value: number | null): string {
  if (value === null) return '—';
  const meta = VARIABLE_META[variable];
  const formatted = formatNumber(value, meta.decimals);
  if (variable === 'OCCUPANCY') {
    return `${formatted} ${value === 1 ? 'persona' : 'personas'}`;
  }
  return `${formatted} ${meta.unit}`;
}

export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
    .toString()
    .padStart(2, '0');
  const remainder = Math.floor(minutes % 60)
    .toString()
    .padStart(2, '0');
  return `${hours}:${remainder}`;
}

export const DAY_LABELS = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

export function dayLabel(day: number): string {
  return DAY_LABELS[day] ?? `Día ${day}`;
}

export function statusLabel(status: Status): string {
  switch (status) {
    case 'CRITICAL':
      return 'Crítica';
    case 'WARNING':
      return 'Advertencia';
    case 'INFO':
      return 'Informativa';
    default:
      return 'Normal';
  }
}

export function statusTextClass(status: Status): string {
  switch (status) {
    case 'CRITICAL':
      return 'text-danger';
    case 'WARNING':
      return 'text-warn';
    case 'INFO':
      return 'text-info';
    default:
      return 'text-ok';
  }
}

export function statusBadgeClass(status: Status): string {
  switch (status) {
    case 'CRITICAL':
      return 'border-danger-border bg-danger-bg text-danger';
    case 'WARNING':
      return 'border-warn-border bg-warn-bg text-warn';
    case 'INFO':
      return 'border-info-border bg-info-bg text-info';
    default:
      return 'border-ok-border bg-ok-bg text-ok';
  }
}

export function statusDotClass(status: Status): string {
  switch (status) {
    case 'CRITICAL':
      return 'bg-danger';
    case 'WARNING':
      return 'bg-warn';
    case 'INFO':
      return 'bg-info';
    default:
      return 'bg-ok';
  }
}

export function severityBadgeClass(severity: Severity): string {
  return statusBadgeClass(severity);
}

export function alertStatusLabel(status: AlertStatus): string {
  switch (status) {
    case 'OPEN':
      return 'Abierta';
    case 'ACKNOWLEDGED':
      return 'Reconocida';
    default:
      return 'Resuelta';
  }
}

export function alertStatusClass(status: AlertStatus): string {
  switch (status) {
    case 'OPEN':
      return 'border-danger-border bg-danger-bg text-danger';
    case 'ACKNOWLEDGED':
      return 'border-warn-border bg-warn-bg text-warn';
    default:
      return 'border-ok-border bg-ok-bg text-ok';
  }
}

export function alertStatusDotClass(status: AlertStatus): string {
  switch (status) {
    case 'OPEN':
      return 'bg-danger';
    case 'ACKNOWLEDGED':
      return 'bg-warn';
    default:
      return 'bg-ok';
  }
}

export function roleLabel(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return 'Administrador';
    case 'COORDINATOR':
      return 'Coordinador';
    default:
      return 'Consulta';
  }
}

export function ruleTitle(ruleCode: string): string {
  return RULE_META[ruleCode]?.title ?? ruleCode;
}

export function ruleRunbook(ruleCode: string): string[] {
  return RULE_META[ruleCode]?.runbook ?? [];
}

export function trendLabel(trend: number | null): string {
  if (trend === null) return 'Sin comparación';
  if (trend === 0) return 'Sin cambio en 1 h';
  return `${trend > 0 ? '+' : ''}${formatNumber(trend, 1)} % respecto a 1 h`;
}

export function chartTime(value: string): string {
  return format(new Date(value), 'HH:mm');
}

export function chartClock(value: string): string {
  return format(new Date(value), 'HH:mm:ss');
}

/** Segundos transcurridos desde un timestamp; nunca negativos por skew de reloj. */
export function ageSeconds(value: string | Date, now: Date = new Date()): number {
  return Math.max(0, Math.round((now.getTime() - new Date(value).getTime()) / 1000));
}

/** Edad compacta para la vista en vivo ("ahora", "hace 12 s", "hace 3 min"). */
export function formatAge(value: string | Date, now: Date = new Date()): string {
  const seconds = ageSeconds(value, now);
  if (seconds < 5) return 'ahora';
  if (seconds < 60) return `hace ${seconds} s`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;

  return `hace ${Math.floor(minutes / 60)} h`;
}

export function chartDayTime(value: string): string {
  return format(new Date(value), 'd MMM HH:mm', { locale: es });
}
