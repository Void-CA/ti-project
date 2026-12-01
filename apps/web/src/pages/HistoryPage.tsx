import { VARIABLE_META, type Variable } from '@ciberlab/contracts';
import { Activity, CalendarRange, Download, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { HistoryChart } from '@/components/charts';
import {
  EmptyState,
  Button,
  Card,
  CardHeader,
  PageHeader,
  Select,
  Skeleton,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { exportUrl } from '@/lib/api';
import { formatDateTime, formatNumber, formatVariableValue } from '@/lib/format';
import { useReadings, useSummary } from '@/lib/queries';

type RangeKey = '24h' | '7d' | '30d';

const RANGES: Array<{ key: RangeKey; label: string; hours: number }> = [
  { key: '24h', label: '24 h', hours: 24 },
  { key: '7d', label: '7 días', hours: 7 * 24 },
  { key: '30d', label: '30 días', hours: 30 * 24 },
];

const VARIABLES: Variable[] = ['TEMPERATURE', 'HUMIDITY', 'OCCUPANCY', 'POWER'];

export default function HistoryPage() {
  const summary = useSummary();
  const [variable, setVariable] = useState<Variable>('TEMPERATURE');
  const [range, setRange] = useState<RangeKey>('24h');
  const [bucket, setBucket] = useState('15m');
  const [locationCode, setLocationCode] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);

  const { from, to } = useMemo(() => {
    const end = new Date();
    const hours = RANGES.find((item) => item.key === range)?.hours ?? 24;
    const start = new Date(end.getTime() - hours * 60 * 60_000);
    return { from: start.toISOString(), to: end.toISOString() };
  }, [range, refreshToken]);

  const readings = useReadings({
    variable,
    from,
    to,
    bucket,
    ...(locationCode ? { locationCode } : {}),
  });

  const meta = VARIABLE_META[variable];
  const points = readings.data?.points ?? [];
  const stats = readings.data?.stats;
  const tableRows = [...points].slice(-20).reverse();
  const locations = summary.data?.locations ?? [];
  const downloadUrl = exportUrl({
    variable,
    from,
    to,
    ...(locationCode ? { locationCode } : {}),
  });

  const statItems = [
    {
      label: 'Mínimo',
      display: formatVariableValue(variable, stats?.min ?? null),
      className: 'text-mint',
    },
    {
      label: 'Máximo',
      display: formatVariableValue(variable, stats?.max ?? null),
      className: 'text-rose',
    },
    {
      label: 'Promedio',
      display: formatVariableValue(variable, stats?.avg ?? null),
      className: 'text-accent',
    },
    {
      label: 'Puntos',
      display: formatNumber(stats?.count ?? 0, 0),
      className: 'text-slate-200',
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Análisis de datos"
        title="Histórico de variables"
        subtitle="Consulta series agregadas, mínimos, máximos y promedios; exporta los datos para mantenimiento o análisis externo."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRefreshToken((value) => value + 1)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </Button>
            <a
              href={downloadUrl}
              download
              className="focus-ring inline-flex h-8 items-center gap-2 rounded-xl bg-accent px-3 text-xs font-semibold text-ink-950 shadow-glow transition hover:bg-accent-soft"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </a>
          </>
        }
      />

      <Card className="mb-4">
        <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block">
            <span className="label mb-2 block">Variable</span>
            <Select
              value={variable}
              onChange={(event) => setVariable(event.target.value as Variable)}
            >
              {VARIABLES.map((item) => (
                <option key={item} value={item}>
                  {VARIABLE_META[item].label}
                </option>
              ))}
            </Select>
          </label>

          <label className="block">
            <span className="label mb-2 block">Ubicación</span>
            <Select value={locationCode} onChange={(event) => setLocationCode(event.target.value)}>
              <option value="">Todas (agregado del laboratorio)</option>
              {locations.map((location) => (
                <option key={location.id} value={location.code}>
                  {location.code} · {location.name}
                </option>
              ))}
            </Select>
          </label>

          <div>
            <span className="label mb-2 block">Rango</span>
            <div className="flex rounded-xl border border-white/10 bg-ink-950/70 p-1">
              {RANGES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setRange(item.key)}
                  className={cn(
                    'focus-ring flex-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition',
                    range === item.key
                      ? 'bg-accent/15 text-accent'
                      : 'text-slate-500 hover:text-slate-200',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="label mb-2 block">Resolución</span>
            <Select value={bucket} onChange={(event) => setBucket(event.target.value)}>
              <option value="raw">Cada lectura</option>
              <option value="15m">Cada 15 minutos</option>
              <option value="1h">Cada hora</option>
              <option value="1d">Cada día</option>
            </Select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] px-4 py-2.5 text-[10px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <CalendarRange className="h-3 w-3" />
            {formatDateTime(from)} — {formatDateTime(to)}
          </span>
          <span className="font-mono">
            {stats?.count ?? 0} puntos · {locationCode || 'laboratorio completo'}
          </span>
        </div>
      </Card>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statItems.map((item) => (
          <div key={item.label} className="panel p-4">
            <p className="label text-[9px]">{item.label}</p>
            <p className={cn('mono mt-1.5 text-lg', item.className)}>{item.display}</p>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[1.7fr_1fr]">
        <Card>
          <CardHeader
            title={`${meta.label} · ${locationCode || 'agregado del laboratorio'}`}
            subtitle={`Serie de ${meta.label.toLowerCase()} en ${meta.unit}`}
            action={
              <span className="flex items-center gap-1.5 text-[10px] text-slate-500">
                <Activity className="h-3 w-3 text-accent" />
                {readings.isFetching ? 'Consultando...' : 'Serie cargada'}
              </span>
            }
          />
          <div className="p-4">
            {readings.isLoading ? (
              <Skeleton className="h-[320px]" />
            ) : points.length === 0 ? (
              <EmptyState
                icon={<Activity className="h-8 w-8" />}
                title="Sin datos en el rango"
                description="Prueba con otra variable, ubicación o rango de fechas. Recuerda que las lecturas históricas se generan cada 5 minutos."
              />
            ) : (
              <HistoryChart variable={variable} points={points} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Últimos registros" subtitle="Los 20 puntos más recientes" />
          <div className="max-h-[430px] overflow-auto scrollbar-thin">
            <table className="w-full text-left text-[11px]">
              <thead className="sticky top-0 bg-ink-900/95">
                <tr className="border-b border-white/[0.06]">
                  <th className="px-4 py-2 font-medium text-slate-500">Fecha</th>
                  <th className="px-4 py-2 text-right font-medium text-slate-500">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {tableRows.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-4 py-8 text-center text-slate-600">
                      Sin registros
                    </td>
                  </tr>
                ) : (
                  tableRows.map((point) => (
                    <tr key={point.ts} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2 text-slate-400">{formatDateTime(point.ts)}</td>
                      <td className="mono px-4 py-2 text-right text-slate-200">
                        {formatVariableValue(variable, point.value)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
