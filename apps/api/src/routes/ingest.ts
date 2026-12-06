import { timingSafeEqual } from 'node:crypto';
import {
  VARIABLE_META,
  ingestRequestSchema,
  isVariableAllowedInLocation,
  type IngestResult,
  type Variable,
} from '@ciberlab/contracts';
import { Prisma } from '@prisma/client';
import type { FastifyPluginAsync } from 'fastify';
import { prisma } from '../db';
import { env } from '../env';
import { evaluateAlerts, type IncomingReading } from '../lib/alerts';
import { recomputeBuckets } from '../lib/rollup';

function isValidIngestKey(provided: string | string[] | undefined): boolean {
  if (typeof provided !== 'string') return false;

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(env.INGEST_API_KEY);

  if (providedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(providedBuffer, expectedBuffer);
}

const ingestRoutes: FastifyPluginAsync = async (app) => {
  app.post('/ingest', async (request, reply) => {
    if (!isValidIngestKey(request.headers['x-ingest-key'])) {
      return reply.code(401).send({ error: 'Clave de ingesta invalida' });
    }

    const parsed = ingestRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Payload de ingesta invalido',
        details: parsed.error.flatten(),
      });
    }

    const locations = await prisma.location.findMany();
    const locationByCode = new Map(locations.map((location) => [location.code, location]));

    const now = Date.now();
    const valid: Array<{
      locationId: string;
      variable: Variable;
      value: number;
      unit: string;
      ts: Date;
      source: string;
    }> = [];
    const errors: IngestResult['errors'] = [];
    const rawErrors: Array<{ raw: Prisma.InputJsonValue; reason: string }> = [];

    for (const reading of parsed.data.readings) {
      const location = locationByCode.get(reading.locationCode.toUpperCase());
      const meta = VARIABLE_META[reading.variable];

      const reject = (reason: string) => {
        errors.push({
          locationCode: reading.locationCode,
          variable: reading.variable,
          reason,
        });
        rawErrors.push({
          raw: reading as unknown as Prisma.InputJsonValue,
          reason,
        });
      };

      if (!location) {
        reject(`Ubicación desconocida: ${reading.locationCode}`);
        continue;
      }

      if (!isVariableAllowedInLocation(location.type, reading.variable)) {
        reject(`Variable ${reading.variable} no permitida en ${location.code}`);
        continue;
      }

      if (reading.unit !== meta.unit) {
        reject(`Unidad invalida para ${reading.variable}: se esperaba ${meta.unit}`);
        continue;
      }

      const ts = new Date(reading.ts);
      if (Number.isNaN(ts.getTime())) {
        reject('Timestamp invalido');
        continue;
      }

      if (ts.getTime() > now + 5 * 60_000) {
        reject('Timestamp demasiado en el futuro');
        continue;
      }

      if (ts.getTime() < now - 2 * 60 * 60_000) {
        reject('Timestamp demasiado antiguo para ingesta en vivo');
        continue;
      }

      if (reading.value < meta.physicalMin || reading.value > meta.physicalMax) {
        reject(
          `Valor fuera de rango físico (${meta.physicalMin}..${meta.physicalMax} ${meta.unit})`,
        );
        continue;
      }

      valid.push({
        locationId: location.id,
        variable: reading.variable,
        value: reading.value,
        unit: reading.unit,
        ts,
        source: reading.source ?? 'simulator',
      });
    }

    let inserted = 0;
    if (valid.length > 0) {
      // `createManyAndReturn` devuelve SOLO las filas que entraron. Asi un
      // reintento del mismo lote no vuelve a evaluar las reglas de alerta.
      const created = await prisma.reading.createManyAndReturn({
        data: valid,
        skipDuplicates: true,
        select: {
          locationId: true,
          variable: true,
          value: true,
          ts: true,
        },
      });
      inserted = created.length;

      // Rollup incremental: se recalcula el bucket completo desde la tabla
      // cruda, no se incrementa ningun contador. Se usan tambien las lecturas
      // duplicadas para reparar un rollup que haya quedado incompleto si una
      // ingesta previa fallo despues del createMany.
      await recomputeBuckets(valid);

      // Las alertas, en cambio, solo se evaluan con filas nuevas: reintentar el
      // mismo lote no debe reabrir una alerta que el usuario ya resolvio.
      if (created.length > 0) {
        await evaluateAlerts(created as IncomingReading[]);
      }
    }

    if (rawErrors.length > 0) {
      await prisma.ingestError.createMany({ data: rawErrors });
    }

    const response: IngestResult = {
      accepted: valid.length,
      inserted,
      duplicates: valid.length - inserted,
      rejected: errors.length,
      errors: errors.slice(0, 10),
    };

    return reply.code(valid.length > 0 ? 202 : 400).send(response);
  });
};

export default ingestRoutes;
