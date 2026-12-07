import {
  VARIABLES,
  VARIABLE_META,
  type LiveReadingDto,
  type LiveResponse,
  type LiveStreamDto,
  type LocationType,
  type Variable,
} from '@ciberlab/contracts';
import { AlertTriangle, Radio, RefreshCw, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { MiniSparkline, VariableChart } from '@/components/charts';
import { Button, Card, CardHeader, EmptyState, PageHeader, Skeleton } from '@/components/ui';
import { VARIABLE_COLORS, VariableIcon } from '@/components/VariableIcon';
import { cn } from '@/lib/cn';
import { chartClock, formatAge, formatClock, formatNumber } from '@/lib/format';
import { liveState, streamTone, type LiveState, type StreamTone } from '@/lib/live';
import { useLive } from '@/lib/queries';

const STATE_META: Record<LiveState, { label: string; className: string; dot: string }> = {
  live: {
    label: 'En vivo',
    className: 'border-ok-border bg-ok-bg text-ok',
    dot: 'bg-ok',
  },
  delayed: {
    label: 'Con retraso',
    className: 'border-warn-border bg-warn-bg text-warn',
    dot: 'bg-warn',
  },
  stale: {
    label: 'Sin datos',
    className: 'border-danger-border bg-danger-bg text-danger',
    dot: 'bg-danger',
  },
  reconnecting: {
    label: 'Reconectando',
    className: 'border-info-border bg-info-bg text-info',
    dot: 'bg-info',
  },
};

const STREAM_TONE: Record<StreamTone, { label: string; text: string; dot: string }> = {
  live: { label: 'Al día', text: 'text-ok', dot: 'bg-ok' },
  delayed: { label: 'Con retraso', text: 'text-warn', dot: 'bg-warn' },
  stale: { label: 'Sin datos', text: 'text-danger', dot: 'bg-danger' },
};

const GROUPS: Array<{
  types: LocationType[];
  title: string;
  hint: string;
  columns: string;
}> = [
  {
    types: ['ZONE'],
    title: 'Zonas ambientales',
    hint: 'Temperatura y humedad',
    columns: 'sm:grid-cols-2 xl:grid-cols-4',
  },
  {
    types: ['WORKSTATION', 'LAB'],
    title: 'Puestos y medidor',
    hint: 'Ocupación y consumo',
    columns: 'sm:grid-cols-2 xl:grid-cols-5',
  },
];

function StatusPill({
  state,
  lastReadingAt,
  now,
}: {
  state: LiveState;
  lastReadingAt: string | null;
  now: Date;
}) {
  const meta = STATE_META[state];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded border px-3 py-1.5 font-sans text-[12px]',
        meta.className,
      )}
    >
      <span className={cn('h-2 w-2 rounded-full', meta.dot)} />
      <span className="font-medium">{meta.label}</span>
      {state !== 'reconnecting' && lastReadingAt ? (
        <span className="opacity-90">· {formatAge(lastReadingAt, now)}</span>
      ) : null}
    </span>
  );
}

function StreamCard({ stream, now }: { stream: LiveStreamDto; now: Date }) {
  const meta = VARIABLE_META[stream.variable];
  const color = VARIABLE_COLORS[stream.variable];
  const tone = STREAM_TONE[streamTone(stream, now)];

  return (
    <Card className="panel-interactive p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface shadow-neo-sm"
            style={{ backgroundColor: `${color}24`, color }}
          >
            <VariableIcon variable={stream.variable} />
          </span>
          <div className="min-w-0">
            <p className="truncate font-sans text-[12px] text-ink">{stream.locationName}</p>
            <p className="truncate font-sans text-[11px] text-ink-muted">
              {stream.locationCode} · {meta.label}
            </p>
          </div>
        </div>
        <span
          className={cn(
            'flex shrink-0 items-center gap-1 font-sans text-[11px] font-medium',
            tone.text,
          )}
        >
          <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
          {tone.label}
        </span>
      </div>

      <div className="mt-3 flex items-end justify-between gap-2">
        <p className="num text-[22px] leading-none text-ink-strong">
          {stream.value === null ? '—' : formatNumber(stream.value, meta.decimals)}
          <span className="ml-1 font-sans text-[11px] text-ink-muted">{meta.unit}</span>
        </p>
        <p className="shrink-0 font-sans text-[11px] text-ink-soft">
          {stream.ts ? formatAge(stream.ts, now) : 'sin lecturas'}
        </p>
      </div>

      <div className="mt-2 h-9 rounded-md bg-neo-sunken/60 p-0.5 shadow-neo-inset-sm">
        {stream.series.length >= 2 ? (
          <MiniSparkline data={stream.series} color={color} />
        ) : (
          <p className="flex h-full items-center justify-center font-sans text-[11px] text-ink-soft">
            Sin ventana reciente
          </p>
        )}
      </div>
    </Card>
  );
}

