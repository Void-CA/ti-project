import { variableSchema } from '@ciberlab/contracts';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db';
import { audit } from '../lib/audit';

const exportQuerySchema = z.object({
  variable: variableSchema.optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  locationCode: z.string().min(1).max(24).optional(),
});

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

const exportRoutes: FastifyPluginAsync = async (app) => {
  app.get('/export', { preHandler: app.authenticate }, async (request, reply) => {
    const parsed = exportQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Parámetros de exportacion invalidos' });
    }

    const now = new Date();
    const to = parsed.data.to ? new Date(parsed.data.to) : now;
    const from = parsed.data.from
      ? new Date(parsed.data.from)
      : new Date(to.getTime() - 7 * 24 * 60 * 60_000);

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
      return reply.code(400).send({ error: 'Rango de fechas invalido' });
    }

    const readings = await prisma.reading.findMany({
      where: {
        ts: { gte: from, lte: to },
        ...(parsed.data.variable ? { variable: parsed.data.variable } : {}),
        ...(parsed.data.locationCode
          ? { location: { code: parsed.data.locationCode.toUpperCase() } }
          : {}),
      },
      include: { location: true },
      orderBy: { ts: 'asc' },
      take: 50_000,
    });

    const header = 'timestamp,location,variable,value,unit,quality';
    const rows = readings.map((reading) =>
      [
        reading.ts.toISOString(),
        reading.location.code,
        reading.variable,
        String(reading.value),
        reading.unit,
        reading.quality,
      ]
        .map((field) => escapeCsv(field))
        .join(','),
    );
    const csv = [header, ...rows].join('\n');

    await audit({
      userId: request.user.sub,
      action: 'EXPORT_CSV',
      entity: 'reading',
      metadata: {
        rows: readings.length,
        variable: parsed.data.variable ?? 'ALL',
        from: from.toISOString(),
        to: to.toISOString(),
      },
    });

    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="ciberlab_export.csv"')
      .send(csv);
  });
};

export default exportRoutes;
