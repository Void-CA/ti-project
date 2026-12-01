import type { FastifyPluginAsync } from 'fastify';
import { prisma } from '../db';

const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async (_request, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        db: 'up',
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      };
    } catch {
      return reply.code(503).send({
        status: 'degraded',
        db: 'down',
        timestamp: new Date().toISOString(),
      });
    }
  });
};

export default healthRoutes;
