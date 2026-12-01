import { VARIABLE_META, type LocationSummary, type Variable } from '@ciberlab/contracts';
import { AlertTriangle, ArrowUpRight, MapPin, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FloorPlan } from '@/components/FloorPlan';
import { LiveDot, StatusBadge } from '@/components/StatusBadge';
import { Button, Card, CardHeader, EmptyState, PageHeader, Skeleton } from '@/components/ui';
import { VariableIcon } from '@/components/VariableIcon';
import { cn } from '@/lib/cn';
import { formatNumber, statusDotClass } from '@/lib/format';
import { useSummary } from '@/lib/queries';

const VARIABLE_ORDER: Variable[] = ['TEMPERATURE', 'HUMIDITY', 'OCCUPANCY', 'POWER'];

function typeLabel(type: LocationSummary['type']): string {
  if (type === 'ZONE') return 'Zona ambiental';
  if (type === 'WORKSTATION') return 'Puesto de trabajo';
  return 'Medidor general';
}

function primaryValue(location: LocationSummary): string {
  if (location.type === 'ZONE') {
    const value = location.values.TEMPERATURE;
    return value === undefined ? '--' : `${formatNumber(value, 1)} \u00b0C`;
  }
  if (location.type === 'WORKSTATION') {
    const value = location.values.OCCUPANCY;
    return value === undefined ? '--' : `${formatNumber(value, 0)} pers.`;
  }
  const value = location.values.POWER;
  return value === undefined ? '--' : `${formatNumber(value, 0)} W`;
}

export default function FloorPlanPage() {
  const summary = useSummary();
  const [selectedCode, setSelectedCode] = useState<string | null>('Z01');

  if (summary.isLoading) {
    return (
      <div>
        <Skeleton className="mb-6 h-16 w-2/3" />
        <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <Skeleton className="h-[560px]" />
          <Skeleton className="h-[560px]" />
        </div>
      </div>
    );
  }

  if (summary.isError || !summary.data) {
    return (
      <Card className="mx-auto max-w-xl">
        <EmptyState
          icon={<AlertTriangle className="h-8 w-8" />}
          title="No se pudo cargar el plano"
          description="La API no respondió. Verifica los contenedores y vuelve a intentarlo."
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
  const selected =
    data.locations.find((location) => location.code === selectedCode) ?? data.locations[0];
  const presentVariables = selected
    ? VARIABLE_ORDER.filter((variable) => selected.values[variable] !== undefined)
    : [];
  const counts = {
    normal: data.locations.filter((location) => location.status === 'NORMAL').length,
    warning: data.locations.filter((location) => location.status === 'WARNING').length,
    critical: data.locations.filter((location) => location.status === 'CRITICAL').length,
  };

  return (
    <div>
      <PageHeader
        eyebrow="Vista espacial"
        title="Plano vivo del laboratorio"
        subtitle="Cada zona y puesto resume su estado actual. El plano es esquemático: fue diseñado para esta simulación y no representa medidas exactas."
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

      <div className="grid items-start gap-4 xl:grid-cols-[1.65fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader
            title="Planta esquemática"
            subtitle="Zona 01 electrónica · Zona 02 cómputo · cuatro puestos de trabajo"
            action={
              <div className="flex items-center gap-3 text-[10px] text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-mint" /> Normal
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber" /> Advertencia
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose" /> Crítico
                </span>
              </div>
            }
          />
          <div className="p-3 sm:p-4">
            <FloorPlan
              locations={data.locations}
              selectedCode={selected?.code}
              onSelect={setSelectedCode}
            />
          </div>
        </Card>

        <div className="space-y-4">
          {selected ? (
            <Card>
              <CardHeader
                title={selected.name}
                subtitle={`${selected.code} · ${typeLabel(selected.type)}`}
                action={<StatusBadge status={selected.status} />}
              />
              <div className="space-y-2 p-5">
                {presentVariables.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Sin lecturas recientes en esta ubicación.
                  </p>
                ) : (
                  presentVariables.map((variable) => {
                    const value = selected.values[variable];
                    if (value === undefined) return null;

                    return (
                      <div
                        key={variable}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"
                      >
                        <span className="flex items-center gap-2.5 text-xs text-slate-400">
                          <VariableIcon variable={variable} className="h-4 w-4 text-slate-500" />
                          {VARIABLE_META[variable].label}
                        </span>
                        <span className="mono text-sm font-semibold text-white">
                          {formatNumber(value, VARIABLE_META[variable].decimals)}
                          <span className="ml-1 text-[10px] font-normal text-slate-500">
                            {VARIABLE_META[variable].unit}
                          </span>
                        </span>
                      </div>
                    );
                  })
                )}

                <div className="flex items-center gap-2 pt-2 text-[10px] text-slate-600">
                  <MapPin className="h-3 w-3" />
                  Posición en el plano: {selected.x}, {selected.y}
                </div>
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="Estado del plano" subtitle="Resumen de ubicaciones monitoreadas" />
            <div className="grid grid-cols-3 gap-2 p-4">
              <div className="rounded-xl border border-mint/15 bg-mint/5 p-3 text-center">
                <p className="mono text-2xl font-semibold text-mint">{counts.normal}</p>
                <p className="label mt-1 text-[9px]">Normal</p>
              </div>
              <div className="rounded-xl border border-amber/15 bg-amber/5 p-3 text-center">
                <p className="mono text-2xl font-semibold text-amber">{counts.warning}</p>
                <p className="label mt-1 text-[9px]">Advertencia</p>
              </div>
              <div className="rounded-xl border border-rose/15 bg-rose/5 p-3 text-center">
                <p className="mono text-2xl font-semibold text-rose">{counts.critical}</p>
                <p className="label mt-1 text-[9px]">Crítico</p>
              </div>
            </div>
            <div className="border-t border-white/[0.05] px-4 py-2.5 text-[10px] text-slate-500">
              Los colores se actualizan cada 5 segundos con la última lectura recibida.
            </div>
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Ubicaciones monitoreadas"
          subtitle={`${data.locations.length} nodos en el plano`}
          action={
            <Link
              to="/alertas"
              className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-accent hover:bg-accent/10"
            >
              Alertas
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          }
        />
        <div className="grid gap-2 p-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.locations.map((location) => {
            const active = location.code === selected?.code;
            return (
              <button
                key={location.id}
                type="button"
                onClick={() => setSelectedCode(location.code)}
                className={cn(
                  'focus-ring rounded-xl border px-3 py-2.5 text-left transition',
                  active
                    ? 'border-accent/25 bg-accent/5'
                    : 'border-white/[0.06] bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.04]',
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        'h-2 w-2 shrink-0 rounded-full',
                        statusDotClass(location.status),
                      )}
                    />
                    <span className="mono text-[10px] text-slate-500">{location.code}</span>
                    <span className="truncate text-[11px] font-semibold text-slate-200">
                      {location.name}
                    </span>
                  </span>
                  <span className="mono shrink-0 text-[10px] text-slate-400">
                    {primaryValue(location)}
                  </span>
                </span>
                <span className="mt-1 block pl-4 text-[10px] text-slate-500">
                  {typeLabel(location.type)}
                </span>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
