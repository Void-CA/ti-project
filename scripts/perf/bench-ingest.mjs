#!/usr/bin/env node
/**
 * Benchmark for POST /api/ingest.
 *
 * Measures the write path so a rollup maintained at ingest time can be reported
 * NET of its write amplification: a read optimization that silently doubles the
 * write cost is not an optimization.
 *
 * Each batch carries the same 9 streams the simulator emits, with timestamps
 * that walk forward in 5-second steps so every batch is unique (the ingest path
 * de-duplicates on UNIQUE(locationId, variable, ts), so a repeated batch would
 * measure the duplicate path instead of the insert path).
 *
 * Env:
 *   API_URL          default http://localhost:3001
 *   INGEST_API_KEY   default dev-ingest-key-change-me
 *   BENCH_BATCHES    default 60
 *   BENCH_WARMUP     default 10
 */

const API_URL = process.env.API_URL ?? 'http://localhost:3001';
const INGEST_API_KEY = process.env.INGEST_API_KEY ?? 'dev-ingest-key-change-me';
const BATCHES = Number(process.env.BENCH_BATCHES ?? 60);
const WARMUP = Number(process.env.BENCH_WARMUP ?? 10);
const VARIANT = process.env.INGEST_VARIANT ?? 'unlabelled';

const STREAMS = [
  { locationCode: 'Z01', variable: 'TEMPERATURE', value: 24.5, unit: '\u00b0C' },
  { locationCode: 'Z01', variable: 'HUMIDITY', value: 55.5, unit: '%' },
  { locationCode: 'Z02', variable: 'TEMPERATURE', value: 24.1, unit: '\u00b0C' },
  { locationCode: 'Z02', variable: 'HUMIDITY', value: 56.2, unit: '%' },
  { locationCode: 'P01', variable: 'OCCUPANCY', value: 3, unit: 'personas' },
  { locationCode: 'P02', variable: 'OCCUPANCY', value: 4, unit: 'personas' },
  { locationCode: 'P03', variable: 'OCCUPANCY', value: 2, unit: 'personas' },
  { locationCode: 'P04', variable: 'OCCUPANCY', value: 5, unit: 'personas' },
  { locationCode: 'LAB', variable: 'POWER', value: 820, unit: 'W' },
];

function buildBatch(step) {
  // Walk backwards from now so timestamps stay inside the ingest window
  // (rejects anything older than 2 h or more than 5 min in the future).
  const base = Date.now() - step * 5000;
  return STREAMS.map((stream) => ({
    ...stream,
    ts: new Date(base).toISOString(),
    source: 'perf-bench',
  }));
}

async function send(step) {
  const body = JSON.stringify({ readings: buildBatch(step) });
  const started = performance.now();
  const response = await fetch(`${API_URL}/api/ingest`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-ingest-key': INGEST_API_KEY },
    body,
  });
  const text = await response.text();
  const elapsed = performance.now() - started;

  if (!response.ok) {
    throw new Error(`ingest fallo (${response.status}): ${text.slice(0, 300)}`);
  }

  const parsed = JSON.parse(text);
  if (parsed.inserted !== 9) {
    throw new Error(
      `se esperaban 9 filas insertadas y llegaron ${parsed.inserted} ` +
        `(duplicadas: ${parsed.duplicates}, rechazadas: ${parsed.rejected})`,
    );
  }
  return elapsed;
}

function percentile(sorted, q) {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
}

async function main() {
  console.log('CiberLab Vital \u00b7 benchmark de ingesta');
  console.log(`  endpoint : POST /api/ingest (9 lecturas)`);
  console.log(`  variant  : ${VARIANT}`);
  console.log(`  lotes    : ${BATCHES} (+${WARMUP} de calentamiento)`);

  let step = WARMUP + BATCHES;
  for (let index = 0; index < WARMUP; index += 1) {
    await send(step);
    step -= 1;
  }

  const samples = [];
  for (let index = 0; index < BATCHES; index += 1) {
    samples.push(await send(step));
    step -= 1;
  }

  samples.sort((a, b) => a - b);
  const sum = samples.reduce((total, value) => total + value, 0);
  const stats = {
    min: samples[0],
    mean: sum / samples.length,
    p50: percentile(samples, 0.5),
    p95: percentile(samples, 0.95),
    p99: percentile(samples, 0.99),
    max: samples[samples.length - 1],
  };

  console.log(`  muestras : ${samples.length}`);
  for (const [label, value] of Object.entries(stats)) {
    console.log(`  ${label.padEnd(8)} : ${value.toFixed(1)} ms`);
  }
  console.log(
    `RESULT_JSON ${JSON.stringify({ variant: VARIANT, batches: BATCHES, samples: samples.length, ...stats })}`,
  );
}

main().catch((error) => {
  console.error(`Benchmark de ingesta fallo: ${error.message}`);
  process.exit(1);
});
