import {
  VARIABLE_META,
  type ThresholdDto,
  type Variable,
  type VariableSummary,
} from '@ciberlab/contracts';
import { AlertTriangle, ArrowRight, CheckCircle2, History, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MiniSparkline, VariableChart } from '@/components/charts';
import { SeverityBadge, AlertStatusBadge } from '@/components/StatusBadge';
import { Button, Card, CardHeader, EmptyState, PageHeader, Skeleton } from '@/components/ui';
import { VARIABLE_COLORS, VariableIcon } from '@/components/VariableIcon';
import { cn } from '@/lib/cn';
import {
  formatCurrency,
  formatNumber,
  formatRelative,
  formatVariableValue,
  ruleTitle,
  statusLabel,
  statusTextClass,
  trendLabel,
} from '@/lib/format';
import { useAlerts, useSummary } from '@/lib/queries';

const VARIABLES: Variable[] = ['TEMPERATURE', 'HUMIDITY', 'OCCUPANCY', 'POWER'];

function rangeLabel(variable: Variable, threshold?: ThresholdDto): string {
  if (!threshold) return 'Sin rango';
  const meta = VARIABLE_META[variable];

  if (variable === 'OCCUPANCY') return `Capacidad ${formatNumber(threshold.max, 0)}`;
  if (variable === 'POWER') return `Umbral ${formatNumber(threshold.max, 0)} ${meta.unit}`;
  if (threshold.min !== null && threshold.max !== null) {
    return `${formatNumber(threshold.min, meta.decimals)}–${formatNumber(threshold.max, meta.decimals)} ${meta.unit}`;
  }
  return 'Sin rango';
}

function KpiCard({
  variable,
  summary,
  threshold,
}: {
  variable: Variable;
  summary: VariableSummary;
  threshold?: ThresholdDto;
}) {
  const meta = VARIABLE_META[variable];
  const color = VARIABLE_COLORS[variable];
  const abnormal = summary.status !== 'NORMAL';

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-md border"
            style={{ borderColor: `${color}33`, backgroundColor: `${color}12`, color }}
          >
            <VariableIcon variable={variable} />
          </span>
          <div>
            <p className="text-[12px] font-medium text-ink">{meta.label}</p>
            <p className="mt-0.5 text-[10px] text-ink-muted">{rangeLabel(variable, threshold)}</p>
          </div>
        </div>
        <span className="text-[10px] text-ink-soft">24 h</span>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="mono text-[26px] font-semibold leading-none text-ink-strong">
            {summary.current === null ? '—' : formatNumber(summary.current, meta.decimals)}
            <span className="ml-1 text-[12px] font-normal text-ink-muted">{meta.unit}</span>
          </p>
          <p
            className={cn(
              'mt-1.5 text-[11px]',
              abnormal ? statusTextClass(summary.status) : 'text-ink-soft',
            )}
          >
            {abnormal
              ? `${statusLabel(summary.status)} · fuera de rango`
              : trendLabel(summary.trend)}
          </p>
        </div>
        <div className="w-24">
          <MiniSparkline data={summary.series.slice(-36)} color={color} />
        </div>
      </div>
    </Card>
  );
}

