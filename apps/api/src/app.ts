import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyError } from 'fastify';
import { env } from './env';
import authPlugin from './plugins/auth';
import adminRoutes from './routes/admin';
import alertRoutes from './routes/alerts';
import authRoutes from './routes/auth';
import exportRoutes from './routes/export';
import healthRoutes from './routes/health';
import ingestRoutes from './routes/ingest';
import liveRoutes from './routes/live';
import readingsRoutes from './routes/readings';

export async function buildApp() {
  const app = Fastify({
    logger: env.isProduction
      ? true
      : {
          transport: {
            target: 'pino-pretty',
            options: {
              translateTime: 'HH:MM:ss',
              ignore: 'pid,hostname',
              colorize: true,
            },
          },
        },
    trustProxy: env.isProduction,
    bodyLimit: 1_048_576,
  });

  await app.register(cors, {
    origin: env.corsOrigins,
    credentials: true,
  });

  await app.register(rateLimit, { global: false });
  await app.register(authPlugin);

  await app.register(healthRoutes, { prefix: '/api' });
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(ingestRoutes, { prefix: '/api' });
  await app.register(readingsRoutes, { prefix: '/api' });
  await app.register(liveRoutes, { prefix: '/api' });
  await app.register(alertRoutes, { prefix: '/api' });
  await app.register(adminRoutes, { prefix: '/api' });
  await app.register(exportRoutes, { prefix: '/api' });

  app.get('/', async () => ({
    name: 'CiberLab Vital API',
    version: '0.1.0',
    docs: '/api/health',
    timestamp: new Date().toISOString(),
  }));

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send({ error: 'Ruta no encontrada' });
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error.validation) {
      return reply.code(400).send({
        error: 'Solicitud invalida',
        details: error.validation,
      });
    }

    request.log.error(error);

    const statusCode = error.statusCode ?? 500;
    return reply.code(statusCode).send({
      error: statusCode < 500 ? error.message : 'Error interno del servidor',
    });
  });

  return app;
}
