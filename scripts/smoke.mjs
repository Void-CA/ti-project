#!/usr/bin/env node
/**
 * Smoke test E2E sin navegador:
 * login -> ingesta -> alerta -> duplicado -> acknowledge -> auto-resolucion -> export -> RBAC.
 *
 * Requiere la API y la base de datos activas:
 *   docker compose up -d db
 *   pnpm db:deploy && pnpm db:seed
 *   pnpm dev:api
 *   node scripts/smoke.mjs
 */

const API_URL = process.env.API_URL ?? 'http://localhost:3001';
const INGEST_API_KEY = process.env.INGEST_API_KEY ?? 'dev-ingest-key-change-me';

function ok(message) {
  console.log(`  OK  ${message}`);
}

function fail(message) {
  console.error(`  FAIL ${message}`);
  process.exitCode = 1;
  throw new Error(message);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function login(email, password) {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await response.json().catch(() => ({}));
  const setCookie = response.headers.get('set-cookie');
  if (!response.ok || !setCookie) {
    fail(`login ${email}: ${response.status} ${JSON.stringify(body)}`);
  }
  return setCookie.split(';')[0];
}

async function ingest(readings) {
  const response = await fetch(`${API_URL}/api/ingest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-ingest-key': INGEST_API_KEY,
    },
    body: JSON.stringify({ readings }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) fail(`ingesta: ${response.status} ${JSON.stringify(body)}`);
  return body;
}

async function ingestRaw(readings) {
  const response = await fetch(`${API_URL}/api/ingest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-ingest-key': INGEST_API_KEY,
    },
    body: JSON.stringify({ readings }),
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

async function findAlert(cookie, id) {
  const response = await fetch(`${API_URL}/api/alerts?status=ALL&limit=100`, {
    headers: { cookie },
  });
  const alerts = await response.json();
  return id ? alerts.find((item) => item.id === id) : alerts;
}

async function main() {
  console.log('CiberLab Vital · smoke test');
  console.log(`API: ${API_URL}\n`);

  const health = await fetch(`${API_URL}/api/health`);
  if (!health.ok) fail(`health respondio ${health.status}`);
  ok('API y base de datos responden');

  const badLogin = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@ciberlab.local', password: 'ClaveIncorrecta123!' }),
  });
  if (badLogin.status !== 401)
    fail(`login invalido: se esperaba 401, se obtuvo ${badLogin.status}`);
  ok('login con clave incorrecta devuelve 401');

  const cookie = await login('coordinador@ciberlab.local', 'Coord123!');
  ok('login de coordinador');

  const readingsFrom = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  const readingsTo = new Date().toISOString();
  const readingsResponse = await fetch(
    `${API_URL}/api/readings?variable=TEMPERATURE&bucket=15m` +
      `&from=${encodeURIComponent(readingsFrom)}&to=${encodeURIComponent(readingsTo)}`,
    { headers: { cookie } },
  );
  const readingsBody = await readingsResponse.json().catch(() => ({}));
  if (
    !readingsResponse.ok ||
    !Array.isArray(readingsBody.points) ||
    readingsBody.points.length === 0
  ) {
    fail('el historico agregado no devolvio puntos');
  }
  ok(`historico agregado con ${readingsBody.points.length} puntos`);

  const liveResponse = await fetch(`${API_URL}/api/live`, { headers: { cookie } });
  const liveBody = await liveResponse.json().catch(() => ({}));
  if (
    !liveResponse.ok ||
    !Array.isArray(liveBody.streams) ||
    liveBody.streams.length !== 9 ||
    !Array.isArray(liveBody.recent) ||
    liveBody.recent.length === 0 ||
    !Array.isArray(liveBody.series?.TEMPERATURE)
  ) {
    fail(
      `monitoreo en vivo invalido: ${liveResponse.status} ${JSON.stringify(liveBody).slice(0, 200)}`,
    );
  }
  ok(
    `monitoreo en vivo con ${liveBody.streams.length} flujos y ${liveBody.readingsPerMinute} lecturas/min`,
  );

  const now = Date.now();

  // Ventana futura corta: el motor evalua hasta el timestamp del lote, asi
  // que no necesita esperar al siguiente tick del emisor MQTT.
  const highBase = now + 30_000;

  const rejected = await ingestRaw([
    {
      locationCode: 'Z01',
      variable: 'TEMPERATURE',
      value: 999,
      unit: '\u00b0C',
      ts: new Date(now).toISOString(),
      source: 'smoke',
    },
  ]);
  if (rejected.status !== 400 || (rejected.body.rejected ?? 0) < 1) {
    fail(
      `validacion de rango: se esperaba rechazo, se obtuvo ${rejected.status} ${JSON.stringify(rejected.body)}`,
    );
  }
  ok('lectura fuera de rango fisico rechazada');

  const rejectedLocationVariable = await ingestRaw([
    {
      locationCode: 'P01',
      variable: 'TEMPERATURE',
      value: 22,
      unit: '\u00b0C',
      ts: new Date(now).toISOString(),
      source: 'smoke',
    },
  ]);
  if (
    rejectedLocationVariable.status !== 400 ||
    (rejectedLocationVariable.body.rejected ?? 0) < 1
  ) {
    fail('se esperaba rechazo de temperatura en un puesto de trabajo');
  }
  ok('variable incompatible con el tipo de ubicacion rechazada');

  const highReadings = [0, 1, 2].map((index) => ({
    locationCode: 'P03',
    variable: 'OCCUPANCY',
    value: 25,
    unit: 'personas',
    ts: new Date(highBase + index * 1_000).toISOString(),
    source: 'smoke',
  }));

  const firstIngest = await ingest(highReadings);
  if ((firstIngest.inserted ?? 0) < 1) fail('la ingesta no inserto lecturas nuevas');
  ok(`ingesta de 3 lecturas (insertadas: ${firstIngest.inserted})`);

  const duplicateIngest = await ingest(highReadings);
  if ((duplicateIngest.inserted ?? 0) !== 0 || (duplicateIngest.duplicates ?? 0) < 1) {
    fail('la idempotencia no detecto el lote duplicado');
  }
  ok(`idempotencia: ${duplicateIngest.duplicates} lecturas duplicadas no se insertaron`);

  let alert = null;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const alerts = await findAlert(cookie);
    alert = alerts.find(
      (item) =>
        item.ruleCode === 'OCC_CAPACITY' && item.status === 'OPEN' && item.location.code === 'LAB',
    );
    if (alert) break;
    await sleep(1_000);
  }

  if (!alert) fail('no hay una alerta OCC_CAPACITY abierta a nivel de laboratorio');
  ok(`alerta OCC_CAPACITY agregada en LAB (valor ${alert.value}, ${alert.id.slice(0, 8)}...)`);

  const ack = await fetch(`${API_URL}/api/alerts/${alert.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', cookie },
    body: JSON.stringify({ action: 'ack', note: 'Smoke test automatico' }),
  });
  if (!ack.ok) fail(`acknowledge: ${ack.status} ${await ack.text()}`);
  ok('alerta reconocida por el coordinador');

  const duplicateAfterAck = await ingest(highReadings);
  if ((duplicateAfterAck.inserted ?? 0) !== 0) {
    fail('el reintento posterior al acknowledge no fue idempotente');
  }
  await sleep(500);
  const afterDuplicate = await findAlert(cookie, alert.id);
  if (afterDuplicate?.status !== 'ACKNOWLEDGED') {
    fail(`el reintento no debe reevaluar alertas (estado: ${afterDuplicate?.status ?? '?'})`);
  }
  ok('reintento de un lote no reevalúa ni reabre la alerta');

  const normalReadings = [0, 1, 2].map((index) => ({
    locationCode: 'P03',
    variable: 'OCCUPANCY',
    value: 0,
    unit: 'personas',
    ts: new Date(highBase + 10_000 + index * 1_000).toISOString(),
    source: 'smoke',
  }));
  await ingest(normalReadings);

  let resolved = null;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    resolved = await findAlert(cookie, alert.id);
    if (resolved?.status === 'RESOLVED') break;
    await sleep(1_000);
  }
  if (resolved?.status !== 'RESOLVED') fail('la alerta no se auto-resolvio');
  ok('auto-resolucion tras 3 lecturas normales');

  const exportResponse = await fetch(`${API_URL}/api/export?variable=TEMPERATURE`, {
    headers: { cookie },
  });
  const csv = await exportResponse.text();
  if (!exportResponse.ok || !csv.startsWith('timestamp,location,variable')) {
    fail(`export CSV invalido: ${exportResponse.status}`);
  }
  ok(`export CSV con ${csv.split('\n').length - 1} filas`);

  const summaryStarted = performance.now();
  const summaryResponse = await fetch(`${API_URL}/api/summary`, { headers: { cookie } });
  const summary = await summaryResponse.json();
  const summaryMs = Math.round(performance.now() - summaryStarted);
  if (!summaryResponse.ok || !summary.variables?.TEMPERATURE) {
    fail('summary invalido');
  }
  if (
    !Array.isArray(summary.variables.TEMPERATURE.series) ||
    summary.variables.TEMPERATURE.series.length === 0
  ) {
    fail('summary sin serie de temperatura; revisa el rollup del seed');
  }
  ok(
    `summary con ${summary.locations?.length ?? 0} ubicaciones y ` +
      `${summary.variables.TEMPERATURE.series.length} puntos en ${summaryMs} ms`,
  );

  const viewerCookie = await login('viewer@ciberlab.local', 'Viewer123!');
  const forbidden = await fetch(`${API_URL}/api/thresholds/TEMPERATURE`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', cookie: viewerCookie },
    body: JSON.stringify({ min: 10, max: 40, severity: 'WARNING' }),
  });
  if (forbidden.status !== 403) fail(`RBAC: se esperaba 403, se obtuvo ${forbidden.status}`);
  ok('RBAC bloquea a viewer al editar umbrales');

  const forbiddenExport = await fetch(`${API_URL}/api/export?variable=TEMPERATURE`, {
    headers: { cookie: viewerCookie },
  });
  if (forbiddenExport.status !== 403) {
    fail(`RBAC de exportacion: se esperaba 403, se obtuvo ${forbiddenExport.status}`);
  }
  ok('RBAC bloquea a viewer al exportar CSV');

  console.log('\nSmoke test completado correctamente.');
}

main().catch((error) => {
  console.error(`\nSmoke test fallo: ${error.message}`);
  process.exit(1);
});
