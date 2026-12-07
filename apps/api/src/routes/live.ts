import { type LiveResponse } from '@ciberlab/contracts';
import type { FastifyPluginAsync } from 'fastify';
import { prisma } from '../db';
import {
  buildLiveStreams,
  buildRecentFeed,
  latestStreamTs,
  LIVE_FEED_SIZE,
  LIVE_WINDOW_MS,
  liveSeries,
  type LiveLatestRow,
} from '../lib/live';
import { BUCKET_MINUTES } from '../lib/rollup';

const liveRoutes: FastifyPluginAsync = async (app) => {
  app.get('/live', { preHandler: app.authenticate }, async (): Promise<LiveResponse> => {
    const now = new Date();
    const since = new Date(now.getTime() - LIVE_WINDOW_MS);
    const lastMinute = new Date(now.getTime() - 60_000);

    const [locations, latest, raw, recent, activeAlerts, readingsPerMinute] = await Promise.all([
      prisma.location.findMany({
        select: { id: true, code: true, name: true, type: true },
      }),
      // El rollup se actualiza en la misma transaccion logica de la ingesta
      // (`recomputeBuckets` se espera antes de responder), asi que su
      // `lastTs` sirve para detectar flujos caidos sin escanear la tabla
      // cruda completa.
      prisma.$queryRaw<LiveLatestRow[]>`
        SELECT DISTINCT ON (rr."locationId", rr.variable)
          rr."locationId" AS "locationId",
          rr.variable::text AS variable,
          rr.last,
          rr."lastTs" AS "lastTs"
        FROM "ReadingRollup" rr
        WHERE rr."bucketMinutes" = ${BUCKET_MINUTES}
        ORDER BY rr."locationId", rr.variable, rr."bucketStart" DESC
      `,
      prisma.reading.findMany({
        where: { ts: { gte: since } },
        orderBy: { ts: 'asc' },
        select: { id: true, locationId: true, variable: true, value: true, ts: true },
      }),
      prisma.reading.findMany({
        take: LIVE_FEED_SIZE,
        orderBy: { ts: 'desc' },
        select: {
          id: true,
          variable: true,
          value: true,
          ts: true,
          location: { select: { code: true, name: true } },
        },
      }),
      prisma.alert.count({ where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } } }),
      prisma.reading.count({ where: { ts: { gte: lastMinute } } }),
    ]);

    const streams = buildLiveStreams(locations, latest, raw);
    const series = liveSeries(raw);

    return {
      generatedAt: now.toISOString(),
      lastReadingAt: latestStreamTs(streams),
      streams,
      series,
      recent: buildRecentFeed(recent),
      readingsPerMinute,
      activeAlerts,
    };
  });
};

export default liveRoutes;
