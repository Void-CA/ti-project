import {
  thresholdUpdateSchema,
  variableSchema,
  type AuditDto,
  type ScheduleDto,
  type ThresholdDto,
  type UserDto,
} from '@ciberlab/contracts';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db';
import { audit } from '../lib/audit';
import { serializeAudit, serializeThreshold, serializeUser } from '../lib/serializers';

const variableParamsSchema = z.object({
  variable: variableSchema,
});

const auditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

const adminRoutes: FastifyPluginAsync = async (app) => {
  app.get('/thresholds', { preHandler: app.authenticate }, async () => {
    const thresholds = await prisma.threshold.findMany({ orderBy: { variable: 'asc' } });
    return thresholds.map(serializeThreshold) as ThresholdDto[];
  });

  app.put(
    '/thresholds/:variable',
    { preHandler: app.requireRole('ADMIN') },
    async (request, reply) => {
      const params = variableParamsSchema.safeParse(request.params);
      const body = thresholdUpdateSchema.safeParse(request.body);

      if (!params.success || !body.success) {
        return reply.code(400).send({
          error: 'Umbral invalido',
          details: body.success ? undefined : body.error.flatten(),
        });
      }

      const threshold = await prisma.threshold.upsert({
        where: { variable: params.data.variable },
        create: {
          variable: params.data.variable,
          min: body.data.min,
          max: body.data.max,
          severity: body.data.severity,
          updatedById: request.user.sub,
        },
        update: {
          min: body.data.min,
          max: body.data.max,
          severity: body.data.severity,
          updatedById: request.user.sub,
        },
      });

      await audit({
        userId: request.user.sub,
        action: 'THRESHOLD_UPDATED',
        entity: 'threshold',
        entityId: threshold.id,
        metadata: {
          variable: threshold.variable,
          min: threshold.min,
          max: threshold.max,
          severity: threshold.severity,
        },
      });

      return serializeThreshold(threshold);
    },
  );

  app.get('/schedules', { preHandler: app.authenticate }, async () => {
    const schedules = await prisma.schedule.findMany({
      orderBy: [{ dayOfWeek: 'asc' }, { startMinute: 'asc' }],
    });

    const response: ScheduleDto[] = schedules.map((schedule) => ({
      id: schedule.id,
      dayOfWeek: schedule.dayOfWeek,
      startMinute: schedule.startMinute,
      endMinute: schedule.endMinute,
      capacity: schedule.capacity,
    }));

    return response;
  });

  app.get('/users', { preHandler: app.requireRole('ADMIN') }, async () => {
    const users = await prisma.user.findMany({ orderBy: { name: 'asc' } });
    return users.map(serializeUser) as UserDto[];
  });

  app.get('/audit', { preHandler: app.requireRole('ADMIN') }, async (request, reply) => {
    const parsed = auditQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Parámetros invalidos' });
    }

    const entries = await prisma.auditLog.findMany({
      include: { user: true },
      orderBy: { createdAt: 'desc' },
      take: parsed.data.limit,
    });

    return entries.map(serializeAudit) as AuditDto[];
  });
};

export default adminRoutes;
