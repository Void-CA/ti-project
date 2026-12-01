#!/usr/bin/env node
/**
 * Harness de equivalencia para GET /api/summary.
 *
 * Sirve para comprobar que un cambio en `GET /api/summary` (un refactor, una
 * migracion de datos, un cambio de indices) no altera el contrato observable:
 *
 *   node scripts/perf/equivalence.mjs capture antes
 *   # ... aplicar el cambio y reiniciar la API ...
 *   node scripts/perf/equivalence.mjs capture despues
 *   node scripts/perf/equivalence.mjs compare antes despues
 *
 * `capture` guarda el payload canonico (sin `generatedAt`, claves ordenadas
 * recursivamente, indent de 2 espacios) en scripts/perf/.cache/.
 * `compare` reporta la ruta JSON del primer valor distinto y sale con codigo 1.
 *
 * Variables de entorno:
 *   API_URL   (http://localhost:3001)
 *
 * No usa dependencias externas: solo `fetch` global y el modulo `fs`.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const API_URL = process.env.API_URL ?? 'http://localhost:3001';
const CACHE_DIR = path.resolve('scripts/perf/.cache');

const EMAIL = 'coordinador@ciberlab.local';
const PASSWORD = 'Coord123!';

/** Etiquetas validas: solo caracteres seguros para un nombre de archivo. */
const LABEL_PATTERN = /^[A-Za-z0-9._-]+$/;

function usage(message) {
  if (message) console.error(`error: ${message}`);
  console.error(
    [
      'uso:',
      '  node scripts/perf/equivalence.mjs capture <label>',
      '  node scripts/perf/equivalence.mjs compare <labelA> <labelB>',
    ].join('\n'),
  );
  process.exitCode = 1;
}

function cacheFile(label) {
  if (!LABEL_PATTERN.test(label)) {
    throw new Error(`etiqueta invalida: "${label}" (use letras, digitos, ".", "_" o "-")`);
  }
  return path.join(CACHE_DIR, `summary-${label}.json`);
}

async function login() {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });

  if (!response.ok) throw new Error(`login fallo con HTTP ${response.status}`);

  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw new Error('no se recibio cookie de sesion');
  return cookie;
}

async function fetchSummary(cookie) {
  const response = await fetch(`${API_URL}/api/summary`, { headers: { cookie } });
  const raw = await response.text();

  if (!response.ok) {
    throw new Error(`GET /api/summary fallo con HTTP ${response.status}: ${raw.slice(0, 200)}`);
  }

  return JSON.parse(raw);
}

/** Ordena las claves de forma recursiva; los arreglos conservan su orden. */
function sortKeysDeep(value) {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value === null || typeof value !== 'object') return value;

  const sorted = {};
  for (const key of Object.keys(value).sort()) {
    sorted[key] = sortKeysDeep(value[key]);
  }
  return sorted;
}

function preview(value) {
  if (Array.isArray(value)) return `[arreglo de ${value.length} elementos]`;
  const text = JSON.stringify(value);
  if (text === undefined) return String(value);
  return text.length > 200 ? `${text.slice(0, 200)}...` : text;
}

function childPath(parent, key) {
  if (!parent) return key;
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) return `${parent}.${key}`;
  return `${parent}[${JSON.stringify(key)}]`;
}

function describeType(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

const MISSING = Symbol('missing');

/**
 * Primer diferencia en orden canonico (claves ordenadas). Devuelve
 * `{ path, actual, expected }` o null si son identicos.
 */
function firstDifference(actual, expected, path_) {
  const actualType = describeType(actual);
  const expectedType = describeType(expected);

  if (actualType !== expectedType) return { path: path_, actual, expected };

  if (actualType === 'array') {
    if (actual.length !== expected.length) return { path: path_, actual, expected };

    for (let index = 0; index < actual.length; index += 1) {
      const difference = firstDifference(actual[index], expected[index], `${path_}[${index}]`);
      if (difference) return difference;
    }
    return null;
  }

  if (actualType === 'object') {
    const keys = [...new Set([...Object.keys(actual), ...Object.keys(expected)])].sort();

    for (const key of keys) {
      const actualValue = Object.hasOwn(actual, key) ? actual[key] : MISSING;
      const expectedValue = Object.hasOwn(expected, key) ? expected[key] : MISSING;

      if (actualValue === MISSING || expectedValue === MISSING) {
        return { path: childPath(path_, key), actual: actualValue, expected: expectedValue };
      }

      const difference = firstDifference(actualValue, expectedValue, childPath(path_, key));
      if (difference) return difference;
    }
    return null;
  }

  return Object.is(actual, expected) ? null : { path: path_, actual, expected };
}

function renderMissing(value) {
  return value === MISSING ? '(ausente)' : preview(value);
}

async function capture(label) {
  const file = cacheFile(label);
  const cookie = await login();
  const payload = await fetchSummary(cookie);

  // Solo se descarta la marca de tiempo de generacion; el resto debe coincidir.
  delete payload.generatedAt;

  const canonical = `${JSON.stringify(sortKeysDeep(payload), null, 2)}\n`;
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(file, canonical, 'utf8');

  console.log(`captura   : ${label}`);
  console.log(`archivo   : ${file}`);
  console.log(`bytes     : ${Buffer.byteLength(canonical, 'utf8')}`);
}

async function compare(labelA, labelB) {
  const fileA = cacheFile(labelA);
  const fileB = cacheFile(labelB);

  const [payloadA, payloadB] = await Promise.all([
    readFile(fileA, 'utf8').then((text) => JSON.parse(text)),
    readFile(fileB, 'utf8').then((text) => JSON.parse(text)),
  ]);

  const difference = firstDifference(payloadA, payloadB, '');

  if (!difference) {
    console.log(`IDENTICOS: ${labelA} y ${labelB} producen el mismo payload canonico.`);
    console.log(`  ${fileA}`);
    console.log(`  ${fileB}`);
    return;
  }

  console.error(`DIFERENCIA en: ${difference.path || '(raiz)'}`);
  console.error(`  ${labelA}: ${renderMissing(difference.actual)}`);
  console.error(`  ${labelB}: ${renderMissing(difference.expected)}`);
  process.exitCode = 1;
}

async function main() {
  const [command, ...args] = process.argv.slice(2);

  if (command === 'capture') {
    if (args.length !== 1) return usage('capture requiere exactamente una etiqueta');
    return capture(args[0]);
  }

  if (command === 'compare') {
    if (args.length !== 2) return usage('compare requiere exactamente dos etiquetas');
    return compare(args[0], args[1]);
  }

  return usage(command ? `comando desconocido: ${command}` : 'falta el comando');
}

main().catch((error) => {
  console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
