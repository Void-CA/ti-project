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
 * Píldora de estado: borde y fondo semánticos (rojo / ámbar / verde / azul)
 * sobre un relieve mínima para que no parezca un rectángulo plano.
 */
function Pill({
  className,
  dotClassName,
  live,
  children,
}: {
  className?: string;
  dotClassName?: string;
  live?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-[3px] font-sans text-[10px] tracking-wide shadow-neo-xs',
        className,
      )}
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        {live ? (
          <span
            className={cn(
              'absolute inset-0 rounded-full opacity-60 animate-pulse-ring',
              dotClassName,
            )}
          />
        ) : null}
        <span
          className={cn(
            'relative h-1.5 w-1.5 rounded-full shadow-[0_0_6px_currentColor]',
            dotClassName,
          )}
        />
      </span>
      {children}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <Pill
      className={cn(statusBadgeClass(status), className)}
      dotClassName={statusDotClass(status)}
      live={status === 'CRITICAL'}
    >
      {statusLabel(status)}
    </Pill>
  );
}

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  return (
    <Pill
      className={cn(severityBadgeClass(severity), className)}
      dotClassName={statusDotClass(severity)}
      live={severity === 'CRITICAL'}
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
      live={status === 'OPEN'}
    >
      {alertStatusLabel(status)}
    </Pill>
  );
}
