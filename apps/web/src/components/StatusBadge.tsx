import type { AlertStatus, Severity, Status } from '@ciberlab/contracts';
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

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        statusBadgeClass(status),
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', statusDotClass(status))} />
      {statusLabel(status)}
    </span>
  );
}

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        severityBadgeClass(severity),
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', statusDotClass(severity))} />
      {statusLabel(severity)}
    </span>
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
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        alertStatusClass(status),
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', alertStatusDotClass(status))} />
      {alertStatusLabel(status)}
    </span>
  );
}

export function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn('relative flex h-2 w-2', className)}>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-60" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-mint" />
    </span>
  );
}
