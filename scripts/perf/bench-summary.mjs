#!/usr/bin/env node
/**
 * Benchmark de GET /api/summary.
 *
 * Mide el endpoint tal como lo consume el panel: sesion autenticada, peticiones
 * secuenciales y cuerpo consumido por completo. Reporta percentiles y, sobre
 * todo, deja registro del escenario en el que se midio, porque un numero sin el
 * volumen de datos detras no significa nada.
 *
 * Para que la medicion sea representativa hay que cargar antes el fixture denso
 * de 24 h a cadencia de 5 segundos (pnpm perf:fixture), que es lo que hace que
 * la ventana del endpoint contenga ~159.000 filas y no las ~2.600 del seed.
 *
 * Entorno:
 *   API_URL          default http://localhost:3001
 *   BENCH_WARMUP     peticiones descartadas antes de medir (default 10)
 *   BENCH_RUNS       corridas medidas (default 5)
 *   BENCH_REQUESTS   peticiones por corrida (default 25)
 *   BENCH_LABEL      etiqueta que aparece en el informe (default 'summary')
 */

const API_URL = process.env.API_URL ?? 'http://localhost:3001';
const WARMUP = Number(process.env.BENCH_WARMUP ?? 10);
const RUNS = Number(process.env.BENCH_RUNS ?? 5);
const REQUESTS = Number(process.env.BENCH_REQUESTS ?? 25);
const LABEL = process.env.BENCH_LABEL ?? 'summary';

async function login() {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'coordinador@ciberlab.local', password: 'Coord123!' }),
  });

  if (!response.ok) {
    throw new Error(`login fallo con HTTP ${response.status}`);
  }

  const cookie = (response.headers.get('set-cookie') ?? '').split(';')[0];
  if (!cookie) throw new Error('login sin cookie de sesion');
  return cookie;
}

async function measure(cookie) {
  const started = performance.now();
  const response = await fetch(`${API_URL}/api/summary`, { headers: { cookie } });
  const body = await response.text();
  const elapsed = performance.now() - started;

  if (!response.ok) {
    throw new Error(`GET /api/summary fallo con HTTP ${response.status}: ${body.slice(0, 200)}`);
  }
  return elapsed;
}

function percentile(sorted, q) {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
}

async function main() {
  const cookie = await login();

  for (let index = 0; index < WARMUP; index += 1) {
    await measure(cookie);
  }

  const samples = [];
  for (let run = 0; run < RUNS; run += 1) {
    for (let index = 0; index < REQUESTS; index += 1) {
      samples.push(await measure(cookie));
    }
  }

  samples.sort((a, b) => a - b);
  const stats = {
    min: samples[0],
    mean: samples.reduce((total, value) => total + value, 0) / samples.length,
    p50: percentile(samples, 0.5),
    p95: percentile(samples, 0.95),
    p99: percentile(samples, 0.99),
    max: samples[samples.length - 1],
  };

  console.log('CiberLab Vital · benchmark de resumen');
  console.log(`  endpoint : GET /api/summary`);
  console.log(`  etiqueta : ${LABEL}`);
  console.log(`  corridas : ${RUNS}`);
  console.log(`  peticiones: ${REQUESTS} por corrida (+${WARMUP} de calentamiento)`);
  console.log(`  muestras : ${samples.length}`);
  for (const [label, value] of Object.entries(stats)) {
    console.log(`  ${label.padEnd(8)} : ${value.toFixed(1)} ms`);
  }
  console.log(
    `RESULT_JSON ${JSON.stringify({ label: LABEL, runs: RUNS, requests: REQUESTS, samples: samples.length, ...stats })}`,
  );
}

main().catch((error) => {
  console.error(`Benchmark fallo: ${error.message}`);
  process.exit(1);
});