function StreamGroup({
  title,
  hint,
  streams,
  columns,
  now,
}: {
  title: string;
  hint: string;
  streams: LiveStreamDto[];
  columns: string;
  now: Date;
}) {
  if (streams.length === 0) return null;

  return (
    <section>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 px-0.5">
        <h2 className="font-sans text-2xs font-medium uppercase tracking-eyebrow text-ink-muted">
          {title}
        </h2>
        <p className="font-sans text-[11px] text-ink-soft">{hint}</p>
      </div>
      <div className={cn('grid gap-3', columns)}>
        {streams.map((stream) => (
          <StreamCard key={`${stream.locationId}-${stream.variable}`} stream={stream} now={now} />
        ))}
      </div>
    </section>
  );
}

function FeedRow({ reading, now }: { reading: LiveReadingDto; now: Date }) {
  const meta = VARIABLE_META[reading.variable];
  const color = VARIABLE_COLORS[reading.variable];

  return (
    <li className="flex items-center gap-2.5 px-3 py-2.5">
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface shadow-neo-xs"
        style={{ backgroundColor: `${color}1f`, color }}
      >
        <VariableIcon variable={reading.variable} className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-sans text-[11px] text-ink">
          {reading.locationName}
          <span className="text-ink-muted"> · {meta.label}</span>
        </p>
        <p className="font-sans text-[11px] text-ink-soft">
          {reading.locationCode} · {formatClock(reading.ts)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="num text-[12px] text-ink-strong">
          {formatNumber(reading.value, meta.decimals)}
          <span className="ml-1 font-sans text-[11px] text-ink-muted">{meta.unit}</span>
        </p>
        <p className="font-sans text-[11px] text-ink-soft">{formatAge(reading.ts, now)}</p>
      </div>
    </li>
  );
}

function LiveSkeleton() {
  return (
    <div>
      <Skeleton className="mb-5 h-16 w-1/2" />
      <div className="space-y-4">
        {[0, 1].map((group) => (
          <div key={group}>
            <Skeleton className="mb-2 h-4 w-40" />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((index) => (
                <Skeleton key={index} className="h-32" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Skeleton className="h-72 xl:col-span-2" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}

export default function LivePage() {
  const live = useLive();
  const [selected, setSelected] = useState<Variable>('TEMPERATURE');
  const data: LiveResponse | undefined = live.data;

  if (live.isLoading) return <LiveSkeleton />;

  if (live.isError && !data) {
    return (
      <Card className="mx-auto max-w-xl animate-fade-up">
        <EmptyState
          icon={<AlertTriangle className="h-7 w-7" />}
          title="No se pudo cargar el monitoreo en vivo"
          description="Verifica que la API y la base de datos estén activas y vuelve a intentarlo."
          action={
            <Button variant="secondary" onClick={() => void live.refetch()}>
              <RefreshCw className="h-4 w-4" />
              Reintentar
            </Button>
          }
        />
      </Card>
    );
  }

  if (!data) return <LiveSkeleton />;

  const now = new Date(data.generatedAt);
  const state = liveState(live.isError, data.lastReadingAt, now);
  const points = data.series[selected];
  const noReadings = data.readingsPerMinute === 0;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Monitoreo continuo"
        title="Monitoreo en vivo"
        subtitle={`Latido de ${data.streams.length} flujos, feed de llegada y ventana cruda de cinco minutos. La API se consulta cada dos segundos.`}
        actions={<StatusPill state={state} lastReadingAt={data.lastReadingAt} now={now} />}
      />

      {live.isError ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-info-border bg-info-bg px-4 py-2.5 font-sans text-[11px] text-info shadow-neo-xs">
          <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" />
          <p>
            <span className="font-medium">Reconectando con la API.</span> Se muestra el último
            snapshot recibido; la vista se actualiza sola cuando vuelve la conexión.
          </p>
        </div>
      ) : null}

      {noReadings ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-warn-border bg-warn-bg px-4 py-2.5 font-sans text-[11px] text-warn shadow-neo-xs">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <span className="font-medium">No se están recibiendo lecturas.</span> Revisa que el
            simulador esté activo (<code className="font-mono">pnpm sim</code>). La vista conserva
            el último snapshot y marcará los flujos como sin datos.
          </p>
        </div>
      ) : null}

      <div className="space-y-4">
        {GROUPS.map((group) => (
          <StreamGroup
            key={group.title}
            title={group.title}
            hint={group.hint}
            columns={group.columns}
            streams={data.streams.filter((stream) => group.types.includes(stream.locationType))}
            now={now}
          />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2 animate-fade-up">
          <CardHeader
            title="Ventana en vivo"
            subtitle={`${VARIABLE_META[selected].label} · últimos 5 min a resolución cruda · ${points.length} puntos`}
            action={
              <span className="rounded bg-neo-sunken px-2 py-0.5 font-sans text-[11px] text-ink-muted">
                datos crudos
              </span>
            }
          />
          <div className="flex flex-wrap gap-1 px-3 pt-3">
            {VARIABLES.map((variable) => (
              <button
                key={variable}
                type="button"
                onClick={() => setSelected(variable)}
                aria-pressed={selected === variable}
                className={cn(
                  'focus-ring inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-sans text-[12px] transition-colors duration-150 ease-soft',
                  selected === variable
                    ? 'bg-brand-dark text-white'
                    : 'bg-neo-sunken text-ink-muted shadow-neo-inset-sm hover:bg-surface hover:text-ink',
                )}
              >
                <VariableIcon variable={variable} className="h-3.5 w-3.5" />
                {VARIABLE_META[variable].shortLabel}
              </button>
            ))}
          </div>
          <div className="p-3">
            {points.length >= 2 ? (
              <VariableChart
                variable={selected}
                series={points}
                height={260}
                animate={false}
                domainMode="window"
                tickFormatter={chartClock}
                tooltipFormatter={chartClock}
              />
            ) : (
              <div className="flex h-[260px] items-center justify-center font-sans text-[12px] text-ink-soft">
                Sin datos suficientes en la ventana
              </div>
            )}
          </div>
          <p className="border-t border-line px-3 py-2 font-sans text-[11px] text-ink-soft">
            La ventana se mueve con cada consulta; la ingesta del simulador llega cada 5 s y la UI
            consulta cada 2 s. Sin animación para evitar parpadeos.
          </p>
        </Card>

        <Card className="animate-fade-up">
          <CardHeader
            title="Últimas lecturas"
            subtitle="Orden de llegada · 20 más recientes"
            action={
              <span className="rounded bg-neo-sunken px-2 py-0.5 font-sans text-[11px] text-ink-muted">
                feed
              </span>
            }
          />
          {data.recent.length === 0 ? (
            <EmptyState
              icon={<Radio className="h-6 w-6" />}
              title="Sin lecturas recientes"
              description="El feed se llenará cuando la ingesta reciba el primer lote."
            />
          ) : (
            <ul className="max-h-[430px] divide-y divide-line/50 overflow-y-auto">
              {data.recent.map((reading) => (
                <FeedRow key={reading.id} reading={reading} now={now} />
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
