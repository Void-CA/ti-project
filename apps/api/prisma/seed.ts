import { hash } from '@node-rs/argon2';
import { Prisma, PrismaClient, type Variable } from '@prisma/client';
import {
  DEFAULT_SCHEDULE,
  DEFAULT_THRESHOLDS,
  type Severity,
  type Variable as ContractVariable,
} from '@ciberlab/contracts';
import { generateHistoricalReadings, sevenDayWindow } from '@ciberlab/simulation';
import { recomputeBuckets } from '../src/lib/rollup';
import { buildHistoricalAlerts } from './historical-alerts';

const prisma = new PrismaClient();

const LOCATIONS = [
  { code: 'LAB', name: 'Medidor general', type: 'LAB' as const, x: 500, y: 330 },
  { code: 'Z01', name: 'Electrónica', type: 'ZONE' as const, x: 255, y: 215 },
  { code: 'Z02', name: 'Cómputo', type: 'ZONE' as const, x: 745, y: 215 },
  { code: 'P01', name: 'Puesto 01', type: 'WORKSTATION' as const, x: 230, y: 475 },
  { code: 'P02', name: 'Puesto 02', type: 'WORKSTATION' as const, x: 420, y: 475 },
  { code: 'P03', name: 'Puesto 03', type: 'WORKSTATION' as const, x: 610, y: 475 },
  { code: 'P04', name: 'Puesto 04', type: 'WORKSTATION' as const, x: 800, y: 475 },
];

const USERS = [
  {
    email: 'admin@ciberlab.local',
    name: 'Administrador CiberLab',
    password: 'Admin123!',
    role: 'ADMIN' as const,
  },
  {
    email: 'coordinador@ciberlab.local',
    name: 'Coordinador de Laboratorio',
    password: 'Coord123!',
    role: 'COORDINATOR' as const,
  },
  {
    email: 'viewer@ciberlab.local',
    name: 'Visitante de Consulta',
    password: 'Viewer123!',
    role: 'VIEWER' as const,
  },
];

async function main() {
  console.log('Limpiando datos previos...');
  await prisma.auditLog.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.reading.deleteMany();
  await prisma.threshold.deleteMany();
  await prisma.schedule.deleteMany();
  await prisma.user.deleteMany();
  await prisma.location.deleteMany();
  await prisma.ingestError.deleteMany();

  console.log('Creando ubicaciones y usuarios...');
  await prisma.location.createMany({ data: LOCATIONS });
  const locations = await prisma.location.findMany();
  const locationByCode = new Map(locations.map((location) => [location.code, location]));

  const users = [];
  for (const user of USERS) {
    const created = await prisma.user.create({
      data: {
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash: await hash(user.password),
      },
    });
    users.push(created);
  }

  const coordinator = users.find((user) => user.role === 'COORDINATOR');
  const admin = users.find((user) => user.role === 'ADMIN');

  console.log('Creando umbrales y horarios...');
  const thresholds = Object.entries(DEFAULT_THRESHOLDS).map(([variable, value]) => ({
    variable: variable as Variable,
    min: value.min,
    max: value.max,
    severity: value.severity as Severity,
  }));
  await prisma.threshold.createMany({ data: thresholds });

  const schedules = DEFAULT_SCHEDULE.map((schedule) => ({
    dayOfWeek: schedule.dayOfWeek,
    startMinute: schedule.startMinute,
    endMinute: schedule.endMinute,
    capacity: schedule.capacity ?? 20,
  }));
  await prisma.schedule.createMany({ data: schedules });

  console.log('Generando 7 dias de lecturas sinteticas...');
  const { start, end } = sevenDayWindow();
  const generated = generateHistoricalReadings({
    start,
    end,
    intervalMinutes: 5,
    scenario: 'mixed',
  });

  const readingRows = generated.map((reading) => ({
    locationId: locationByCode.get(reading.locationCode)!.id,
    variable: reading.variable as Variable,
    value: reading.value,
    unit: reading.unit,
    ts: reading.ts,
    source: 'seed',
  }));

  const CHUNK = 2000;
  for (let index = 0; index < readingRows.length; index += CHUNK) {
    await prisma.reading.createMany({
      data: readingRows.slice(index, index + CHUNK),
      skipDuplicates: true,
    });
    process.stdout.write(`\r  lecturas insertadas: ${Math.min(index + CHUNK, readingRows.length)}`);
  }
  process.stdout.write('\n');

  // El resumen y el historico leen `ReadingRollup`, no la tabla cruda. Sin este
  // paso una base recien sembrada responde con datos de hace 24 h (o vacios)
  // hasta que la ingesta viva vuelva a llenar los buckets. Se usa el mismo
  // camino que la ingesta para no duplicar la logica de agregacion.
  console.log('Reconstruyendo rollup de 15 minutos...');
  const rollups = await recomputeBuckets(readingRows, prisma);
  console.log(`  buckets escritos    : ${rollups.upserted}`);

  console.log('Reconstruyendo alertas historicas...');
  const seedAlerts = buildHistoricalAlerts(
    generated,
    thresholds.map((threshold) => ({
      variable: threshold.variable as ContractVariable,
      min: threshold.min,
      max: threshold.max,
      severity: threshold.severity,
    })),
    schedules,
  );

  if (seedAlerts.length > 0) {
    await prisma.alert.createMany({
      data: seedAlerts.map((alert) => ({
        ruleCode: alert.ruleCode,
        locationId: locationByCode.get(alert.locationCode)!.id,
        variable: alert.variable as Variable,
        severity: alert.severity as Severity,
        status: alert.status,
        value: alert.value,
        thresholdSnapshot: alert.thresholdSnapshot as Prisma.InputJsonValue,
        firstSeenAt: alert.firstSeenAt,
        lastSeenAt: alert.lastSeenAt,
        acknowledgedById: alert.status === 'OPEN' ? null : (coordinator?.id ?? null),
        acknowledgedAt:
          alert.status === 'OPEN' ? null : new Date(alert.firstSeenAt.getTime() + 10 * 60_000),
        resolvedAt:
          alert.status === 'RESOLVED' ? new Date(alert.lastSeenAt.getTime() + 15 * 60_000) : null,
        notes: alert.notes,
      })),
    });
  }

  await prisma.auditLog.create({
    data: {
      userId: admin?.id,
      action: 'SEED_DATABASE',
      entity: 'system',
      metadata: {
        readings: readingRows.length,
        alerts: seedAlerts.length,
        start: start.toISOString(),
        end: end.toISOString(),
      },
    },
  });

  console.log('');
  console.log('Seed completado:');
  console.log(`  ubicaciones : ${locations.length}`);
  console.log(`  usuarios    : ${users.length}`);
  console.log(`  lecturas    : ${readingRows.length}`);
  console.log(`  alertas     : ${seedAlerts.length}`);
  console.log('');
  console.log('Credenciales de demo:');
  for (const user of USERS) {
    console.log(`  ${user.role.padEnd(12)} ${user.email} / ${user.password}`);
  }
}

main()
  .catch((error) => {
    console.error('Error en el seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
