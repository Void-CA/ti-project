import { VARIABLE_META, type LocationSummary, type Variable } from '@ciberlab/contracts';
import { AlertTriangle, ArrowRight, Box, Layers, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FloorPlan } from '@/components/FloorPlan';
import { FloorPlanIsometric } from '@/components/FloorPlanIsometric';
import { StatusBadge } from '@/components/StatusBadge';
import { Button, Card, CardHeader, EmptyState, PageHeader, Skeleton } from '@/components/ui';
import { VariableIcon } from '@/components/VariableIcon';
import { cn } from '@/lib/cn';
import { formatNumber, statusLabel, statusTextClass } from '@/lib/format';
import { useSummary } from '@/lib/queries';

const VARIABLE_ORDER: Variable[] = ['TEMPERATURE', 'HUMIDITY', 'OCCUPANCY', 'POWER'];

function typeLabel(type: LocationSummary['type']): string {
  if (type === 'ZONE') return 'Zona ambiental';
  if (type === 'WORKSTATION') return 'Puesto de trabajo';
  return 'Medidor general';
}

export default function FloorPlanPage() {
  const summary = useSummary();
  const [selectedCode, setSelectedCode] = useState<string | null>('Z01');
  const [view, setView] = useState<'2d' | '3d'>('2d');

  if (summary.isLoading) {
    return (
      <div>
        <Skeleton className="mb-5 h-14 w-2/3" />
        <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
          <Skeleton className="h-[520px]" />
          <Skeleton className="h-[520px]" />
        </div>
      </div>
    );
  }

  if (summary.isError || !summary.data) {
    return (
      <Card className="mx-auto w-full max-w-xl animate-fade-up">
        <EmptyState
          icon={<AlertTriangle className="h-7 w-7" />}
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
  const outsideRange = data.locations.filter((location) => location.status !== 'NORMAL').length;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Vista espacial"
        title="Plano del laboratorio"
        subtitle="Ubicación de sensores y puestos de trabajo. El esquema no está a escala y los valores corresponden a la última lectura disponible."
        actions={
          <>
            <span className="rounded-full bg-neo-sunken px-2.5 py-1 font-sans text-[11px] text-ink-muted shadow-neo-inset-sm">
              <span className="tabular-nums">{data.locations.length}</span> ubicaciones ·{' '}
              <span className="tabular-nums">{outsideRange}</span> fuera de rango
            </span>
            <Button variant="secondary" size="sm" onClick={() => void summary.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-4 xl:grid-cols-[1.7fr_1fr]">
        <Card className="animate-fade-up">
          <CardHeader
            title="Plano esquemático"
            subtitle="Zona 01 electrónica · Zona 02 cómputo · puestos P01–P04 · medidor general"
            action={
              <div className="segmented" role="group" aria-label="Vista del plano">
                <button
                  type="button"
                  onClick={() => setView('2d')}
                  data-active={view === '2d'}
                  className="segmented-item focus-ring flex h-8 items-center gap-1.5 whitespace-nowrap px-2.5"
                  aria-pressed={view === '2d'}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Plano 2D
                </button>
                <button
                  type="button"
                  onClick={() => setView('3d')}
                  data-active={view === '3d'}
                  className="segmented-item focus-ring flex h-8 items-center gap-1.5 whitespace-nowrap px-2.5"
                  aria-pressed={view === '3d'}
                >
                  <Box className="h-3.5 w-3.5" />
                  Vista 3D
                </button>
              </div>
            }
          />
          <div key={view} className="animate-fade-in p-3 sm:p-4">
            {view === '2d' ? (
              <FloorPlan
                locations={data.locations}
                selectedCode={selected?.code}
                onSelect={setSelectedCode}
              />
            ) : (
              <FloorPlanIsometric
                locations={data.locations}
                selectedCode={selected?.code}
                onSelect={setSelectedCode}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/60 px-4 py-2.5 font-sans text-[10px] text-ink-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-ok shadow-neo-xs" /> Normal
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-warn shadow-neo-xs" /> Advertencia
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-danger shadow-neo-xs" /> Crítica
            </span>
            <span className="ml-auto text-ink-muted/80">
              Selecciona un elemento para ver su detalle
            </span>
          </div>
        </Card>

        <div className="stagger space-y-4">
          {selected ? (
            <Card>
              <CardHeader
                title={selected.name}
                subtitle={`${selected.code} · ${typeLabel(selected.type)}`}
                action={<StatusBadge status={selected.status} />}
              />
              <div className="space-y-2 p-3">
                {presentVariables.length === 0 ? (
                  <p className="px-1 py-3 font-sans text-[12px] text-ink-muted">
                    Sin lecturas recientes en esta ubicación.
                  </p>
                ) : (
                  presentVariables.map((variable) => {
                    const value = selected.values[variable];
                    if (value === undefined) return null;
                    return (
                      <div
                        key={variable}
                        className="flex items-center justify-between gap-3 rounded-lg bg-neo-sunken/60 px-3 py-2 shadow-neo-inset-sm"
                      >
                        <span className="flex items-center gap-2 font-sans text-[12px] text-ink-muted">
                          <VariableIcon variable={variable} className="h-3.5 w-3.5 text-ink-soft" />
                          {VARIABLE_META[variable].label}
                        </span>
                        <span className="font-sans text-[13px] tabular-nums text-ink-strong">
                          {formatNumber(value, VARIABLE_META[variable].decimals)}
                          <span className="ml-1 font-sans text-[10px] text-ink-muted">
                            {VARIABLE_META[variable].unit}
                          </span>
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="Convenciones" subtitle="Código de color para interpretar el plano" />
            <div className="space-y-2.5 px-4 py-3.5 font-sans text-[12px] leading-relaxed text-ink-muted">
              <p className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-ok shadow-neo-xs" />
                Dentro del rango configurado (borde gris).
              </p>
              <p className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-warn shadow-neo-xs" />
                Advertencia (borde ámbar): 3 lecturas fuera de rango.
              </p>
              <p className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-danger shadow-neo-xs" />
                Crítica (borde rojo): desviación severa o aforo excedido.
              </p>
              <p className="border-t border-line/60 pt-2.5 font-sans text-[11px] text-ink-muted">
                El plano es un esquema funcional, no un levantamiento arquitectónico. Los valores se
                actualizan con cada lectura del simulador.
              </p>
            </div>
          </Card>
        </div>
      </div>

      <Card className="animate-fade-up">
        <CardHeader
          title="Ubicaciones monitoreadas"
          subtitle="Detalle de sensores y últimos valores por ubicación"
          action={
            <Link
              to="/alertas"
              className="focus-ring inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-brand-deeper transition hover:bg-brand-light/70 hover:shadow-neo-xs"
            >
              Ver alertas
              <ArrowRight className="h-3 w-3" />
            </Link>
          }
        />
        <div className="overflow-x-auto rounded-lg">
          <table className="table-base">
            <thead>
              <tr>
                <th>Código</th>
                <th>Ubicación</th>
                <th>Tipo</th>
                <th>Variables</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {data.locations.map((location) => {
                const variables = VARIABLE_ORDER.filter(
                  (variable) => location.values[variable] !== undefined,
                );
                return (
                  <tr
                    key={location.id}
                    className={cn(
                      'cursor-pointer',
                      selected?.code === location.code && 'bg-brand-light/60',
                    )}
                    onClick={() => setSelectedCode(location.code)}
                  >
                    <td className="font-mono text-[11px] font-medium text-ink">{location.code}</td>
                    <td>{location.name}</td>
                    <td className="text-ink-muted">{typeLabel(location.type)}</td>
                    <td>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {variables.map((variable) => (
                          <span key={variable} className="font-sans text-[11px] text-ink-muted">
                            {VARIABLE_META[variable].shortLabel}:{' '}
                            <span className="tabular-nums text-ink">
                              {formatNumber(
                                location.values[variable] ?? null,
                                VARIABLE_META[variable].decimals,
                              )}{' '}
                              {VARIABLE_META[variable].unit}
                            </span>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      {location.status === 'NORMAL' ? (
                        <span className="text-[11px] text-ink-muted">—</span>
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
        <p className="border-t border-line px-3 py-2 font-sans text-[10px] text-ink-muted">
          — = dentro del rango configurado. El estado se muestra solo cuando la ubicación está fuera
          de rango.
        </p>
      </Card>
    </div>
  );
}
