import {
  VARIABLE_META,
  type ReadingPoint,
  type Variable,
  type VariableSummary,
} from '@ciberlab/contracts';
import { useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from 'recharts';
import { chartDayTime, chartTime, formatNumber } from '@/lib/format';
import { VARIABLE_COLORS } from './VariableIcon';

const FONT_SANS = "Chillax, 'Inter Variable', system-ui, sans-serif";

const axisTick = { fill: '#7C93A0', fontSize: 11, fontFamily: FONT_SANS };
const axisLabel = { fill: '#7C93A0', fontSize: 11, fontFamily: FONT_SANS };
const gridStroke = '#DCE7EE';
const tooltipStyle = {
  backgroundColor: '#F6FAFC',
  border: '1px solid rgba(255,255,255,0.8)',
  borderRadius: 14,
  boxShadow: '10px 10px 26px rgba(148,168,182,0.45), -8px -8px 22px rgba(255,255,255,0.9)',
  color: '#17303D',
  fontFamily: FONT_SANS,
  fontSize: 12,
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
    <div style={tooltipStyle} className="px-2.5 py-2">
      <p className="mb-1 text-[10px] text-ink-muted">{chartDayTime(String(label))}</p>
      <p className="num text-[13px] text-ink-strong">
        {formatNumber(value, decimals)} <span className="text-ink-muted">{unit}</span>
      </p>
    </div>
  );
}

function domainFor(variable: Variable, values: number[]): [number, number] {
  const min = Math.min(...values);
  const max = Math.max(...values);

  if (variable === 'POWER') {
    const step = max <= 1000 ? 200 : 1000;
    return [0, Math.max(step, Math.ceil(max / step) * step)];
  }
  if (variable === 'HUMIDITY') {
    return [Math.max(0, Math.floor(min - 5)), Math.min(100, Math.ceil(max + 5))];
  }
  if (variable === 'OCCUPANCY') {
    return [0, Math.max(5, Math.ceil(max / 5) * 5)];
  }
  return [Math.floor(min - 1), Math.ceil(max + 1)];
}

function chartData(points: ReadingPoint[]) {
  return points.map((point) => ({ ts: point.ts, value: point.value }));
}

/** Well insets the plot inside the neumorphic surface of the chart card. */
const plotWell = 'h-full w-full rounded-xl bg-neo-sunken/60 p-2 shadow-neo-inset-sm';

export function MiniSparkline({
  data,
  color = '#3D97BC',
}: {
  data: ReadingPoint[];
  color?: string;
}) {
  if (data.length < 2) return <div className="h-8" />;

  return (
    <div className="h-8 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.5}
            strokeLinecap="round"
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function VariableChart({
  summary,
  height = 220,
}: {
  summary: VariableSummary;
  height?: number;
}) {
  const uid = useId().replace(/:/g, '');
  const fillId = `varchart-fill-${uid}`;
  const meta = VARIABLE_META[summary.variable];
  const color = VARIABLE_COLORS[summary.variable];
  const values = summary.series.map((point) => point.value);
  const domain = values.length > 0 ? domainFor(summary.variable, values) : [0, 1];
  const data = chartData(summary.series);

  if (data.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-[12px] text-ink-soft"
        style={{ height }}
      >
        Sin datos suficientes
      </div>
    );
  }

  if (summary.variable === 'OCCUPANCY') {
    return (
      <div style={{ height }} className="w-full">
        <div className={plotWell}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.95} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.45} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 6" vertical={false} />
              <XAxis
                dataKey="ts"
                tickFormatter={(value: string) => chartTime(value)}
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                minTickGap={28}
              />
              <YAxis
                domain={domain as [number, number]}
                tickCount={5}
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                width={40}
              />
              <Tooltip content={<SeriesTooltip unit={meta.unit} decimals={0} />} />
              <Bar
                dataKey="value"
                fill={`url(#${fillId})`}
                radius={[8, 8, 4, 4]}
                isAnimationActive
                animationDuration={700}
                animationEasing="ease-out"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  return (
    <div style={{ height }} className="w-full">
      <div className={plotWell}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={gridStroke} strokeDasharray="3 6" vertical={false} />
            <XAxis
              dataKey="ts"
              tickFormatter={(value: string) => chartTime(value)}
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              minTickGap={28}
            />
            <YAxis
              domain={domain as [number, number]}
              tickCount={5}
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <Tooltip content={<SeriesTooltip unit={meta.unit} decimals={meta.decimals} />} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2.2}
              fill={`url(#${fillId})`}
              fillOpacity={1}
              dot={false}
              activeDot={{ r: 4, stroke: '#FFFFFF', strokeWidth: 2 }}
              isAnimationActive
              animationDuration={700}
              animationEasing="ease-out"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function HistoryChart({ variable, points }: { variable: Variable; points: ReadingPoint[] }) {
  const uid = useId().replace(/:/g, '');
  const fillId = `historychart-fill-${uid}`;

  if (points.length < 2) {
    return (
      <div className="flex h-[340px] items-center justify-center text-[12px] text-ink-soft">
        Sin datos suficientes para graficar
      </div>
    );
  }

  const meta = VARIABLE_META[variable];
  const color = VARIABLE_COLORS[variable];
  const values = points.map((point) => point.value);
  const domain = domainFor(variable, values);
  const data = chartData(points);
  const spanHours =
    (new Date(points[points.length - 1].ts).getTime() - new Date(points[0].ts).getTime()) /
    3_600_000;
  const tickFormatter = (value: string) =>
    spanHours > 30 ? chartDayTime(value) : chartTime(value);

  if (variable === 'OCCUPANCY') {
    return (
      <div className="h-[340px] w-full">
        <div className={plotWell}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 12, right: 12, left: 4, bottom: 28 }}>
              <defs>
                <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.95} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.45} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 6" vertical={false} />
              <XAxis
                dataKey="ts"
                tickFormatter={tickFormatter}
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                minTickGap={36}
                height={44}
                label={{
                  value: 'Fecha y hora',
                  position: 'insideBottom',
                  offset: -12,
                  style: axisLabel,
                }}
              />
              <YAxis
                domain={domain as [number, number]}
                tickCount={5}
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                width={44}
                label={{
                  value: 'Personas',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 10,
                  style: axisLabel,
                }}
              />
              <Tooltip content={<SeriesTooltip unit={meta.unit} decimals={0} />} />
              <Bar
                dataKey="value"
                fill={`url(#${fillId})`}
                radius={[8, 8, 4, 4]}
                isAnimationActive
                animationDuration={700}
                animationEasing="ease-out"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[340px] w-full">
      <div className={plotWell}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 12, right: 12, left: 4, bottom: 28 }}>
            <defs>
              <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={gridStroke} strokeDasharray="3 6" vertical={false} />
            <XAxis
              dataKey="ts"
              tickFormatter={tickFormatter}
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              minTickGap={36}
              height={44}
              label={{
                value: 'Fecha y hora',
                position: 'insideBottom',
                offset: -12,
                style: axisLabel,
              }}
            />
            <YAxis
              domain={domain}
              tickCount={5}
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              width={52}
              label={{
                value: meta.unit,
                angle: -90,
                position: 'insideLeft',
                offset: 10,
                style: axisLabel,
              }}
            />
            <Tooltip content={<SeriesTooltip unit={meta.unit} decimals={meta.decimals} />} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2.2}
              fill={`url(#${fillId})`}
              fillOpacity={1}
              dot={false}
              activeDot={{ r: 4, stroke: '#FFFFFF', strokeWidth: 2 }}
              isAnimationActive
              animationDuration={700}
              animationEasing="ease-out"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