export default function OverviewPage() {
  const summary = useSummary();
  const alerts = useAlerts('ALL');

  if (summary.isLoading) {
    return (
      <div>
        <Skeleton className="mb-5 h-14 w-2/3" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-3">
          <Skeleton className="h-64 xl:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (summary.isError || !summary.data) {
    return (
      <Card className="mx-auto max-w-xl">
        <EmptyState
          icon={<AlertTriangle className="h-7 w-7" />}
          title="No se pudo cargar el resumen"
          description="Verifica que la API y la base de datos estén activas y vuelve a intentarlo."
          action={
            <Button variant="secondary" onClick={() => void summary.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Reintentar
            </Button>
          }
        />
      </Card>
    );
  }

  const data = summary.data;
  const thresholdMap = new Map(data.thresholds.map((threshold) => [threshold.variable, threshold]));
  const activeAlerts = (alerts.data ?? []).filter((alert) => alert.status !== 'RESOLVED');
  const power = data.variables.POWER;
  const powerThreshold = thresholdMap.get('POWER');
  const powerRatio = Math.min(
    100,
    Math.max(0, ((power.current ?? 0) / (powerThreshold?.max ?? 1)) * 100),
  );

  return (
    <div>
      <PageHeader
        eyebrow="Panel de control"
        title="Resumen del laboratorio"
        subtitle="Estado actual de las cuatro variables monitoreadas y de las alertas generadas por el motor de reglas."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void summary.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </Button>
            <Link
              to="/historico"
              className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3 text-[11px] font-medium text-white hover:bg-brand-dark"
            >
              <History className="h-3.5 w-3.5" />
              Histórico
            </Link>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-muted">
        <span className={data.activeAlerts > 0 ? 'font-medium text-warn' : 'font-medium text-ok'}>
          {data.activeAlerts === 0 ? 'Sin alertas activas' : `${data.activeAlerts} alertas activas`}
        </span>
        <span className="text-ink-soft">|</span>
        <span>
          {data.locations.filter((location) => location.status !== 'NORMAL').length} ubicaciones
          fuera de rango
        </span>
        <span className="text-ink-soft">|</span>
        <span>Última lectura: {data.lastReadingAt ? formatRelative(data.lastReadingAt) : '—'}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {VARIABLES.map((variable) => (
          <KpiCard
            key={variable}
            variable={variable}
            summary={data.variables[variable]}
            threshold={thresholdMap.get(variable)}
          />
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Variables monitoreadas"
            subtitle="Valores actuales y estadísticas de las últimas 24 horas"
            action={
              <Link
                to="/historico"
                className="focus-ring inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-brand hover:bg-brand-light"
              >
                Ver histórico
                <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Variable</th>
                  <th className="text-right">Actual</th>
                  <th className="text-right">Mín. 24 h</th>
                  <th className="text-right">Máx. 24 h</th>
                  <th className="text-right">Promedio</th>
                  <th>Rango configurado</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {VARIABLES.map((variable) => {
                  const item = data.variables[variable];
                  const threshold = thresholdMap.get(variable);
                  return (
                    <tr key={variable}>
                      <td>
                        <span className="flex items-center gap-2 font-medium">
                          <VariableIcon variable={variable} className="h-3.5 w-3.5 text-ink-soft" />
                          {VARIABLE_META[variable].label}
                        </span>
                      </td>
                      <td className="mono text-right">
                        {formatVariableValue(variable, item.current)}
                      </td>
                      <td className="mono text-right text-ink-muted">
                        {formatVariableValue(variable, item.min24h)}
                      </td>
                      <td className="mono text-right text-ink-muted">
                        {formatVariableValue(variable, item.max24h)}
                      </td>
                      <td className="mono text-right text-ink-muted">
                        {formatVariableValue(variable, item.avg24h)}
                      </td>
                      <td className="text-[11px] text-ink-muted">
                        {rangeLabel(variable, threshold)}
                      </td>
                      <td>
                        {item.status === 'NORMAL' ? (
                          <span className="text-[11px] text-ink-soft">—</span>
                        ) : (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 text-[11px] font-medium',
                              statusTextClass(item.status),
                            )}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            {statusLabel(item.status)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line px-3 py-2 text-[10px] text-ink-soft">
            — = dentro del rango configurado. Las alertas se generan tras 3 lecturas consecutivas.
          </p>
        </Card>

        <Card>
          <CardHeader
            title="Energía del día"
            subtitle="Integración de potencia del medidor general"
          />
          <div className="p-4">
            <p className="text-[11px] text-ink-muted">Consumo acumulado</p>
            <p className="mono mt-1 text-[28px] font-semibold leading-none text-ink-strong">
              {formatNumber(data.energy.kwhToday, 2)}
              <span className="ml-1 text-[12px] font-normal text-ink-muted">kWh</span>
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">
              {formatCurrency(data.energy.costToday, data.energy.currency)} · tarifa{' '}
              {formatCurrency(data.energy.tariff, data.energy.currency)}/kWh
            </p>

            <div className="mt-5">
              <div className="flex items-center justify-between text-[10px] text-ink-muted">
                <span>Potencia actual</span>
                <span className="mono">{formatVariableValue('POWER', power.current)}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={cn('h-full rounded-full', powerRatio > 90 ? 'bg-danger' : 'bg-brand')}
                  style={{ width: `${powerRatio}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-ink-soft">
                <span>0 W</span>
                <span>{rangeLabel('POWER', powerThreshold)}</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <div className="rounded-md border border-line bg-slate-50 px-3 py-2">
                <p className="text-[10px] text-ink-muted">Promedio 24 h</p>
                <p className="mono mt-1 text-[12px] text-ink">
                  {formatVariableValue('POWER', power.avg24h)}
                </p>
              </div>
              <div className="rounded-md border border-line bg-slate-50 px-3 py-2">
                <p className="text-[10px] text-ink-muted">Pico 24 h</p>
                <p className="mono mt-1 text-[12px] text-ink">
                  {formatVariableValue('POWER', power.max24h)}
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {VARIABLES.map((variable) => {
          const item = data.variables[variable];
          const meta = VARIABLE_META[variable];
          return (
            <Card key={variable}>
              <CardHeader
                title={meta.label}
                subtitle={
                  variable === 'OCCUPANCY'
                    ? 'Suma de puestos · últimas 24 h'
                    : variable === 'POWER'
                      ? 'Medidor general · últimas 24 h'
                      : 'Promedio de zonas · últimas 24 h'
                }
                action={
                  <span className="mono text-[11px] text-ink-muted">
                    {formatVariableValue(variable, item.current)}
                  </span>
                }
              />
              <div className="p-3">
                <VariableChart summary={item} height={220} />
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Alertas activas"
          subtitle="Incidentes abiertos o reconocidos por el motor de reglas"
          action={
            <Link
              to="/alertas"
              className="focus-ring inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-brand hover:bg-brand-light"
            >
              Ver todas
              <ArrowRight className="h-3 w-3" />
            </Link>
          }
        />
        {alerts.isLoading ? (
          <div className="p-4">
            <Skeleton className="h-24" />
          </div>
        ) : activeAlerts.length === 0 ? (
          <div className="flex items-center gap-2 px-4 py-8 text-[12px] text-ink-muted">
            <CheckCircle2 className="h-4 w-4 text-ok" />
            Sin alertas activas. El motor seguirá evaluando cada lectura.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Severidad</th>
                  <th>Regla</th>
                  <th>Ubicación</th>
                  <th>Valor</th>
                  <th>Última detección</th>
                  <th>Estado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {activeAlerts.slice(0, 6).map((alert) => (
                  <tr key={alert.id}>
                    <td>
                      <SeverityBadge severity={alert.severity} />
                    </td>
                    <td className="font-medium">{ruleTitle(alert.ruleCode)}</td>
                    <td className="text-ink-muted">{alert.location.code}</td>
                    <td className="mono">{formatVariableValue(alert.variable, alert.value)}</td>
                    <td className="text-ink-muted">{formatRelative(alert.lastSeenAt)}</td>
                    <td>
                      <AlertStatusBadge status={alert.status} />
                    </td>
                    <td className="text-right">
                      <Link
                        to="/alertas"
                        className="text-[11px] font-medium text-brand hover:underline"
                      >
                        Revisar
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="mt-4">
        <CardHeader
          title="Estado por ubicación"
          subtitle="Últimos valores disponibles por zona y puesto"
          action={
            <Link
              to="/plano"
              className="focus-ring inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-brand hover:bg-brand-light"
            >
              Ver plano
              <ArrowRight className="h-3 w-3" />
            </Link>
          }
        />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Código</th>
                <th>Ubicación</th>
                <th>Variable principal</th>
                <th>Valor</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {data.locations.map((location) => {
                const firstVariable = (Object.keys(location.values) as Variable[])[0];
                const value = firstVariable ? location.values[firstVariable] : undefined;
                return (
                  <tr key={location.id}>
                    <td className="mono font-medium">{location.code}</td>
                    <td>{location.name}</td>
                    <td className="text-ink-muted">
                      {firstVariable ? VARIABLE_META[firstVariable].label : '—'}
                    </td>
                    <td className="mono">
                      {firstVariable ? formatVariableValue(firstVariable, value ?? null) : '—'}
                    </td>
                    <td>
                      {location.status === 'NORMAL' ? (
                        <span className="text-[11px] text-ink-soft">—</span>
                      ) : (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 text-[11px] font-medium',
                            statusTextClass(location.status),
                          )}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {statusLabel(location.status)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
