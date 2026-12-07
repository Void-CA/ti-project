# ADR-0005 · Agregacion del resumen con rollups de 15 minutos

- **Estado:** aceptado
- **Fecha:** 2026-12-01
- **Contexto:** `GET /api/summary` tardaba 2,8 s con el volumen real del simulador.
- **Nota (2026-12-06):** el emisor que produce ese volumen vive ahora en `../ciberlab-simulator`; la medición sigue siendo válida para el mismo volumen. Ver [ADR-0008](0008-desacoplar-emisor.md).

## Problema

El endpoint materializaba las ultimas 24 h de `"Reading"` en Node y agregaba en JavaScript. El simulador emite 9 lecturas cada 5 segundos (1,8 filas por segundo), asi que la ventana de 24 h contiene ~159.000 filas, y el panel consulta el endpoint cada 5 segundos por pestana abierta.

Medido sobre un dataset determinista de 24 h a cadencia de 5 segundos:

- PostgreSQL ejecuta la consulta original en **68,6 ms**.
- El endpoint tarda **2.832 ms** (p50).
- `prisma.reading.findMany({ include: { location: true } })` cuesta 3.059 ms por si solo; con 4 columnas escalares, 793 ms; con `$queryRaw` de 4 columnas, 262 ms.

El cuello de botella no era SQL: era la materializacion de objetos por fila y la desproporcion de cardinalidad — 159.000 filas de entrada para un payload de ~38 kB.

## Decisión

Precomputar en la escritura. La ingesta mantiene una tabla derivada, `ReadingRollup`, con buckets de 15 minutos por `(locationId, variable)`:

- `sum` y `count` en lugar de `avg`, porque el promedio no es aditivo: un rango se compone como `sum(sum) / sum(count)`.
- `min`, `max`, y `first` / `last` con `firstTs` / `lastTs`.
- `internalWh`: las horas-watt de la integral trapezoidal internas al bucket, para POWER. Permite componer `energy.kwhToday` como `sum(internalWh)` mas los segmentos entre buckets contiguos, sin leer filas crudas.

`GET /api/summary` se sirve desde el rollup mas la relectura del unico bucket de borde. `"Reading"` sigue siendo la fuente de verdad: el rollup es derivado y se reconstruye con `pnpm perf:rollup-rebuild`.

La ingesta recalcula los buckets afectados desde la tabla cruda (`ON CONFLICT DO UPDATE`). Nunca incrementa contadores, porque `createMany({ skipDuplicates: true })` hace la ingesta idempotente y un reintento duplicaria cualquier acumulador.

## Alternativas

1. **Optimizar solo el JavaScript (variante A): 769 ms p50.** Real (3,7x), pero traslada el costo del ORM al recorrido en Node sin cambiar el numero de filas. Queda subsumida por la siguiente.
2. **Agregar en SQL en cada peticion (variante B): 118 ms p50.** Excelente y con costo de escritura cero, pero sigue escaneando ~159.000 filas por peticion. Se documenta como alternativa de repliegue si el rollup se retirara.
3. **Cache con Redis (cache-aside).** No reduce el costo del fallo en absoluto: 748 ms con cache frente a 769 ms sin cache. Solo amortiza entre clientes, y agrega infraestructura mas una ventana de datos obsoletos que el panel tendria que declarar. Con TTL igual al intervalo de poll, la tasa de acierto de un solo cliente es practicamente nula.
4. **Rollup de 15 minutos sin `internalWh`: 43,7 ms.** El 98 % del costo restante era la lectura cruda de POWER para la integral de energia, que un rollup grueso no puede reconstruir.
5. **Vista materializada con `REFRESH` periodico.** Descarta la ventana viva: el refresco es por lote y el panel mostraria datos de hace un refresco, sin forma de acotarlo por bucket.

## Consecuencias

- **Positivas:** `/api/summary` pasa de 2.832 ms a **6,8 ms p50** y de 159.192 filas materializadas a **997**. Cabe en un panel que consulta cada 5 segundos con tres ordenes de magnitud de margen.
- **Positivas:** la tabla derivada es reconstruible y verificable (`pnpm perf:rollup-rebuild`, `verify-rollup.ts`).
- **Negativas:** la escritura sube de 34,3 ms a **39,5 ms p50 (+15,2 %)** y de 36,5 ms a 43,1 ms p95 (+18 %).
- **Negativas:** aparece un invariante nuevo. El rollup es tan fresco como la ultima ejecucion de `recomputeBuckets`; una escritura fuera del camino de ingesta obliga a reconstruirlo y no hay deteccion automatica de obsolescencia.
- **Negativas:** una migracion mas y una tabla mas que mantener.

## Límites conocidos

- `internalWh` se calcula por ubicacion, mientras que la implementacion anterior promediaba POWER entre ubicaciones por timestamp. Es exacto solo mientras una unica ubicacion reporte POWER; `verify-rollup.ts` lo comprueba y falla de forma explicita si aparece una segunda.
- La implementacion con rollup no es identica byte a byte a la anterior. Difiere en **6 de 396 puntos de serie**, todos de HUMIDITY y todos empates de redondeo de punto flotante, con delta maximo de 0,1, y en consecuencia en `variables.HUMIDITY.avg24h`. La igualdad exacta entre motores de agregacion no es alcanzable porque el orden de suma en punto flotante cambia el desempate. El resto del payload es identico.
- Las mediciones son de un solo cliente, una sola maquina y PostgreSQL local en Docker, sin concurrencia.

## Criterio de éxito

`/api/summary` responde por debajo de 300 ms p95 con el volumen real del simulador y la ingesta no se degrada mas de un 20 % en p50.

## Disparador de revisión

Revisar esta decision si ocurre cualquiera de estas condiciones:

- La ingesta supera los 60 ms p50, o el mantenimiento del rollup pasa a dominar su costo.
- Aparece una segunda ubicacion que reporte POWER: rompe la exactitud de `internalWh` y exige incorporar el promedio entre ubicaciones por timestamp al rollup.
- Se necesita historico de mas de 7 dias, o granularidad menor a 15 minutos en el panel.
- El numero de clientes concurrentes crece lo suficiente como para que ahorrar con un cache supere el costo de operar Redis.
