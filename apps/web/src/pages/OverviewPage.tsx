import {
  VARIABLE_META,
  type EnergySummary,
  type ThresholdDto,
  type Variable,
  type VariableSummary,
} from '@ciberlab/contracts';
import { AlertTriangle, ArrowUpRight, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ClimateChart, MiniSparkline, PowerChart } from '@/components/charts';
import { FloorPlan } from '@/components/FloorPlan';
import { LiveDot, SeverityBadge, StatusBadge } from '@/components/StatusBadge';
import { Button, Card, CardHeader, EmptyState, PageHeader, Skeleton } from '@/components/ui';
import { VARIABLE_COLORS, VariableIcon } from '@/components/VariableIcon';
import { cn } from '@/lib/cn';
import {
  formatCurrency,
  formatNumber,
  formatRelative,
  formatVariableValue,
  ruleTitle,
  statusDotClass,
  trendLabel,
} from '@/lib/format';
import { useAlerts, useSummary } from '@/lib/queries';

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

  return (
    <Card className="relative overflow-hidden p-5">
      <div
        className="absolute inset-x-0 top-0 h-px"
        style={{ background: `linear-gradient(90deg, transparent, ${color}80, transparent)` }}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{ borderColor: `${color}33`, backgroundColor: `${color}12`, color }}
          >
            <VariableIcon variable={variable} className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-200">{meta.label}</p>
            <p className="label mt-0.5 text-[9px]">
              {variable === 'OCCUPANCY'
                ? 'Suma de puestos'
                : variable === 'POWER'
                  ? 'Medidor general'
                  : 'Promedio de zonas'}
            </p>
          </div>
        </div>
        <StatusBadge status={summary.status} />
      </div>

      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="mono text-3xl font-semibold tracking-tight text-white">
              {summary.current === null ? '--' : formatNumber(summary.current, meta.decimals)}
            </span>
            <span className="text-xs text-slate-500">{meta.unit}</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">{trendLabel(summary.trend)}</p>
        </div>
        <div className="w-28">
          <MiniSparkline data={summary.series.slice(-36)} color={color} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/[0.05] pt-3">
        <div>
          <p className="label text-[9px]">Min 24h</p>
          <p className="mono mt-1 text-[11px] text-slate-300">
            {formatVariableValue(variable, summary.min24h)}
          </p>
        </div>
        <div>
          <p className="label text-[9px]">Promedio</p>
          <p className="mono mt-1 text-[11px] text-slate-300">
            {formatVariableValue(variable, summary.avg24h)}
          </p>
        </div>
        <div>
          <p className="label text-[9px]">Max 24h</p>
          <p className="mono mt-1 text-[11px] text-slate-300">
            {formatVariableValue(variable, summary.max24h)}
          </p>
        </div>
      </div>

      {variable === 'OCCUPANCY' && threshold?.max !== null && threshold?.max !== undefined ? (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-violet/15 bg-violet/5 px-2.5 py-2">
          <span className="text-[10px] text-slate-500">Aforo configurado</span>
          <span className="mono text-[11px] text-violet">
            {formatNumber(threshold.max, 0)} personas
          </span>
        </div>
      ) : null}
    </Card>
  );
}

