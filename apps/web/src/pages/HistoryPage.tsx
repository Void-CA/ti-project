import { VARIABLE_META, type Variable } from '@ciberlab/contracts';
import { Download, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { HistoryChart } from '@/components/charts';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Select,
  Skeleton,
} from '@/components/ui';
import { exportUrl } from '@/lib/api';
import { formatDateTime, formatNumber, formatTableDate, formatVariableValue } from '@/lib/format';
import { useMe, useReadings, useSummary } from '@/lib/queries';

type RangeKey = '24h' | '7d' | '30d';

const RANGES: Array<{ key: RangeKey; label: string; hours: number }> = [
  { key: '24h', label: 'Últimas 24 h', hours: 24 },
  { key: '7d', label: 'Últimos 7 días', hours: 7 * 24 },
  { key: '30d', label: 'Últimos 30 días', hours: 30 * 24 },
];

const VARIABLES: Variable[] = ['TEMPERATURE', 'HUMIDITY', 'OCCUPANCY', 'POWER'];

export default function HistoryPage() {
  const summary = useSummary();
  const me = useMe();
  const canExport = me.data?.user.role === 'ADMIN' || me.data?.user.role === 'COORDINATOR';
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
    { label: 'Mínimo', value: formatVariableValue(variable, stats?.min ?? null) },
    { label: 'Máximo', value: formatVariableValue(variable, stats?.max ?? null) },
    { label: 'Promedio', value: formatVariableValue(variable, stats?.avg ?? null) },
    { label: 'Puntos de la serie', value: formatNumber(stats?.count ?? 0, 0) },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Análisis de datos"
        title="Histórico de variables"
        subtitle="Consulta las series agregadas por intervalo, revisa mínimos, máximos y promedios, y exporta los datos para mantenimiento o análisis externo."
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
            {canExport ? (
              <a
                href={downloadUrl}
                download
                className="focus-ring press inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-br from-brand to-brand-dark px-3 font-sans text-[11px] tracking-wide text-white shadow-brand-glow transition-all duration-200 ease-soft hover:-translate-y-0.5 hover:shadow-brand-glow-lg"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar CSV
              </a>
            ) : null}
          </>
        }
      />

      <Card className="animate-fade-up">
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          <label className="block min-w-0">
            <span className="label mb-1.5 block">Variable</span>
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

          <label className="block min-w-0">
            <span className="label mb-1.5 block">Ubicación</span>
            <Select value={locationCode} onChange={(event) => setLocationCode(event.target.value)}>
              <option value="">Laboratorio completo</option>
              {locations.map((location) => (
                <option key={location.id} value={location.code}>
                  {location.code} · {location.name}
                </option>
              ))}
            </Select>
          </label>

          <label className="block min-w-0">
            <span className="label mb-1.5 block">Resolución</span>
            <Select value={bucket} onChange={(event) => setBucket(event.target.value)}>
              <option value="raw" disabled={range !== '24h'}>
                Cada lectura (máx. 24 h)
              </option>
              <option value="15m">Cada 15 minutos</option>
              <option value="1h">Cada hora</option>
              <option value="1d">Cada día</option>
            </Select>
          </label>

          <div className="min-w-0 sm:col-span-3">
            <span className="label mb-1.5 block">Rango</span>
            <div className="segmented flex w-full max-w-xl">
              {RANGES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setRange(item.key);
                    if (item.key !== '24h' && bucket === 'raw') setBucket('15m');
                  }}
                  data-active={range === item.key}
                  className="segmented-item focus-ring flex h-9 items-center justify-center whitespace-nowrap px-2"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-neo-sunken/70 px-3 py-2 font-sans text-[11px] text-ink-muted shadow-neo-inset-sm">
          <span className="tabular-nums">
            {formatDateTime(from)} — {formatDateTime(to)}
          </span>
          <span>
            {locationCode || 'Agregado del laboratorio'} ·{' '}
            <span className="tabular-nums">{stats?.count ?? 0}</span> puntos
          </span>
        </div>
      </Card>

      <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statItems.map((item) => (
          <Card key={item.label} className="panel-interactive p-4">
            <p className="label">{item.label}</p>
            <p className="num animate-pop mt-2 text-[20px] text-ink-strong">{item.value}</p>
          </Card>
        ))}
      </div>

      <Card className="animate-fade-up">
        <CardHeader
          title={`${meta.label} · ${locationCode || 'agregado del laboratorio'}`}
          subtitle={`Serie en ${meta.unit} · ${bucket === 'raw' ? 'cada lectura' : bucket === '15m' ? 'intervalos de 15 minutos' : bucket === '1h' ? 'intervalos de 1 hora' : 'intervalos diarios'}`}
        />
        <div className="p-4">
          {readings.isLoading ? (
            <Skeleton className="h-[340px]" />
          ) : readings.isError ? (
            <EmptyState
              icon={<Download className="h-7 w-7" />}
              title="No se pudo cargar el histórico"
              description={readings.error.message}
              action={
                <Button variant="secondary" onClick={() => void readings.refetch()}>
                  <RefreshCw className="h-4 w-4" />
                  Reintentar
                </Button>
              }
            />
          ) : points.length === 0 ? (
            <EmptyState
              icon={<Download className="h-7 w-7" />}
              title="Sin datos en el rango seleccionado"
              description="Prueba con otra variable, ubicación o rango de fechas."
            />
          ) : (
            <HistoryChart variable={variable} points={points} />
          )}
        </div>
      </Card>

      <Card className="animate-fade-up">
        <CardHeader
          title="Últimos registros"
          subtitle="Los 20 puntos más recientes de la serie seleccionada"
        />
        <div className="max-h-[420px] overflow-auto rounded-lg">
          <table className="table-base">
            <thead className="sticky top-0 bg-surface">
              <tr>
                <th>Fecha y hora</th>
                <th>Ubicación</th>
                <th className="text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-ink-muted">
                    Sin registros
                  </td>
                </tr>
              ) : (
                tableRows.map((point) => (
                  <tr key={point.ts}>
                    <td className="font-sans tabular-nums text-ink-muted">
                      {formatTableDate(point.ts)}
                    </td>
                    <td>{locationCode || 'Laboratorio completo'}</td>
                    <td className="text-right font-sans tabular-nums">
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
  );
}
