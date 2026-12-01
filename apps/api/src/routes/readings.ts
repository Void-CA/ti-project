import {
  VARIABLE_META,
  variableSchema,
  type ReadingsResponse,
  type SummaryResponse,
  type ThresholdDto,
  type Variable,
  type VariableSummary,
} from '@ciberlab/contracts';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db';
import { env } from '../env';
import {
  aggregatePoints,
  integrateKwh,
  latestValue,
  pointStats,
  startOfLocalDay,
  statusForValue,
  trendPercent,
} from '../lib/metrics';
import { worstStatus, type ScheduleWindow, type ThresholdLike } from '../lib/rules';
import { serializeThreshold } from '../lib/serializers';

const readingsQuerySchema = z.object({
  variable: variableSchema,
  from: z.string().optional(),
  to: z.string().optional(),
  locationCode: z.string().min(1).max(24).optional(),
  bucket: z.enum(['raw', '15m', '1h', '1d']).default('15m'),
});

const readingsRoutes: FastifyPluginAsync = async (app) => {
  app.get('/summary', { preHandler: app.authenticate }, async () => {
    const now = new Date();
    const since = new Date(now.getTime() - 24 * 60 * 60_000);

    const [readings, thresholds, schedules, locations, activeAlerts] = await Promise.all([
      prisma.reading.findMany({
        where: { ts: { gte: since } },
        include: { location: true },
        orderBy: { ts: 'asc' },
      }),
      prisma.threshold.findMany(),
      prisma.schedule.findMany(),
      prisma.location.findMany({ orderBy: { code: 'asc' } }),
      prisma.alert.count({ where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } } }),
    ]);

    const scheduleWindows = schedules as ScheduleWindow[];
    const thresholdMap = new Map(thresholds.map((threshold) => [threshold.variable, threshold]));
    const variables = {} as Record<Variable, VariableSummary>;

    for (const variable of Object.keys(VARIABLE_META) as Variable[]) {
      const series = aggregatePoints(readings, variable, 15);
      const latest = latestValue(readings, variable);
      const threshold = thresholdMap.get(variable) as ThresholdLike | undefined;
      const stats = pointStats(series);

      variables[variable] = {
        variable,
        current: latest?.value ?? null,
        unit: VARIABLE_META[variable].unit,
        min24h: stats.min,
        max24h: stats.max,
        avg24h: stats.avg,
        status: statusForValue({
          variable,
          value: latest?.value ?? null,
          at: latest?.ts ?? null,
          threshold,
          schedules: scheduleWindows,
        }),
        trend: trendPercent(series),
        series,
      };
    }

    const locationSummaries = locations.map((location) => {
      const locationReadings = readings.filter((reading) => reading.locationId === location.id);
      const values: Partial<Record<Variable, number>> = {};
      const statuses: string[] = [];

      for (const variable of Object.keys(VARIABLE_META) as Variable[]) {
        const latest = latestValue(locationReadings, variable);
        if (!latest) continue;

        values[variable] = latest.value;
        const threshold = thresholdMap.get(variable) as ThresholdLike | undefined;
        statuses.push(
          statusForValue({
            variable,
            value: latest.value,
            at: latest.ts,
            threshold,
            schedules: scheduleWindows,
          }),
        );
      }

      return {
        id: location.id,
        code: location.code,
        name: location.name,
        type: location.type,
        x: location.x,
        y: location.y,
        values,
        status: worstStatus(statuses),
      };
    });

    const todayStart = startOfLocalDay(now);
    const powerToday = aggregatePoints(
      readings.filter((reading) => reading.variable === 'POWER' && reading.ts >= todayStart),
      'POWER',
      null,
    );
    const kwhToday = integrateKwh(powerToday);
    const lastReadingAt =
      readings.length > 0 ? readings[readings.length - 1].ts.toISOString() : null;

    const response: SummaryResponse = {
      generatedAt: now.toISOString(),
      variables,
      locations: locationSummaries,
      energy: {
        kwhToday,
        costToday: Number((kwhToday * env.ENERGY_TARIFF).toFixed(2)),
        tariff: env.ENERGY_TARIFF,
        currency: env.CURRENCY,
      },
      activeAlerts,
      lastReadingAt,
      thresholds: thresholds.map(serializeThreshold) as ThresholdDto[],
    };

    return response;
  });

  app.get('/readings', { preHandler: app.authenticate }, async (request, reply) => {
    const parsed = readingsQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Parámetros de consulta invalidos',
        details: parsed.error.flatten(),
      });
    }

    const now = new Date();
    const to = parsed.data.to ? new Date(parsed.data.to) : now;
    const from = parsed.data.from
      ? new Date(parsed.data.from)
      : new Date(to.getTime() - 24 * 60 * 60_000);

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return reply.code(400).send({ error: 'Fechas invalidas' });
    }

    if (from.getTime() > to.getTime()) {
      return reply.code(400).send({ error: 'El rango de fechas es invalido' });
    }

    if (to.getTime() - from.getTime() > 31 * 24 * 60 * 60_000) {
      return reply.code(400).send({ error: 'El rango máximo es de 31 días' });
    }

    const readings = await prisma.reading.findMany({
      where: {
        variable: parsed.data.variable,
        ts: { gte: from, lte: to },
        ...(parsed.data.locationCode
          ? { location: { code: parsed.data.locationCode.toUpperCase() } }
          : {}),
      },
      include: { location: true },
      orderBy: { ts: 'asc' },
    });

    const bucketMinutes =
      parsed.data.bucket === 'raw'
        ? null
        : parsed.data.bucket === '15m'
          ? 15
          : parsed.data.bucket === '1h'
            ? 60
            : 1440;

    const points = aggregatePoints(readings, parsed.data.variable, bucketMinutes);

    const response: ReadingsResponse = {
      variable: parsed.data.variable,
      unit: VARIABLE_META[parsed.data.variable].unit,
      points,
      stats: pointStats(points),
    };

    return response;
  });
};

export default readingsRoutes;
