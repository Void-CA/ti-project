import {
  VARIABLE_META,
  variableSchema,
  type ReadingPoint,
  type ReadingsResponse,
} from '@ciberlab/contracts';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db';
import {
  aggregatePoints,
  aggregateRollupPoints,
  pointStats,
  type RollupReading,
} from '../lib/metrics';
import { BUCKET_MS } from '../lib/rollup';
import { summaryHandler } from './summary/index';

const readingsQuerySchema = z.object({
  variable: variableSchema,
  from: z.string().optional(),
  to: z.string().optional(),
  locationCode: z.string().min(1).max(24).optional(),
  bucket: z.enum(['raw', '15m', '1h', '1d']).default('15m'),
});

const MAX_RANGE_MS = 31 * 24 * 60 * 60_000;
const MAX_RAW_RANGE_MS = 24 * 60 * 60_000;

const readingsRoutes: FastifyPluginAsync = async (app) => {
  app.get('/summary', { preHandler: app.authenticate }, summaryHandler());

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

    const rangeMs = to.getTime() - from.getTime();
    if (rangeMs > MAX_RANGE_MS) {
      return reply.code(400).send({ error: 'El rango máximo es de 31 días' });
    }

    const locationFilter = parsed.data.locationCode
      ? { location: { code: parsed.data.locationCode.toUpperCase() } }
      : {};

    let points: ReadingPoint[];

    if (parsed.data.bucket === 'raw') {
      // La resolucion cruda sigue siendo util para ventanas cortas, pero a 5 s
      // por lectura 24 h ya son decenas de miles de filas por variable.
      if (rangeMs > MAX_RAW_RANGE_MS) {
        return reply.code(400).send({
          error: 'La resolución por lectura solo está disponible para rangos de hasta 24 horas',
        });
      }

      const readings = await prisma.reading.findMany({
        where: {
          variable: parsed.data.variable,
          ts: { gte: from, lte: to },
          ...locationFilter,
        },
        orderBy: { ts: 'asc' },
        select: { locationId: true, variable: true, value: true, ts: true },
      });

      points = aggregatePoints(readings, parsed.data.variable, null);
    } else {
      const bucketMinutes =
        parsed.data.bucket === '15m' ? 15 : parsed.data.bucket === '1h' ? 60 : 1440;

      // El rollup es de 15 min. El primer bucket puede estar incompleto porque
      // la ventana empieza a mitad de bucket: se reconstruye desde `Reading`
      // restringido a `[from, boundaryEnd)`, y el resto sale del rollup.
      const boundaryStartMs = Math.floor(from.getTime() / BUCKET_MS) * BUCKET_MS;
      const boundaryEnd = new Date(Math.min(to.getTime(), boundaryStartMs + BUCKET_MS));
      const boundaryTo = boundaryEnd.getTime() < to.getTime() ? { lt: boundaryEnd } : { lte: to };

      const [rollups, boundaryReadings] = await Promise.all([
        prisma.readingRollup.findMany({
          where: {
            variable: parsed.data.variable,
            bucketMinutes: 15,
            bucketStart: { gte: boundaryEnd, lt: to },
            ...locationFilter,
          },
          select: { locationId: true, bucketStart: true, sum: true, count: true },
        }),
        prisma.reading.findMany({
          where: {
            variable: parsed.data.variable,
            ts: { gte: from, ...boundaryTo },
            ...locationFilter,
          },
          select: { locationId: true, ts: true, value: true },
        }),
      ]);

      const boundaryBuckets = new Map<string, RollupReading>();
      for (const reading of boundaryReadings) {
        const bucketStart =
          Math.floor(reading.ts.getTime() / (bucketMinutes * 60_000)) * bucketMinutes * 60_000;
        const key = `${reading.locationId}|${bucketStart}`;
        const row = boundaryBuckets.get(key) ?? {
          locationId: reading.locationId,
          bucketStart: new Date(bucketStart),
          sum: 0,
          count: 0,
        };
        row.sum += reading.value;
        row.count += 1;
        boundaryBuckets.set(key, row);
      }

      points = aggregateRollupPoints(
        [...rollups, ...boundaryBuckets.values()],
        parsed.data.variable,
        bucketMinutes,
      );
    }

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
