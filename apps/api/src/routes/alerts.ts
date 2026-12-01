import {
  alertActionSchema,
  alertStatusSchema,
  severitySchema,
  type AlertDto,
} from '@ciberlab/contracts';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db';
import { audit } from '../lib/audit';
import { serializeAlert } from '../lib/serializers';

const alertsQuerySchema = z.object({
  status: z.union([alertStatusSchema, z.literal('ALL')]).default('ALL'),
  severity: severitySchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

const alertParamsSchema = z.object({
  id: z.string().min(1),
});

const alertRoutes: FastifyPluginAsync = async (app) => {
  app.get('/alerts', { preHandler: app.authenticate }, async (request, reply) => {
    const parsed = alertsQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Filtros invalidos' });
    }

    const alerts = await prisma.alert.findMany({
      where: {
        ...(parsed.data.status !== 'ALL' ? { status: parsed.data.status } : {}),
        ...(parsed.data.severity ? { severity: parsed.data.severity } : {}),
      },
      include: {
        location: true,
        acknowledgedBy: true,
      },
      orderBy: [{ status: 'asc' }, { lastSeenAt: 'desc' }],
      take: parsed.data.limit,
    });

    const response: AlertDto[] = alerts.map(serializeAlert);
    return response;
  });

  app.patch(
    '/alerts/:id',
    { preHandler: app.requireRole('ADMIN', 'COORDINATOR') },
    async (request, reply) => {
      const params = alertParamsSchema.safeParse(request.params);
      const body = alertActionSchema.safeParse(request.body);

      if (!params.success || !body.success) {
        return reply.code(400).send({ error: 'Solicitud invalida' });
      }

      const alert = await prisma.alert.findUnique({ where: { id: params.data.id } });
      if (!alert) {
        return reply.code(404).send({ error: 'Alerta no encontrada' });
      }

      if (body.data.action === 'ack' && alert.status !== 'OPEN') {
        return reply.code(409).send({ error: 'Solo se pueden reconocer alertas abiertas' });
      }

      if (body.data.action === 'resolve' && alert.status === 'RESOLVED') {
        return reply.code(409).send({ error: 'La alerta ya esta resuelta' });
      }

      const now = new Date();
      const isAck = body.data.action === 'ack';

      const updated = await prisma.alert.update({
        where: { id: alert.id },
        data: isAck
          ? {
              status: 'ACKNOWLEDGED',
              acknowledgedById: request.user.sub,
              acknowledgedAt: now,
              notes: body.data.note ?? alert.notes,
            }
          : {
              status: 'RESOLVED',
              acknowledgedById: alert.acknowledgedById ?? request.user.sub,
              acknowledgedAt: alert.acknowledgedAt ?? now,
              resolvedAt: now,
              notes: body.data.note ?? alert.notes,
            },
        include: {
          location: true,
          acknowledgedBy: true,
        },
      });

      await audit({
        userId: request.user.sub,
        action: isAck ? 'ALERT_ACKNOWLEDGED' : 'ALERT_RESOLVED',
        entity: 'alert',
        entityId: alert.id,
        metadata: {
          ruleCode: alert.ruleCode,
          note: body.data.note ?? null,
        },
      });

      return serializeAlert(updated);
    },
  );
};

export default alertRoutes;
