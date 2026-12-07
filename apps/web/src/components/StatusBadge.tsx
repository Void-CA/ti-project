import type { AlertStatus, Severity, Status } from '@ciberlab/contracts';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import {
  alertStatusClass,
  alertStatusDotClass,
  alertStatusLabel,
  severityBadgeClass,
  statusBadgeClass,
  statusDotClass,
  statusLabel,
} from '@/lib/format';

/**
 * Píldora de estado: borde y fondo semánticos con esquinas suaves.
 * Sin pulso ni halo para mantener la lectura tranquila.
 */
function Pill({
  className,
  dotClassName,
  children,
}: {
  className?: string;
  dotClassName?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border px-2 py-[3px] font-sans text-[11px] tracking-wide',
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', dotClassName)} />
      {children}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <Pill className={cn(statusBadgeClass(status), className)} dotClassName={statusDotClass(status)}>
      {statusLabel(status)}
    </Pill>
  );
}

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  return (
    <Pill
      className={cn(severityBadgeClass(severity), className)}
      dotClassName={statusDotClass(severity)}
    >
      {statusLabel(severity)}
    </Pill>
  );
}

export function AlertStatusBadge({
  status,
  className,
}: {
  status: AlertStatus;
  className?: string;
}) {
  return (
    <Pill
      className={cn(alertStatusClass(status), className)}
      dotClassName={alertStatusDotClass(status)}
    >
      {alertStatusLabel(status)}
    </Pill>
  );
}
