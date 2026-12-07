# 06 · Plan de pruebas y resultados

## Estrategia

| Nivel       | Herramienta      | Alcance                                                   |
| ----------- | ---------------- | --------------------------------------------------------- |
| Unitario    | Vitest           | Reglas de umbral, horario, agregacion, energía, severidad |
| Integración | Smoke test Node  | Login, ingesta, alerta, ack, export, RBAC                 |
| Manual      | Navegador        | Dashboard, plano, histórico, admin, responsive            |
| Rendimiento | `autocannon`     | `/api/summary`, `/api/ingest`                             |
| Seguridad   | Revisión + smoke | 403, rate limit, sin secretos, backup/restore             |

## Pruebas automatizadas

```bash
pnpm test       # Vitest
pnpm smoke      # E2E con API y DB activas
```

Cobertura actual:

- `apps/api/tests/rules.test.ts`: umbral, severidad, recuperación, horario, estado agregado.
- `apps/api/tests/metrics.test.ts`: agregacion, sumas de ocupación, estadísticas, energía, tendencia.
- `apps/api/tests/occupancy.test.ts`: aforo a nivel de laboratorio y ventana de 3 muestras.
- `apps/api/tests/historical-alerts.test.ts`: aforo agregado, severidad y alerta activa única.
- `apps/api/tests/dataset.test.ts`: parsing y desplazamiento del dataset versionado.
- `apps/api/tests/live.test.ts`: 9 flujos esperados, frescura crudo vs rollup, series de ventana corta y feed.
- `apps/web/src/lib/api.test.ts`: cliente HTTP, errores y respuestas del API.
- `apps/web/src/lib/live.test.ts`: umbrales de frescura por flujo y estado global (en vivo / con retraso / sin datos / reconectando).
- `scripts/smoke.mjs`: flujo completo y RBAC.

> Las 30 pruebas del emisor/panel viven en el proyecto externo `../ciberlab-simulator` (`npm test` allí) y no forman parte del CI de este repo.

## Casos manuales

| ID    | Caso                       | Pasos                                                                         | Resultado esperado                                                       | Estado                       | Evidencia                            |
| ----- | -------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------- | ------------------------------------ |
| MT-01 | Login valido               | Ingresar como coordinador                                                     | Dashboard carga                                                          | OK                           | `01-login.png`; `02-overview.png`    |
| MT-02 | Login invalido             | Contraseña incorrecta                                                         | Mensaje de error                                                         | OK                           | `smoke-test.txt`                     |
| MT-03 | RBAC viewer                | Login viewer; intentar admin                                                  | Acceso restringido                                                       | OK                           | `smoke-test.txt`                     |
| MT-04 | Alerta temperatura         | Panel `http://localhost:4100` → Escenarios → Ola de calor; esperar 3 lecturas | `TEMP_OUT` con runbook                                                   | Parcial: evidencia histórica | `05-alertas.png`                     |
| MT-05 | Alerta consumo             | Panel → Escenarios → Pico de consumo                                          | `POWER_HIGH`                                                             | Parcial: evidencia histórica | `05-alertas.png`                     |
| MT-06 | Alerta humedad             | Panel → Escenarios → Pico de humedad                                          | `HUM_OUT`                                                                | Parcial: evidencia histórica | `05-alertas.png`                     |
| MT-07 | Ocupación fuera de horario | Ajustar horario o ejecutar fuera de horario + Panel → Fuera de horario        | `OCC_SCHEDULE`                                                           | Parcial: evidencia histórica | `05-alertas.png`                     |
| MT-08 | Ack con nota               | Reconocer alerta                                                              | Estado reconocida + auditoría                                            | OK                           | `smoke-test.txt`                     |
| MT-09 | Auto-resolución            | Dejar de enviar condición; 3 lecturas normales                                | Alerta resuelta                                                          | OK                           | `smoke-test.txt`                     |
| MT-10 | Histórico 7 días           | Abrir histórico, rango 7 días                                                 | Serie y estadísticas                                                     | Parcial: captura en 24 h     | `04-historico.png`                   |
| MT-11 | Export CSV                 | Exportar temperatura                                                          | Archivo con encabezado y filas                                           | OK                           | `smoke-test.txt`                     |
| MT-12 | Backup/restore             | `pnpm backup`, `pnpm restore`                                                 | Conteos coinciden                                                        | OK                           | `backup.txt`; `restore.txt`          |
| MT-13 | Responsive                 | Abrir en movil/tablet                                                         | Navegación usable                                                        | OK                           | `06-monitoreo-movil.png`             |
| MT-14 | Monitoreo en vivo          | Abrir `/monitoreo`; detener y reiniciar el emisor externo                     | 9 flujos frescos, feed y ventana cruda; al detenerlo pasan a "sin datos" | OK                           | `06-monitoreo.png`; `smoke-test.txt` |
| MT-15 | Distribución de llegadas   | Panel → Distribución de llegadas → Poisson ×0.85 / 90 min → Aplicar           | P01–P04 cambian; la suma es coherente y alimenta temperatura/consumo     | OK                           | Panel; pendiente captura             |

## Métricas a registrar

