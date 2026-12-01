import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import type { Role } from '@ciberlab/contracts';
import fp from 'fastify-plugin';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../env';

export const SESSION_COOKIE = 'ciberlab_session';

export default fp(async (app) => {
  await app.register(cookie, { secret: env.JWT_SECRET });

  await app.register(jwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: '8h' },
    cookie: {
      cookieName: SESSION_COOKIE,
      signed: false,
    },
  });

  async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      await request.jwtVerify();
    } catch {
      reply.code(401).send({ error: 'No autenticado' });
    }
  }

  function requireRole(...roles: Role[]) {
    return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      try {
        await request.jwtVerify();
      } catch {
        reply.code(401).send({ error: 'No autenticado' });
        return;
      }

      if (!roles.includes(request.user.role)) {
        reply.code(403).send({ error: 'No tienes permisos para esta acción' });
      }
    };
  }

  app.decorate('authenticate', authenticate);
  app.decorate('requireRole', requireRole);
});
