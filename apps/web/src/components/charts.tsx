import type { ReadingPoint, Variable, VariableSummary } from '@ciberlab/contracts';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from 'recharts';
import { chartDayTime, chartTime, formatNumber } from '@/lib/format';

const axisTick = { fill: '#64748b', fontSize: 11 };
const gridStroke = 'rgba(148, 163, 184, 0.08)';
const tooltipStyle = {
  backgroundColor: '#0a111d',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 12,
  fontSize: 12,
  color: '#e2e8f0',
  boxShadow: '0 20px 50px -20px rgba(0,0,0,0.9)',
};

function SeriesTooltip({
  active,
  payload,
  label,
  unit,
  decimals = 1,
}: TooltipProps<number, string> & { unit: string; decimals?: number }) {
  if (!active || !payload?.length) return null;
  const value = Number(payload[0]?.value ?? 0);

  return (
    <div style={tooltipStyle} className="px-3 py-2">
      <p className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">{String(label)}</p>
      <p className="font-mono text-sm text-white">
        {formatNumber(value, decimals)} <span className="text-slate-400">{unit}</span>
      </p>
    </div>
  );
}

function ClimateTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;

  return (
    <div style={tooltipStyle} className="px-3 py-2">
      <p className="mb-2 text-[10px] uppercase tracking-wider text-slate-500">{String(label)}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={String(entry.dataKey)} className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-2 text-xs text-slate-400">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? '#94a3b8' }}
              />
              {entry.dataKey === 'temperature' ? 'Temperatura' : 'Humedad'}
            </span>
            <span className="font-mono text-xs text-white">
              {formatNumber(Number(entry.value), 1)}
              {entry.dataKey === 'temperature' ? ' \u00b0C' : ' %'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function mergeClimate(temperature: VariableSummary, humidity: VariableSummary) {
  const map = new Map<string, { ts: string; temperature?: number; humidity?: number }>();

  for (const point of temperature.series) {
    map.set(point.ts, { ts: point.ts, temperature: point.value });
  }
  for (const point of humidity.series) {
    const current = map.get(point.ts) ?? { ts: point.ts };
    current.humidity = point.value;
    map.set(point.ts, current);
  }

  return [...map.values()].sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());
}

export function MiniSparkline({
  data,
  color = '#22d3ee',
}: {
  data: ReadingPoint[];
  color?: string;
}) {
  if (data.length < 2) {
    return <div className="h-11" />;
  }

  return (
    <div className="h-11 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ClimateChart({
  temperature,
  humidity,
}: {
  temperature: VariableSummary;
  humidity: VariableSummary;
}) {
  const data = mergeClimate(temperature, humidity);
  const temperatureValues = data
    .map((point) => point.temperature)
    .filter((value): value is number => typeof value === 'number');
  const tempMin = temperatureValues.length ? Math.floor(Math.min(...temperatureValues) - 1) : 15;
  const tempMax = temperatureValues.length ? Math.ceil(Math.max(...temperatureValues) + 1) : 35;

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fb923c" stopOpacity={0.32} />
              <stop offset="100%" stopColor="#fb923c" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={gridStroke} vertical={false} />
          <XAxis
            dataKey="ts"
            tickFormatter={(value: string) => chartTime(value)}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            yAxisId="temp"
            domain={[tempMin, tempMax]}
            tickCount={5}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            width={42}
          />
          <YAxis
            yAxisId="hum"
            orientation="right"
            domain={[0, 100]}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          <Tooltip content={<ClimateTooltip />} />
          <Area
            yAxisId="temp"
            type="monotone"
            dataKey="temperature"
            stroke="#fb923c"
            strokeWidth={2}
            fill="url(#tempFill)"
            dot={false}
            isAnimationActive={false}
          />
          <Line
            yAxisId="hum"
            type="monotone"
            dataKey="humidity"
            stroke="#38bdf8"
            strokeWidth={1.8}
            strokeDasharray="4 4"
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PowerChart({ summary }: { summary: VariableSummary }) {
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={summary.series} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="powerFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbbf24" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#fbbf24" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={gridStroke} vertical={false} />
          <XAxis
            dataKey="ts"
            tickFormatter={(value: string) => chartTime(value)}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            width={46}
            tickFormatter={(value: number) => `${Math.round(value / 1000)}k`}
          />
          <Tooltip content={<SeriesTooltip unit="W" decimals={0} />} />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#fbbf24"
            strokeWidth={2}
            fill="url(#powerFill)"
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OccupancyChart({ summary }: { summary: VariableSummary }) {
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={summary.series} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={gridStroke} vertical={false} />
          <XAxis
            dataKey="ts"
            tickFormatter={(value: string) => chartTime(value)}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} width={36} />
          <Tooltip content={<SeriesTooltip unit="personas" decimals={0} />} />
          <Bar dataKey="value" fill="#a78bfa" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HistoryChart({ variable, points }: { variable: Variable; points: ReadingPoint[] }) {
  if (points.length < 2) {
    return (
      <div className="flex h-[300px] items-center justify-center text-xs text-slate-500">
        Sin datos suficientes para graficar
      </div>
    );
  }

  const spanHours =
    (new Date(points[points.length - 1].ts).getTime() - new Date(points[0].ts).getTime()) /
    3_600_000;
  const tickFormatter = (value: string) =>
    spanHours > 30 ? chartDayTime(value) : chartTime(value);

  const unit =
    variable === 'TEMPERATURE'
      ? '\u00b0C'
      : variable === 'HUMIDITY'
        ? '%'
        : variable === 'OCCUPANCY'
          ? 'personas'
          : 'W';

  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const yDomain: [number, number] =
    variable === 'POWER'
      ? [0, Math.max(1, Math.ceil(max * 1.1))]
      : variable === 'HUMIDITY'
        ? [Math.max(0, Math.floor(min - 5)), Math.min(100, Math.ceil(max + 5))]
        : variable === 'OCCUPANCY'
          ? [0, Math.max(1, Math.ceil(max + 1))]
          : [Math.floor(min - 1), Math.ceil(max + 1)];

  if (variable === 'OCCUPANCY') {
    return (
      <div className="h-[320px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={gridStroke} vertical={false} />
            <XAxis
              dataKey="ts"
              tickFormatter={tickFormatter}
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              minTickGap={32}
            />
            <YAxis
              domain={yDomain}
              tickCount={5}
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              width={40}
            />
            <Tooltip content={<SeriesTooltip unit={unit} decimals={0} />} />
            <Bar dataKey="value" fill="#a78bfa" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="h-[320px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="historyFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={gridStroke} vertical={false} />
          <XAxis
            dataKey="ts"
            tickFormatter={tickFormatter}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            minTickGap={32}
          />
          <YAxis
            domain={yDomain}
            tickCount={5}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            width={44}
            tickFormatter={(value: number) =>
              variable === 'POWER' ? `${Math.round(value / 1000)}k` : String(value)
            }
          />
          <Tooltip
            content={<SeriesTooltip unit={unit} decimals={variable === 'POWER' ? 0 : 1} />}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#22d3ee"
            strokeWidth={2}
            fill="url(#historyFill)"
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