| Métrica                                   | Objetivo | Resultado real                                           | Fecha      |
| ----------------------------------------- | -------- | -------------------------------------------------------- | ---------- |
| Ingesta de lote de 9 lecturas (p95)       | < 500 ms | **23,7 ms** (60 lotes; avg 22,6 ms; baseline)            | 2026-11-30 |
| `/api/summary` (p95)                      | < 300 ms | **50,4 ms** (100 requests; baseline sobre seed de 5 min) | 2026-11-30 |
| `/api/summary` con volumen real (antes)   | < 300 ms | **3 125 ms** (p95; 159 192 filas a Node)                 | 2026-12-01 |
| `/api/summary` con volumen real (rollup)  | < 300 ms | **8,6 ms** (p95; 997 filas a Node)                       | 2026-12-01 |
| `/api/live` (ventana cruda de 5 min)      | < 100 ms | **23,1 ms** (p95; p50 15,2 ms; 40 kB)                    | 2026-12-06 |
| Ingesta con mantenimiento de rollup (p95) | < 500 ms | **43,1 ms** (60 lotes; p50 39,5 ms)                      | 2026-12-01 |
| Latencia de alerta                        | < 5 s    | < 1 s (evaluación síncrona; smoke test)                  | 2026-11-30 |
| Seed de 7 días                            | < 60 s   | **2,9 s** (20 736 lecturas)                              | 2026-12-06 |
| Arranque Docker en frío                   | < 10 min | ~2 min con build inicial; < 30 s con imágenes            | 2026-11-30 |
| Filas de lectura                          | > 18 000 | **20 736**                                               | 2026-12-06 |
| Alertas históricas                        | 5–16     | **16**                                                   | 2026-12-06 |
| Pruebas unitarias                         | 48       | **48/48** (39 API + 9 web)                               | 2026-12-06 |

## Resultados

- El smoke test completo (17 verificaciones) pasó: login, ingesta, idempotencia, alerta `OCC_CAPACITY`, acknowledge, auto-resolución, export CSV con encabezado y filas, bloqueo RBAC para viewer (umbrales y exportación) y snapshot de `/api/live` con 9 flujos.
- La corrida del 6 de diciembre, con el seed leyendo el dataset versionado, sembró **20 736 lecturas y 16 alertas** en 2,9 s; `pnpm -r test` pasó **48/48** (39 API + 9 web). Las **30 pruebas** del simulador/panel se ejecutan aparte en `../ciberlab-simulator` (`npm test`). Las capturas de UI quedan pendientes de regenerar.
- En la corrida del 30 de noviembre, backup y restore conservaron 7 ubicaciones, 20 190 lecturas y 8 alertas en `ciberlab_restore`.
- **Aclaración importante sobre el benchmark de `/api/summary`.** El valor de p95 50,4 ms registrado el 2026-11-30 se midió sobre la base sembrada cada 5 minutos, es decir ~2 600 filas dentro de la ventana de 24 h. El emisor externo en operación emite cada 5 segundos, o sea ~159 000 filas en la misma ventana, y en ese escenario el endpoint tardaba 3 125 ms p95. El número anterior era real pero medía el escenario equivocado. Ver [`10-rendimiento.md`](10-rendimiento.md) y [ADR-0005](adr/0005-agregacion-resumen.md).
- La corrida de 159 000 lecturas se consolidó en `docs/06-pruebas/evidencias/benchmark-rollup.txt`; la de escritura, en `ingest-rollup.txt`. Los archivos `benchmark.txt` e `ingest-benchmark.txt` quedan como baseline del seed de 5 min.
- **Monitoreo en vivo.** `/api/live` no usa el rollup: lee 5 minutos de `"Reading"` (~540 filas por snapshot) y el último `lastTs` por flujo. Con polling cada 2 s, el p95 medido fue **23,1 ms** y el payload ~40 kB. El rollup de 15 min sigue siendo la fuente de la analítica de 24 h; la vista en vivo es la excepción deliberada para detectar un flujo caído.
- La evaluación de alertas es síncrona: la alerta queda creada antes de responder la ingesta, por eso la latencia observada es menor a 1 s.

## Evidencias

Archivos en `docs/06-pruebas/evidencias/`:

- `01-login.png` — pantalla de acceso.
- `02-overview.png` — resumen operativo.
- `02b-overview-charts.png` — gráficas de las cuatro variables.
- `03-plano.png` — plano 2D y vista 3D isométrica.
- `04-historico.png` — histórico y estadísticas; selector de rango (la captura está en 24 h).
- `05-alertas.png` — centro de alertas y runbook.
- `06-monitoreo.png` — monitoreo en vivo: 9 flujos, feed y ventana cruda.
- `06-monitoreo-movil.png` — misma vista en viewport móvil.
- `06-admin.png` — administración y auditoría.
- `unit-tests.txt` — salida de Vitest (48 pruebas).
- `smoke-test.txt` — salida del flujo E2E (17 verificaciones).
- `benchmark.txt` — baseline de `/api/summary` sobre el seed de 5 min (p95 50,4 ms).
- `benchmark-rollup.txt` — `/api/summary` con rollup de 15 min (p95 8,6 ms; 997 filas).
- `ingest-benchmark.txt` — baseline de ingesta (p95 23,7 ms).
- `ingest-rollup.txt` — ingesta con mantenimiento de rollup (p95 43,1 ms; +18,0 %).
- `seed.txt` — seed y duración.
- `backup.txt` / `restore.txt` — respaldo y restauración.

> No sustituir el análisis por capturas: cada evidencia debe explicar qué requisito valida y qué resultado se obtuvo.

> **Pendiente de regenerar por el modelo de ocupación Poisson (2026-12-06).** Las capturas `02-overview.png`, `02b-overview-charts.png`, `03-plano.png`, `04-historico.png`, `05-alertas.png` y `06-monitoreo*.png` muestran valores del modelo anterior. El `01_Informe_Tecnico.docx/pdf` y el `04_Presentacion.pptx/pdf` deben actualizar la Tabla 2, la descripción del emisor externo y el conteo de pruebas. El dataset `data/sample/history-7d.csv`, la línea base de `docs/01-problema.md` y el seed ya están regenerados. Reejecutar `pnpm db:reset && pnpm smoke` y volver a capturar la evidencia antes de la entrega.
