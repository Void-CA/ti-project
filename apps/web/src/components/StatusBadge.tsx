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
        'inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[11px] font-medium',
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
        'inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[11px] font-medium',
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
        'inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[11px] font-medium',
        alertStatusClass(status),
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', alertStatusDotClass(status))} />
      {alertStatusLabel(status)}
    </span>
  );
}