function EnergyCard({
  energy,
  power,
  threshold,
}: {
  energy: EnergySummary;
  power: VariableSummary;
  threshold?: ThresholdDto;
}) {
  const current = power.current ?? 0;
  const max = threshold?.max ?? 1;
  const ratio = Math.min(100, Math.max(0, (current / max) * 100));

  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Energía y demanda"
        subtitle="Integración de potencia durante el dia"
        action={<ShieldCheck className="h-4 w-4 text-mint" />}
      />
      <div className="flex flex-1 flex-col p-5">
        <p className="label">Consumo acumulado hoy</p>
        <p className="mono mt-2 text-4xl font-semibold tracking-tight text-white">
          {formatNumber(energy.kwhToday, 2)}
          <span className="ml-1 text-sm font-normal text-slate-500">kWh</span>
        </p>
        <p className="mt-1 text-xs text-amber">
          {formatCurrency(energy.costToday, energy.currency)} · tarifa{' '}
          {formatCurrency(energy.tariff, energy.currency)}/kWh
        </p>

        <div className="mt-6">
          <div className="flex items-center justify-between text-[10px] text-slate-500">
            <span>Potencia instantanea</span>
            <span className="mono text-slate-300">{formatNumber(current, 0)} W</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                ratio > 90
                  ? 'bg-gradient-to-r from-amber to-rose'
                  : 'bg-gradient-to-r from-mint to-amber',
              )}
              style={{ width: `${ratio}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-slate-600">
            <span>0 W</span>
            <span>Umbral {formatNumber(threshold?.max ?? null, 0)} W</span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
            <p className="label text-[9px]">Promedio 24h</p>
            <p className="mono mt-1 text-xs text-slate-200">
              {formatVariableValue('POWER', power.avg24h)}
            </p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
            <p className="label text-[9px]">Pico 24h</p>
            <p className="mono mt-1 text-xs text-slate-200">
              {formatVariableValue('POWER', power.max24h)}
            </p>
          </div>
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
        <Skeleton className="mb-6 h-16 w-2/3" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-56" />
          ))}
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-3">
          <Skeleton className="h-80 xl:col-span-2" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (summary.isError || !summary.data) {
    return (
      <Card className="mx-auto max-w-xl">
        <EmptyState
          icon={<AlertTriangle className="h-8 w-8" />}
          title="No se pudo cargar el resumen"
          description="Verifica que la API y la base de datos esten activas. Luego vuelve a intentarlo."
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
  const variables: Variable[] = ['TEMPERATURE', 'HUMIDITY', 'OCCUPANCY', 'POWER'];
  const power = data.variables.POWER;

  return (
    <div>
      <PageHeader
        eyebrow="Centro de operaciones"
        title="Resumen operativo"
        subtitle="Estado actual, tendencia de las últimas 24 horas y alertas activas del Laboratorio de Cibernética Electrónica."
        actions={
          <>
            <div className="flex items-center gap-2 rounded-full border border-mint/20 bg-mint/5 px-3 py-1.5">
              <LiveDot />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-mint">
                En vivo
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void summary.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
        <span>
          Última lectura:{' '}
          <span className="text-slate-300">
            {data.lastReadingAt ? formatRelative(data.lastReadingAt) : 'sin datos'}
          </span>
        </span>
        <span className="font-mono">
          {data.activeAlerts} alertas activas · {data.locations.length} ubicaciones
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {variables.map((variable) => (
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
            title="Clima del laboratorio"
            subtitle="Temperatura promedio de zonas y humedad relativa · 24 h"
            action={
              <div className="flex items-center gap-3 text-[10px] text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#fb923c]" /> Temperatura
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#38bdf8]" /> Humedad
                </span>
              </div>
            }
          />
          <div className="p-4">
            <ClimateChart
              temperature={data.variables.TEMPERATURE}
              humidity={data.variables.HUMIDITY}
            />
          </div>
        </Card>

        <EnergyCard energy={data.energy} power={power} threshold={thresholdMap.get('POWER')} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Consumo eléctrico"
            subtitle="Potencia del medidor general · 24 h"
            action={
              <span className="font-mono text-[10px] text-amber">
                {formatNumber(power.current, 0)} W
              </span>
            }
          />
          <div className="p-4">
            <PowerChart summary={power} />
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader
            title="Alertas activas"
            subtitle={`${activeAlerts.length} sin resolver`}
            action={
              <Link
                to="/alertas"
                className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-accent hover:bg-accent/10"
              >
                Ver todas
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="flex-1">
            {alerts.isLoading ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
              </div>
            ) : activeAlerts.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-9 w-9 text-mint/70" />}
                title="Todo en orden"
                description="No hay alertas activas en este momento. El sistema seguira evaluando cada lectura."
              />
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {activeAlerts.slice(0, 5).map((alert) => (
                  <Link
                    key={alert.id}
                    to="/alertas"
                    className="flex items-start gap-3 px-5 py-3 transition hover:bg-white/[0.02]"
                  >
                    <span
                      className={cn(
                        'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                        statusDotClass(alert.severity),
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-200">
                        {ruleTitle(alert.ruleCode)}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {alert.location.code} · {formatRelative(alert.lastSeenAt)}
                      </p>
                    </div>
                    <SeverityBadge severity={alert.severity} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card className="mt-4 overflow-hidden">
        <CardHeader
          title="Plano vivo del laboratorio"
          subtitle="Estado por zona y puesto de trabajo · datos simulados"
          action={
            <Link
              to="/plano"
              className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-accent hover:bg-accent/10"
            >
              Abrir plano
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          }
        />
        <Link
          to="/plano"
          className="focus-ring mx-auto block max-w-4xl p-3 sm:p-4"
          aria-label="Abrir plano vivo"
        >
          <FloorPlan compact locations={data.locations} />
        </Link>
      </Card>
    </div>
  );
}
