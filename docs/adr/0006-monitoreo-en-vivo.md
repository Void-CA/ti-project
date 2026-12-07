# ADR-0006 · Monitoreo en vivo con polling corto y ventana cruda

- **Estado:** aceptado
- **Fecha:** 2026-12-06
- **Contexto:** el Resumen consulta `/api/summary` cada 5 s, pero su serie usa buckets de 15 minutos y no expone la frescura de cada flujo.
- **Nota (2026-12-06):** el emisor de referencia vive ahora en `../ciberlab-simulator`; el repo principal no incluye simulador. Ver [ADR-0008](0008-desacoplar-emisor.md).

## Problema

El dashboard actual no distingue un valor estable de un sensor que dejó de reportar:

- `/api/summary` agrega 24 h en buckets de 15 min; el gráfico solo puede cambiar cuando se recalcula el último bucket.
- `locations[].values` devuelve el valor actual, pero no el timestamp de cada flujo.
- `/api/readings?bucket=raw` agrega por variable y no entrega el último por ubicación ni un feed de llegada.
- La cabecera muestra `Actualizado: HH:mm` sin segundos ni antigüedad.

En la práctica, una ocupación en cero o un consumo sin línea pueden ser un dato real o un simulador detenido, y la UI no permite saberlo.

## Decisión

Agregar una vista operativa dedicada, **`/monitoreo` ("En vivo")**, y un endpoint `GET /api/live` que devuelve un snapshot barato:

- **9 flujos esperados** (ubicación × variable permitida), incluso si uno nunca reportó (`value: null`).
- **Última lectura por flujo** desde `ReadingRollup` (`last`/`lastTs`), que la ingesta recalcula de forma síncrona. Si la ventana cruda tiene una lectura más nueva, se usa esa; así un recompute fallido no deja la vista congelada.
- **Ventana cruda de 5 min** de `"Reading"`, agregada con la misma semántica que el Resumen (temperatura/humedad promedio entre zonas, ocupación suma de puestos, consumo promedio del laboratorio).
- **Feed de las últimas 20 lecturas**. El endpoint también devuelve la tasa por minuto, que la vista usa solo para avisar cuando la ingesta se detuvo.
- **Polling cada 2 s** desde React Query; en segundo plano no se refresca.
- Umbrales de frescura de **15 s** (en vivo) y **60 s** (sin datos), pensados para la cadencia de 5 s del simulador.
- Un único indicador de frescura, concentrado en esta vista.

La vista **no toca `/api/summary` ni el rollup**. No hay migración: la consulta de la ventana corta usa el índice existente `@@index([ts])`.

## Alternativas descartadas

1. **SSE o WebSocket.** Daría latencia inmediata, pero el simulador emite cada 5 s: con polling de 2 s la diferencia perceptible es mínima. SSE suma registro de conexiones, reconexión, `proxy_buffering off` en nginx y pruebas; WebSocket es bidireccional y no hace falta para un panel de solo lectura. Se documenta como mejora futura, no como requisito del MVP.
2. **Bajar el polling de `/api/summary` a 2 s.** No resuelve la granularidad de 15 min ni la frescura por flujo, y multiplica las consultas del endpoint más pesado.
3. **Vista materializada u otra tabla.** Para 5 min de lecturas crudas (~540 filas) con índice por `ts` no se justifica otra estructura derivada.
4. **Agregar timestamps por flujo a `/api/summary`.** Acopla la analítica de 24 h al liveness y sigue sin ofrecer feed ni ventana cruda.

## Consecuencias

- +0,5 req/s por pestaña visible. Medido: p50 **15,2 ms**, p95 **23,1 ms** y ~40 kB por snapshot.
- El rollup sigue siendo la fuente de la analítica de 24 h; la lectura cruda es una excepción deliberada y acotada a 5 min.
- Si el simulador se detiene, los flujos permanecen visibles y envejecen hasta "sin datos"; no desaparecen ni se muestran como cero.
- El gráfico de la ventana corta no anima para evitar parpadeos cada 2 s.
- La documentación de arquitectura, requisitos, pruebas y guion de demo se actualiza con la vista.

## Evidencia

- `apps/api/tests/live.test.ts`: 7 pruebas de flujos esperados, frescura crudo vs rollup, series y feed.
- `apps/web/src/lib/live.test.ts`: 6 pruebas de umbrales de frescura y estados de la vista.
- `scripts/smoke.mjs`: valida 9 flujos, feed y agregados en cada corrida.
- Medición de 100 peticiones autenticadas a `/api/live` (2026-12-06): p50 15,2 ms, p95 23,1 ms.
- Captura `docs/06-pruebas/evidencias/06-monitoreo.png`.
