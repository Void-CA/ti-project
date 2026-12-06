import { Readable } from 'node:stream';
import { variableSchema } from '@ciberlab/contracts';
import { Prisma } from '@prisma/client';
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

const MAX_EXPORT_RANGE_MS = 31 * 24 * 60 * 60_000;
const CHUNK_SIZE = 2_000;

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

const exportRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/export',
    { preHandler: app.requireRole('ADMIN', 'COORDINATOR') },
    async (request, reply) => {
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

      if (to.getTime() - from.getTime() > MAX_EXPORT_RANGE_MS) {
        return reply.code(400).send({ error: 'El rango máximo de exportación es de 31 días' });
      }

      const baseWhere: Prisma.ReadingWhereInput = {
        ts: { gte: from, lte: to },
        ...(parsed.data.variable ? { variable: parsed.data.variable } : {}),
        ...(parsed.data.locationCode
          ? { location: { code: parsed.data.locationCode.toUpperCase() } }
          : {}),
      };

      await audit({
        userId: request.user.sub,
        action: 'EXPORT_CSV',
        entity: 'reading',
        metadata: {
          variable: parsed.data.variable ?? 'ALL',
          from: from.toISOString(),
          to: to.toISOString(),
          locationCode: parsed.data.locationCode?.toUpperCase() ?? 'ALL',
          streamed: true,
        },
      });

      /**
       * Exporta por keyset `(ts, id)` para no cargar la tabla completa en
       * memoria ni truncar en silencio. Si el cliente se desconecta, el
       * generador deja de pedir paginas.
       */
      async function* csvRows(): AsyncGenerator<string> {
        yield 'timestamp,location,variable,value,unit,quality\n';

        let cursor: { ts: Date; id: number } | null = null;

        for (;;) {
          const where: Prisma.ReadingWhereInput = cursor
            ? {
                AND: [
                  baseWhere,
                  {
                    OR: [{ ts: { gt: cursor.ts } }, { ts: cursor.ts, id: { gt: cursor.id } }],
                  },
                ],
              }
            : baseWhere;

          const rows = await prisma.reading.findMany({
            where,
            include: { location: true },
            orderBy: [{ ts: 'asc' }, { id: 'asc' }],
            take: CHUNK_SIZE,
          });

          if (rows.length === 0) break;

          yield rows
            .map((reading) =>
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
            )
            .join('\n')
            .concat('\n');

          const last = rows[rows.length - 1];
          cursor = { ts: last.ts, id: last.id };

          if (rows.length < CHUNK_SIZE) break;
        }
      }

      return reply
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header('Content-Disposition', 'attachment; filename="ciberlab_export.csv"')
        .send(Readable.from(csvRows(), { objectMode: false }));
    },
  );
};

export default exportRoutes;
