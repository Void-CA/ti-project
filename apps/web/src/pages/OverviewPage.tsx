import {
  VARIABLE_META,
  type ThresholdDto,
  type Variable,
  type VariableSummary,
} from '@ciberlab/contracts';
import { AlertTriangle, ArrowRight, Bell, History, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MiniSparkline, VariableChart } from '@/components/charts';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  SectionHeader,
  Skeleton,
} from '@/components/ui';
import { VARIABLE_COLORS, VariableIcon } from '@/components/VariableIcon';
import { cn } from '@/lib/cn';
import {
  formatCurrency,
  formatNumber,
  formatVariableValue,
  statusLabel,
  statusTextClass,
  trendLabel,
} from '@/lib/format';
import { useSummary } from '@/lib/queries';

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
    <Card className="panel-interactive p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface shadow-neo-sm"
            style={{ backgroundColor: `${color}24`, color }}
          >
            <VariableIcon variable={variable} />
          </span>
          <div className="min-w-0">
            <p className="truncate font-sans text-[13px] text-ink">{meta.label}</p>
            <p className="mt-0.5 truncate font-sans text-[11px] text-ink-muted">
              {rangeLabel(variable, threshold)}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded bg-neo-sunken px-2 py-0.5 font-sans text-[11px] text-ink-muted">
          24 h
        </span>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="num text-[28px] text-ink-strong">
            {summary.current === null ? '—' : formatNumber(summary.current, meta.decimals)}
            <span className="ml-1 font-sans text-[13px] text-ink-muted">{meta.unit}</span>
          </p>
        </div>
        <div className="w-24 shrink-0 rounded-md bg-neo-sunken/50 px-1 py-1 shadow-neo-inset-sm">
          <MiniSparkline data={summary.series.slice(-36)} color={color} />
        </div>
      </div>

      <p
        className={cn(
          'mt-2 truncate font-sans leading-tight',
          abnormal ? 'text-[11px]' : 'text-[12px]',
          abnormal ? statusTextClass(summary.status) : 'text-ink-muted',
        )}
      >
        {abnormal ? `${statusLabel(summary.status)} · fuera de rango` : trendLabel(summary.trend)}
      </p>
    </Card>
  );
}

