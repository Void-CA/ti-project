import { VARIABLE_META, variableSchema, type ReadingsResponse } from '@ciberlab/contracts';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db';
import { aggregatePoints, pointStats } from '../lib/metrics';
import { summaryHandler } from './summary/index';

const readingsQuerySchema = z.object({
  variable: variableSchema,
  from: z.string().optional(),
  to: z.string().optional(),
  locationCode: z.string().min(1).max(24).optional(),
  bucket: z.enum(['raw', '15m', '1h', '1d']).default('15m'),
});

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
