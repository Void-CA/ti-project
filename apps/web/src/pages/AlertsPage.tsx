import type { AlertDto, AlertStatus, Severity } from '@ciberlab/contracts';
import { AlertTriangle, CheckCircle2, ChevronDown, RefreshCw } from 'lucide-react';
import { Fragment, useState } from 'react';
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
  formatNumber,
  formatRelative,
  formatTableDate,
  formatVariableValue,
  ruleRunbook,
  ruleTitle,
} from '@/lib/format';
import { useAlertAction, useAlerts, useMe } from '@/lib/queries';

const STATUS_FILTERS: Array<{ value: AlertStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Todas' },
  { value: 'OPEN', label: 'Abiertas' },
  { value: 'ACKNOWLEDGED', label: 'Reconocidas' },
  { value: 'RESOLVED', label: 'Resueltas' },
];

const SEVERITIES: Severity[] = ['CRITICAL', 'WARNING', 'INFO'];

function conditionLabel(alert: AlertDto): string {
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
  const [status, setStatus] = useState<AlertStatus | 'ALL'>('ALL');
  const [severity, setSeverity] = useState<Severity | ''>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<{ alert: AlertDto; action: 'ack' | 'resolve' } | null>(
    null,
  );
  const [note, setNote] = useState('');
  const alerts = useAlerts(status, severity || undefined);
  const action = useAlertAction();

  const canAct = me.data?.user.role === 'ADMIN' || me.data?.user.role === 'COORDINATOR';
  const rows = alerts.data ?? [];
  const openCount = rows.filter((alert) => alert.status === 'OPEN').length;
  const acknowledgedCount = rows.filter((alert) => alert.status === 'ACKNOWLEDGED').length;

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
      { onSuccess: () => closeModal() },
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Operación"
        title="Alertas"
        subtitle="Incidentes generados por el motor de reglas. Cada alerta conserva el valor detectado, el umbral y las acciones recomendadas."
        actions={
          <Button variant="secondary" size="sm" onClick={() => void alerts.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-neo-sunken px-2.5 py-1 font-sans text-[11px] text-ink-muted shadow-neo-inset-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-danger shadow-[0_0_6px_currentColor]" />
          <span className="tabular-nums text-ink">{openCount}</span> abiertas en la vista
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-neo-sunken px-2.5 py-1 font-sans text-[11px] text-ink-muted shadow-neo-inset-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-warn shadow-[0_0_6px_currentColor]" />
          <span className="tabular-nums text-ink">{acknowledgedCount}</span> reconocidas en la vista
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-neo-sunken px-2.5 py-1 font-sans text-[11px] text-ink-muted shadow-neo-inset-sm">
          <span className="tabular-nums text-ink">{rows.length}</span> resultados en la vista
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-neo-sunken px-2.5 py-1 font-sans text-[11px] text-ink-muted shadow-neo-inset-sm">
          Evaluación: <span className="tabular-nums text-ink">3</span> lecturas consecutivas
        </span>
      </div>

      <Card className="animate-fade-up">
        <div className="grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-center">
          <div className="segmented flex w-full">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setStatus(filter.value)}
                data-active={status === filter.value}
                className="segmented-item focus-ring flex h-9 items-center justify-center whitespace-nowrap px-2"
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="w-full sm:max-w-[220px] sm:justify-self-end">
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
        </div>
      </Card>

      <Card className="animate-fade-up">
        <CardHeader
          title="Bitácora de alertas"
          subtitle="Selecciona una fila para ver el detalle y el runbook"
        />
        {alerts.isLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : alerts.isError ? (
          <EmptyState
            icon={<AlertTriangle className="h-7 w-7 text-danger" />}
            title="No se pudieron cargar las alertas"
            description={alerts.error.message}
            action={
              <Button variant="secondary" onClick={() => void alerts.refetch()}>
                <RefreshCw className="h-4 w-4" />
                Reintentar
              </Button>
            }
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-7 w-7 text-ok" />}
            title="No hay alertas con estos filtros"
            description="Cambia el estado o la severidad para ampliar la consulta."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Severidad</th>
                  <th>Regla</th>
                  <th>Ubicación</th>
                  <th className="text-right">Valor</th>
                  <th>Estado</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {rows.map((alert) => {
                  const expanded = expandedId === alert.id;
                  return (
                    <Fragment key={alert.id}>
                      <tr
                        className="cursor-pointer"
                        onClick={() => setExpandedId(expanded ? null : alert.id)}
                      >
                        <td className="whitespace-nowrap font-mono text-[11px] text-ink-muted">
                          {formatTableDate(alert.lastSeenAt)}
                        </td>
                        <td>
                          <SeverityBadge severity={alert.severity} />
                        </td>
                        <td>
                          <span className="font-sans font-medium text-ink">
                            {ruleTitle(alert.ruleCode)}
                          </span>
                          <span className="mt-0.5 block font-sans text-[11px] text-ink-muted">
                            {conditionLabel(alert)}
                          </span>
                        </td>
                        <td>
                          <span className="font-mono text-[11px] text-ink">
                            {alert.location.code}
                          </span>
                          <span className="mt-0.5 block font-sans text-[11px] text-ink-muted">
                            {alert.location.name}
                          </span>
                        </td>
                        <td className="text-right font-sans tabular-nums">
                          {formatVariableValue(alert.variable, alert.value)}
                        </td>
                        <td>
                          <AlertStatusBadge status={alert.status} />
                        </td>
                        <td className="text-right">
                          <span
                            className={cn(
                              'inline-flex text-ink-muted transition-transform duration-300 ease-soft',
                              expanded && 'rotate-180',
                            )}
                          >
                            <ChevronDown className="ml-auto h-4 w-4" />
                          </span>
                        </td>
                      </tr>
                      {expanded ? (
                        <tr key={`${alert.id}-detail`} className="hover:bg-transparent">
                          <td colSpan={7} className="p-0">
                            <div className="m-2 animate-fade-in rounded-lg bg-neo-sunken/60 p-3 shadow-neo-inset-sm">
                              <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
                                <div>
                                  <p className="font-display text-[12px] text-ink-strong">
                                    Acciones recomendadas
                                  </p>
                                  <ul className="mt-2 space-y-1.5 font-sans text-[11px] leading-relaxed text-ink-muted">
                                    {ruleRunbook(alert.ruleCode).map((step) => (
                                      <li key={step} className="flex gap-2">
                                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand" />
                                        {step}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                                <div className="space-y-2 font-sans text-[11px] text-ink-muted">
                                  <p>
                                    <span className="font-medium text-ink">Primera detección:</span>{' '}
                                    {formatTableDate(alert.firstSeenAt)}
                                  </p>
                                  <p>
                                    <span className="font-medium text-ink">Última detección:</span>{' '}
                                    {formatRelative(alert.lastSeenAt)}
                                  </p>
                                  <p>
                                    <span className="font-medium text-ink">Responsable:</span>{' '}
                                    {alert.acknowledgedBy?.name ?? 'Sin asignar'}
                                  </p>
                                  {alert.notes ? (
                                    <p>
                                      <span className="font-medium text-ink">Nota:</span>{' '}
                                      {alert.notes}
                                    </p>
                                  ) : null}
                                  {canAct && alert.status !== 'RESOLVED' ? (
                                    <div className="flex gap-2 pt-2">
                                      {alert.status === 'OPEN' ? (
                                        <Button
                                          size="sm"
                                          variant="secondary"
                                          onClick={(event) => {
                                            event.stopPropagation();
                                            setSelected({ alert, action: 'ack' });
                                          }}
                                        >
                                          Reconocer
                                        </Button>
                                      ) : null}
                                      <Button
                                        size="sm"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          setSelected({ alert, action: 'resolve' });
                                        }}
                                      >
                                        Resolver
                                      </Button>
                                    </div>
                                  ) : (
                                    <p className="pt-1 text-ink-muted">
                                      {alert.status === 'RESOLVED'
                                        ? 'Alerta cerrada.'
                                        : 'Tu rol es de solo lectura.'}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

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
          <p className="text-[12px] leading-relaxed text-ink-muted">
            {selected?.action === 'ack'
              ? 'Registra que el responsable ya revisó la alerta. La condición puede seguir activa hasta que se normalice.'
              : 'Cierra la alerta cuando la condición haya sido atendida. La acción queda en la bitácora de auditoría.'}
          </p>
          <label className="block">
            <span className="label mb-1.5 block">Nota (opcional)</span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder="Ej. Se revisó el aire acondicionado y se registró la incidencia."
              className="w-full resize-none rounded-lg border border-transparent bg-neo-sunken px-3 py-2.5 font-sans text-[13px] text-ink shadow-neo-inset-sm transition-all duration-200 ease-soft placeholder:text-ink-soft hover:shadow-neo-inset focus:border-brand/40 focus:bg-neo-raised focus:shadow-neo-inset focus:ring-2 focus:ring-brand/20"
            />
          </label>
          {action.error ? (
            <p className="rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-[12px] text-danger shadow-neo-xs">
              {action.error.message}
            </p>
          ) : null}
          {selected ? (
            <p className="rounded-lg bg-neo-sunken/60 px-3 py-2 font-sans text-[11px] text-ink-muted shadow-neo-inset-sm">
              Valor detectado:{' '}
              <span className="tabular-nums text-ink">
                {formatVariableValue(selected.alert.variable, selected.alert.value)}
              </span>{' '}
              · {conditionLabel(selected.alert)}
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
