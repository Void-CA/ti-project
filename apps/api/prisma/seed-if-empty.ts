import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const count = await prisma.user.count();
await prisma.$disconnect();

if (count === 0) {
  console.log('Base de datos vacia: ejecutando seed inicial...');
  execSync('pnpm exec tsx prisma/seed.ts', { stdio: 'inherit' });
} else {
  console.log(`Base de datos con ${count} usuarios; no se ejecuta seed.`);
}
