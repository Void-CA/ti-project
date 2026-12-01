import type { AlertDto, AlertStatus, Severity } from '@ciberlab/contracts';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Filter,
  Play,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { AlertStatusBadge, SeverityBadge } from '@/components/StatusBadge';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  Modal,
  PageHeader,
  Select,
  Skeleton,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  formatDateTime,
  formatNumber,
  formatRelative,
  formatVariableValue,
  ruleRunbook,
  ruleTitle,
  statusDotClass,
} from '@/lib/format';
import { useAlertAction, useAlerts, useMe, useSummary } from '@/lib/queries';

const STATUS_FILTERS: Array<{ value: AlertStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Todas' },
  { value: 'OPEN', label: 'Abiertas' },
  { value: 'ACKNOWLEDGED', label: 'Reconocidas' },
  { value: 'RESOLVED', label: 'Resueltas' },
];

const SEVERITIES: Severity[] = ['WARNING', 'CRITICAL', 'INFO'];

function thresholdLabel(alert: AlertDto): string {
  if (alert.ruleCode === 'OCC_SCHEDULE') return 'Fuera del horario autorizado';
  if (alert.ruleCode === 'OCC_CAPACITY') return 'Aforo máximo excedido';

  const snapshot = alert.thresholdSnapshot as { min?: unknown; max?: unknown };
  const min = typeof snapshot.min === 'number' ? snapshot.min : null;
  const max = typeof snapshot.max === 'number' ? snapshot.max : null;

  if (min !== null && max !== null) {
    return `Rango ${formatNumber(min, 1)} – ${formatNumber(max, 1)}`;
  }
  if (max !== null) return `Umbral máximo ${formatNumber(max, 0)}`;
  if (min !== null) return `Umbral mínimo ${formatNumber(min, 1)}`;
  return 'Umbral configurado';
}