export default function OverviewPage() {
  const summary = useSummary();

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
      <Card className="mx-auto max-w-xl animate-fade-up">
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
  const power = data.variables.POWER;
  const powerThreshold = thresholdMap.get('POWER');
  const powerRatio = Math.min(
    100,
    Math.max(0, ((power.current ?? 0) / (powerThreshold?.max ?? 1)) * 100),
  );

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Panel de control"
        title="Resumen del laboratorio"
        subtitle="Estado actual de las cuatro variables monitoreadas, consumo eléctrico y alertas generadas por el motor de reglas."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void summary.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </Button>
            <Link
              to="/alertas"
              className="focus-ring press inline-flex h-8 items-center gap-1.5 rounded-lg border border-line/80 bg-surface px-3 font-sans text-[12px] tracking-wide text-brand-deeper shadow-neo-sm transition-colors duration-150 ease-soft hover:bg-neo-raised hover:shadow-neo-md"
            >
              <Bell className="h-3.5 w-3.5" />
              Alertas
              {data.activeAlerts > 0 ? (
                <span className="rounded bg-danger px-1.5 py-0.5 font-sans text-[11px] leading-none text-white">
                  {data.activeAlerts}
                </span>
              ) : null}
            </Link>
            <Link
              to="/historico"
              className="focus-ring press inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-br from-brand-dark to-brand-deeper px-3 font-sans text-[12px] tracking-wide text-white shadow-neo-sm transition-colors duration-150 ease-soft hover:shadow-neo-md"
            >
              <History className="h-3.5 w-3.5" />
              Histórico
            </Link>
          </>
        }
      />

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

      <SectionHeader
        index="01"
        title="Variables y consumo"
        description="Lecturas actuales, estadísticas de 24 h y consumo eléctrico del día."
        className="mt-6"
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2 animate-fade-up">
          <CardHeader
            title="Variables monitoreadas"
            subtitle="Valores actuales y estadísticas de las últimas 24 horas"
            action={
              <Link
                to="/historico"
                className="focus-ring inline-flex items-center gap-1 rounded px-2.5 py-1 text-[12px] text-brand-deeper transition-colors hover:bg-brand-light/70"
              >
                Ver histórico
                <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="overflow-x-auto rounded-lg">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Variable</th>
                  <th className="text-right">Actual</th>
                  <th className="hidden text-right md:table-cell">Mín. 24 h</th>
                  <th className="hidden text-right md:table-cell">Máx. 24 h</th>
                  <th className="hidden text-right md:table-cell">Promedio</th>
                  <th className="hidden md:table-cell">Rango configurado</th>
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
                      <td className="text-right font-sans tabular-nums">
                        {formatVariableValue(variable, item.current)}
                      </td>
                      <td className="hidden text-right font-sans tabular-nums text-ink-muted md:table-cell">
                        {formatVariableValue(variable, item.min24h)}
                      </td>
                      <td className="hidden text-right font-sans tabular-nums text-ink-muted md:table-cell">
                        {formatVariableValue(variable, item.max24h)}
                      </td>
                      <td className="hidden text-right font-sans tabular-nums text-ink-muted md:table-cell">
                        {formatVariableValue(variable, item.avg24h)}
                      </td>
                      <td className="hidden text-[12px] text-ink-muted md:table-cell">
                        {rangeLabel(variable, threshold)}
                      </td>
                      <td>
                        {item.status === 'NORMAL' ? (
                          <span className="text-[12px] text-ink-soft">—</span>
                        ) : (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 text-[12px] font-medium',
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
          <p className="border-t border-line px-3 py-2 text-[11px] text-ink-soft">
            — = dentro del rango configurado. Las alertas se generan tras 3 lecturas consecutivas.
          </p>
        </Card>

        <Card className="animate-fade-up">
          <CardHeader
            title="Energía del día"
            subtitle="Integración de potencia del medidor general"
          />
          <div className="p-4">
            <p className="label">Consumo acumulado</p>
            <p className="num mt-1.5 text-[28px] text-ink-strong">
              {formatNumber(data.energy.kwhToday, 2)}
              <span className="ml-1 font-sans text-[12px] text-ink-muted">kWh</span>
            </p>
            <p className="mt-1.5 font-sans text-[12px] text-ink-muted">
              {formatCurrency(data.energy.costToday, data.energy.currency)} · tarifa{' '}
              {formatCurrency(data.energy.tariff, data.energy.currency)}/kWh
            </p>

            <div className="mt-5">
              <div className="flex items-center justify-between gap-2 font-sans text-[11px] text-ink-muted">
                <span>Potencia actual</span>
                <span className="tabular-nums">{formatVariableValue('POWER', power.current)}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-neo-sunken shadow-neo-inset-sm">
                <div
                  className={cn(
                    'h-full rounded-full transition-[width] duration-700 ease-soft',
                    powerRatio > 90
                      ? 'bg-danger'
                      : 'bg-gradient-to-r from-brand-dark to-brand-deeper',
                  )}
                  style={{ width: `${powerRatio}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between font-sans text-[11px] text-ink-muted">
                <span>0 W</span>
                <span>{rangeLabel('POWER', powerThreshold)}</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-line/50 bg-neo-sunken/70 px-3 py-2 shadow-neo-inset-sm">
                <p className="label">Promedio 24 h</p>
                <p className="mt-1 font-sans text-[13px] tabular-nums text-ink">
                  {formatVariableValue('POWER', power.avg24h)}
                </p>
              </div>
              <div className="rounded-lg border border-line/50 bg-neo-sunken/70 px-3 py-2 shadow-neo-inset-sm">
                <p className="label">Pico 24 h</p>
                <p className="mt-1 font-sans text-[13px] tabular-nums text-ink">
                  {formatVariableValue('POWER', power.max24h)}
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <SectionHeader
        index="02"
        title="Tendencias 24 h"
        description="Evolución de cada variable con la última lectura como referencia."
        className="mt-6"
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {VARIABLES.map((variable) => {
          const item = data.variables[variable];
          const meta = VARIABLE_META[variable];
          return (
            <Card key={variable} className="animate-fade-up">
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
                  <span className="font-sans text-[12px] tabular-nums text-ink-muted">
                    {formatVariableValue(variable, item.current)}
                  </span>
                }
              />
              <div className="p-3">
                <VariableChart variable={variable} series={item.series} height={220} />
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
