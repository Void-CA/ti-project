import { loginSchema, type SessionUser } from '@ciberlab/contracts';
import type { FastifyPluginAsync } from 'fastify';
import { prisma } from '../db';
import { env } from '../env';
import { audit } from '../lib/audit';
import { verifyPassword } from '../lib/password';
import { SESSION_COOKIE } from '../plugins/auth';

const authRoutes: FastifyPluginAsync = async (app) => {
  app.post(
    '/login',
    {
      config: {
        rateLimit: {
          max: env.loginRateLimitMax,
          timeWindow: '15 minutes',
        },
      },
    },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Datos de acceso invalidos' });
      }

      const email = parsed.data.email.trim().toLowerCase();
      const user = await prisma.user.findUnique({ where: { email } });

      if (!user || !user.isActive) {
        await audit({ action: 'LOGIN_FAILED', entity: 'user', metadata: { email } });
        return reply.code(401).send({ error: 'Credenciales invalidas' });
      }

      const valid = await verifyPassword(user.passwordHash, parsed.data.password);
      if (!valid) {
        await audit({
          userId: user.id,
          action: 'LOGIN_FAILED',
          entity: 'user',
          entityId: user.id,
        });
        return reply.code(401).send({ error: 'Credenciales invalidas' });
      }

      const token = await reply.jwtSign({
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      });

      reply.setCookie(SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.cookieSecure,
        path: '/',
        maxAge: 8 * 60 * 60,
      });

      await audit({
        userId: user.id,
        action: 'LOGIN',
        entity: 'user',
        entityId: user.id,
      });

      const sessionUser: SessionUser = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      };

      return { user: sessionUser };
    },
  );

  app.post('/logout', async (request, reply) => {
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.code(204).send();
  });

  app.get('/me', { preHandler: app.authenticate }, async (request, reply) => {
    const user = await prisma.user.findUnique({ where: { id: request.user.sub } });

    if (!user || !user.isActive) {
      reply.clearCookie(SESSION_COOKIE, { path: '/' });
      return reply.code(401).send({ error: 'Sesión invalida' });
    }

    const sessionUser: SessionUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    return { user: sessionUser };
  });
};

export default authRoutes;
