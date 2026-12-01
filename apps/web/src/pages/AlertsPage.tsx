import type { AlertDto, AlertStatus, Severity } from '@ciberlab/contracts';
import { CheckCircle2, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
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
    <div>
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

      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
        <span>{openCount} abiertas</span>
        <span className="text-ink-soft">|</span>
        <span>{acknowledgedCount} reconocidas</span>
        <span className="text-ink-soft">|</span>
        <span>{rows.length} resultados en la vista</span>
        <span className="text-ink-soft">|</span>
        <span>Evaluación: 3 lecturas consecutivas</span>
      </div>

      <Card className="mb-4">
        <div className="flex flex-wrap items-center gap-3 p-3">
          <div className="flex flex-wrap gap-1 rounded-md border border-line bg-surface p-0.5">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setStatus(filter.value)}
                className={cn(
                  'focus-ring rounded px-2.5 py-1.5 text-[11px] font-medium transition',
                  status === filter.value
                    ? 'bg-brand text-white'
                    : 'text-ink-muted hover:bg-slate-50 hover:text-ink',
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="w-48">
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

      <Card>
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
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-7 w-7 text-ok" />}
            title="No hay alertas con estos filtros"
            description="Cambia el estado o la severidad para ampliar la consulta."
          />
        ) : (
          <div className="overflow-x-auto">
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
                        <td className="whitespace-nowrap text-ink-muted">
                          {formatTableDate(alert.lastSeenAt)}
                        </td>
                        <td>
                          <SeverityBadge severity={alert.severity} />
                        </td>
                        <td>
                          <span className="font-medium text-ink">{ruleTitle(alert.ruleCode)}</span>
                          <span className="mt-0.5 block text-[11px] text-ink-muted">
                            {conditionLabel(alert)}
                          </span>
                        </td>
                        <td>
                          <span className="mono">{alert.location.code}</span>
                          <span className="mt-0.5 block text-[11px] text-ink-muted">
                            {alert.location.name}
                          </span>
                        </td>
                        <td className="mono text-right">
                          {formatVariableValue(alert.variable, alert.value)}
                        </td>
                        <td>
                          <AlertStatusBadge status={alert.status} />
                        </td>
                        <td className="text-right text-ink-soft">
                          {expanded ? (
                            <ChevronUp className="ml-auto h-4 w-4" />
                          ) : (
                            <ChevronDown className="ml-auto h-4 w-4" />
                          )}
                        </td>
                      </tr>
                      {expanded ? (
                        <tr key={`${alert.id}-detail`}>
                          <td colSpan={7} className="bg-slate-50">
                            <div className="grid gap-4 px-1 py-3 md:grid-cols-[1.2fr_1fr]">
                              <div>
                                <p className="text-[11px] font-semibold text-ink">
                                  Acciones recomendadas
                                </p>
                                <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-ink-muted">
                                  {ruleRunbook(alert.ruleCode).map((step) => (
                                    <li key={step} className="flex gap-2">
                                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand" />
                                      {step}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                              <div className="space-y-2 text-[11px] text-ink-muted">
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
                                  <p className="pt-1 text-ink-soft">
                                    {alert.status === 'RESOLVED'
                                      ? 'Alerta cerrada.'
                                      : 'Tu rol es de solo lectura.'}
                                  </p>
                                )}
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
            <span className="mb-1.5 block text-[11px] font-medium text-ink-muted">
              Nota (opcional)
            </span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder="Ej. Se revisó el aire acondicionado y se registró la incidencia."
              className="w-full resize-none rounded-md border border-line bg-surface px-2.5 py-2 text-[13px] text-ink placeholder:text-ink-soft focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </label>
          {action.error ? (
            <p className="rounded-md border border-danger-border bg-danger-bg px-2.5 py-2 text-[12px] text-danger">
              {action.error.message}
            </p>
          ) : null}
          {selected ? (
            <p className="rounded-md border border-line bg-slate-50 px-2.5 py-2 text-[11px] text-ink-muted">
              Valor detectado: {formatVariableValue(selected.alert.variable, selected.alert.value)}{' '}
              · {conditionLabel(selected.alert)}
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