export default function AlertsPage() {
  const me = useMe();
  const summary = useSummary();
  const [status, setStatus] = useState<AlertStatus | 'ALL'>('ALL');
  const [severity, setSeverity] = useState<Severity | ''>('');
  const alerts = useAlerts(status, severity || undefined);
  const action = useAlertAction();
  const [selected, setSelected] = useState<{ alert: AlertDto; action: 'ack' | 'resolve' } | null>(
    null,
  );
  const [note, setNote] = useState('');

  const canAct = me.data?.user.role === 'ADMIN' || me.data?.user.role === 'COORDINATOR';
  const rows = alerts.data ?? [];
  const openCount = rows.filter((alert) => alert.status === 'OPEN').length;
  const acknowledgedCount = rows.filter((alert) => alert.status === 'ACKNOWLEDGED').length;
  const criticalCount = rows.filter((alert) => alert.severity === 'CRITICAL').length;

  const closeModal = () => {
    setSelected(null);
    setNote('');
    action.reset();
  };

  const submitAction = () => {
    if (!selected) return;
    action.mutate(
      {
        id: selected.alert.id,
        input: { action: selected.action, ...(note.trim() ? { note: note.trim() } : {}) },
      },
      {
        onSuccess: () => closeModal(),
      },
    );
  };

  return (
    <div>
      <PageHeader
        eyebrow="Gestion operativa"
        title="Centro de alertas"
        subtitle="Cada alerta incluye el valor detectado, el umbral y un runbook de acciones recomendadas para el responsable del laboratorio."
        actions={
          <div className="flex items-center gap-2 rounded-full border border-rose/20 bg-rose/5 px-3 py-1.5">
            <Bell className="h-3.5 w-3.5 text-rose" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-rose">
              {summary.data?.activeAlerts ?? openCount} activas
            </span>
          </div>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="panel flex items-center gap-3 px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose/20 bg-rose/10 text-rose">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <p className="label text-[9px]">Abiertas</p>
            <p className="mono text-lg text-white">{openCount}</p>
          </div>
        </div>
        <div className="panel flex items-center gap-3 px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber/20 bg-amber/10 text-amber">
            <Clock className="h-4 w-4" />
          </div>
          <div>
            <p className="label text-[9px]">Reconocidas</p>
            <p className="mono text-lg text-white">{acknowledgedCount}</p>
          </div>
        </div>
        <div className="panel flex items-center gap-3 px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose/20 bg-rose/10 text-rose">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <p className="label text-[9px]">Críticas en vista</p>
            <p className="mono text-lg text-white">{criticalCount}</p>
          </div>
        </div>
      </div>

      <Card className="mb-4">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex items-center gap-2 text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            <span className="label">Filtros</span>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-ink-950/70 p-1">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setStatus(filter.value)}
                className={cn(
                  'focus-ring rounded-lg px-3 py-1.5 text-[11px] font-semibold transition',
                  status === filter.value
                    ? 'bg-accent/15 text-accent'
                    : 'text-slate-500 hover:text-slate-200',
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="w-44">
            <Select
              value={severity}
              onChange={(event) => setSeverity(event.target.value as Severity | '')}
            >
              <option value="">Todas las severidades</option>
              {SEVERITIES.map((item) => (
                <option key={item} value={item}>
                  {item === 'CRITICAL'
                    ? 'Crítica'
                    : item === 'WARNING'
                      ? 'Advertencia'
                      : 'Informativa'}
                </option>
              ))}
            </Select>
          </div>
          <span className="ml-auto font-mono text-[10px] text-slate-500">
            {rows.length} resultados
          </span>
        </div>
        <div className="flex items-center gap-2 border-t border-white/[0.05] px-4 py-2.5 text-[10px] text-slate-500">
          <Play className="h-3 w-3 text-accent" />
          Para disparar una alerta en vivo:{' '}
          <code className="mono text-accent">pnpm sim:heatwave</code> o{' '}
          <code className="mono text-accent">pnpm sim:power</code>
        </div>
      </Card>

      {alerts.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CheckCircle2 className="h-9 w-9 text-mint/70" />}
            title="No hay alertas con estos filtros"
            description="Cambia los filtros o deja que el simulador genere un evento con los escenarios de demo."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map((alert) => (
            <Card key={alert.id} className="overflow-hidden">
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
                <div
                  className={cn(
                    'mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                    alert.severity === 'CRITICAL'
                      ? 'border-rose/20 bg-rose/10 text-rose'
                      : alert.severity === 'WARNING'
                        ? 'border-amber/20 bg-amber/10 text-amber'
                        : 'border-accent/20 bg-accent/10 text-accent',
                  )}
                >
                  <AlertTriangle className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      {ruleTitle(alert.ruleCode)}
                    </h3>
                    <SeverityBadge severity={alert.severity} />
                    <AlertStatusBadge status={alert.status} />
                    <span className="font-mono text-[10px] text-slate-500">
                      {alert.location.code} · {alert.location.name}
                    </span>
                  </div>

                  <div className="mt-3 grid gap-2 text-[11px] text-slate-400 sm:grid-cols-3">
                    <div>
                      <span className="label block text-[9px]">Valor detectado</span>
                      <span className="mono mt-1 block text-sm text-white">
                        {formatVariableValue(alert.variable, alert.value)}
                      </span>
                    </div>
                    <div>
                      <span className="label block text-[9px]">Condición</span>
                      <span className="mt-1 block">{thresholdLabel(alert)}</span>
                    </div>
                    <div>
                      <span className="label block text-[9px]">Última detección</span>
                      <span className="mt-1 block">{formatRelative(alert.lastSeenAt)}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] text-slate-600">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Inicio: {formatDateTime(alert.firstSeenAt)}
                    </span>
                    {alert.acknowledgedBy ? (
                      <span className="flex items-center gap-1">
                        <UserCheck className="h-3 w-3" />
                        {alert.acknowledgedBy.name}
                      </span>
                    ) : null}
                    {alert.notes ? (
                      <span className="italic text-slate-500">{alert.notes}</span>
                    ) : null}
                  </div>

                  <details className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                    <summary className="cursor-pointer text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Runbook de acción
                    </summary>
                    <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-400">
                      {ruleRunbook(alert.ruleCode).map((step) => (
                        <li key={step} className="flex gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent/60" />
                          {step}
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
                  {canAct && alert.status === 'OPEN' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setSelected({ alert, action: 'ack' })}
                    >
                      Reconocer
                    </Button>
                  ) : null}
                  {canAct && alert.status !== 'RESOLVED' ? (
                    <Button
                      size="sm"
                      variant={alert.status === 'ACKNOWLEDGED' ? 'primary' : 'ghost'}
                      onClick={() => setSelected({ alert, action: 'resolve' })}
                    >
                      Resolver
                    </Button>
                  ) : null}
                  {!canAct ? (
                    <span className="rounded-lg border border-white/[0.06] px-2 py-1 text-[10px] text-slate-500">
                      Solo lectura
                    </span>
                  ) : null}
                </div>
              </div>
              {alert.status === 'OPEN' ? (
                <div className="h-0.5 w-full bg-gradient-to-r from-rose/70 via-rose/20 to-transparent" />
              ) : null}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={selected !== null}
        onClose={closeModal}
        title={selected?.action === 'ack' ? 'Reconocer alerta' : 'Resolver alerta'}
        description={
          selected
            ? `${ruleTitle(selected.alert.ruleCode)} · ${selected.alert.location.code}`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={closeModal}>
              Cancelar
            </Button>
            <Button
              onClick={submitAction}
              loading={action.isPending}
              variant={selected?.action === 'ack' ? 'secondary' : 'primary'}
            >
              {selected?.action === 'ack' ? 'Confirmar reconocimiento' : 'Marcar como resuelta'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-slate-500">
            {selected?.action === 'ack'
              ? 'Registra que el responsable ya vio la alerta. La condición puede seguir activa hasta que se normalice.'
              : 'Cierra la alerta cuando la condición haya sido atendida. La acción queda en la bitacora de auditoría.'}
          </p>
          <label className="block">
            <span className="label mb-2 block">Nota (opcional)</span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder="Ej. Se reviso el aire acondicionado y se registro la incidencia."
              className="w-full resize-none rounded-xl border border-white/10 bg-ink-950/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-accent/50 focus:ring-1 focus:ring-accent/30"
            />
          </label>
          {action.error ? (
            <p className="rounded-lg border border-rose/20 bg-rose/10 px-3 py-2 text-xs text-rose">
              {action.error.message}
            </p>
          ) : null}
          {selected ? (
            <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[10px] text-slate-500">
              <span
                className={cn('h-1.5 w-1.5 rounded-full', statusDotClass(selected.alert.severity))}
              />
              Valor: {formatVariableValue(selected.alert.variable, selected.alert.value)} ·{' '}
              {thresholdLabel(selected.alert)}
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
