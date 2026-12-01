#!/usr/bin/env node
/**
 * Benchmark simple de la API:
 *   node scripts/benchmark.mjs
 * Requiere API y base de datos activas.
 */

const API_URL = process.env.API_URL ?? 'http://localhost:3001';
const REQUESTS = Number(process.env.BENCH_REQUESTS ?? 100);

async function main() {
  const login = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'coordinador@ciberlab.local',
      password: 'Coord123!',
    }),
  });

  if (!login.ok) {
    throw new Error(`Login fallo con HTTP ${login.status}`);
  }

  const cookie = login.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw new Error('No se recibio cookie de sesion');

  const samples = [];
  for (let index = 0; index < REQUESTS; index += 1) {
    const start = performance.now();
    const response = await fetch(`${API_URL}/api/summary`, { headers: { cookie } });
    await response.text();
    const elapsed = performance.now() - start;
    if (!response.ok) throw new Error(`Summary fallo con HTTP ${response.status}`);
    samples.push(elapsed);
  }

  samples.sort((a, b) => a - b);
  const min = samples[0];
  const max = samples[samples.length - 1];
  const avg = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  const p95 = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.95))];

  console.log('CiberLab Vital · benchmark');
  console.log(`  endpoint : GET /api/summary`);
  console.log(`  requests : ${REQUESTS}`);
  console.log(`  min      : ${min.toFixed(1)} ms`);
  console.log(`  avg      : ${avg.toFixed(1)} ms`);
  console.log(`  p95      : ${p95.toFixed(1)} ms`);
  console.log(`  max      : ${max.toFixed(1)} ms`);
}

main().catch((error) => {
  console.error(`Benchmark fallo: ${error.message}`);
  process.exit(1);
});
