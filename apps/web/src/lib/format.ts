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
  return format(new Date(value), "d 'de' MMM, HH:mm", { locale: es });
}

export function formatTime(value: string | Date): string {
  return format(new Date(value), 'HH:mm');
}

export function formatShortDate(value: string | Date): string {
  return format(new Date(value), 'd MMM', { locale: es });
}

export function formatRelative(value: string | Date): string {
  return formatDistanceToNow(new Date(value), { addSuffix: true, locale: es });
}

export function formatNumber(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '--';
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
  if (value === null) return '--';
  const meta = VARIABLE_META[variable];
  const formatted = formatNumber(value, meta.decimals);
  if (variable === 'OCCUPANCY') return `${formatted}`;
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
      return 'Crítico';
    case 'WARNING':
      return 'Advertencia';
    case 'INFO':
      return 'Info';
    default:
      return 'Normal';
  }
}

export function statusTextClass(status: Status): string {
  switch (status) {
    case 'CRITICAL':
      return 'text-rose';
    case 'WARNING':
      return 'text-amber';
    case 'INFO':
      return 'text-accent';
    default:
      return 'text-mint';
  }
}

export function statusBadgeClass(status: Status): string {
  switch (status) {
    case 'CRITICAL':
      return 'border-rose/30 bg-rose/10 text-rose';
    case 'WARNING':
      return 'border-amber/30 bg-amber/10 text-amber';
    case 'INFO':
      return 'border-accent/30 bg-accent/10 text-accent';
    default:
      return 'border-mint/25 bg-mint/10 text-mint';
  }
}

export function statusDotClass(status: Status): string {
  switch (status) {
    case 'CRITICAL':
      return 'bg-rose';
    case 'WARNING':
      return 'bg-amber';
    case 'INFO':
      return 'bg-accent';
    default:
      return 'bg-mint';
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
      return 'border-rose/30 bg-rose/10 text-rose';
    case 'ACKNOWLEDGED':
      return 'border-amber/30 bg-amber/10 text-amber';
    default:
      return 'border-mint/25 bg-mint/10 text-mint';
  }
}

export function alertStatusDotClass(status: AlertStatus): string {
  switch (status) {
    case 'OPEN':
      return 'bg-rose';
    case 'ACKNOWLEDGED':
      return 'bg-amber';
    default:
      return 'bg-mint';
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
  if (trend === null) return 'sin comparacion';
  if (trend === 0) return 'sin cambio';
  return `${trend > 0 ? '+' : ''}${formatNumber(trend, 1)}% vs 1 h`;
}

export function chartTime(value: string): string {
  return format(new Date(value), 'HH:mm');
}

export function chartDayTime(value: string): string {
  return format(new Date(value), 'd MMM HH:mm', { locale: es });
}
