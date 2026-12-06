import { generateLiveReadings, type Scenario } from '@ciberlab/simulation';
import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const SCENARIOS = ['normal', 'heatwave', 'humidity', 'power-spike', 'after-hours'] as const;

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function normalizeScenario(value: string | undefined): Scenario {
  if (!value) return 'normal';
  return (SCENARIOS as readonly string[]).includes(value) ? (value as Scenario) : 'normal';
}

const scenario = normalizeScenario(argValue('scenario') ?? process.env.SIM_SCENARIO);
const intervalSeconds = Math.max(
  1,
  Number(argValue('interval') ?? process.env.SIM_INTERVAL ?? 5) || 5,
);
const once = process.argv.includes('--once');
const apiUrl = process.env.API_URL ?? 'http://localhost:3001';
const ingestKey = process.env.INGEST_API_KEY ?? 'dev-ingest-key-change-me';

interface IngestResponse {
  accepted?: number;
  inserted?: number;
  rejected?: number;
  duplicates?: number;
  errors?: Array<{ locationCode?: string; reason: string }>;
}

function printHelp() {
  console.log(`CiberLab Vital - simulador de sensores

Uso:
  pnpm --filter @ciberlab/simulator start -- [opciones]

Opciones:
  --scenario <nombre>   normal | heatwave | humidity | power-spike | after-hours
  --interval <segundos> intervalo entre lotes (por defecto 5)
  --once                envia un solo lote y termina

Variables de entorno:
  API_URL               por defecto http://localhost:3001
  INGEST_API_KEY        clave compartida con la API
  SIM_SCENARIO          escenario por defecto
  SIM_INTERVAL          intervalo por defecto
`);
}

async function sendBatch(): Promise<void> {
  const readings = generateLiveReadings(new Date(), scenario);

  const response = await fetch(`${apiUrl}/api/ingest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-ingest-key': ingestKey,
    },
    body: JSON.stringify({ readings }),
    signal: AbortSignal.timeout(10_000),
  });

  const body = (await response.json().catch(() => ({}))) as IngestResponse;

  if (!response.ok) {
    throw new Error(`ingesta HTTP ${response.status}: ${JSON.stringify(body)}`);
  }

  const timestamp = new Date().toLocaleTimeString('es-MX');
  console.log(
    `[sim] ${timestamp} · ${scenario.padEnd(12)} · aceptadas=${body.accepted ?? 0} ` +
      `insertadas=${body.inserted ?? 0} duplicadas=${body.duplicates ?? 0} ` +
      `rechazadas=${body.rejected ?? 0}`,
  );

  if (body.errors?.length) {
    for (const error of body.errors) {
      console.warn(`  ! ${error.locationCode ?? '?'}: ${error.reason}`);
    }
  }
}

async function main(): Promise<void> {
  if (process.argv.includes('--help')) {
    printHelp();
    return;
  }

  console.log('CiberLab Vital · simulador de sensores');
  console.log(`  API       : ${apiUrl}`);
  console.log(`  Escenario : ${scenario}`);
  console.log(`  Intervalo : ${intervalSeconds}s`);
  console.log('');

  if (once) {
    await sendBatch();
    return;
  }

  let running = true;
  process.on('SIGINT', () => {
    running = false;
    console.log('\n[sim] detenido');
    process.exit(0);
  });

  while (running) {
    try {
      await sendBatch();
    } catch (error) {
      console.error(
        '[sim] error de envío:',
        error instanceof Error ? error.message : String(error),
      );
    }

    await new Promise((resolve) => setTimeout(resolve, intervalSeconds * 1000));
  }
}

main().catch((error) => {
  console.error('[sim] error fatal:', error);
  process.exit(1);
});
