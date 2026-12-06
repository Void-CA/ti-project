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
- `packages/simulation/src/simulation.test.ts`: perfiles, escenarios y determinismo.
- `scripts/smoke.mjs`: flujo completo y RBAC.

## Casos manuales

| ID    | Caso                       | Pasos                                                                | Resultado esperado             | Estado                          | Evidencia |
| ----- | -------------------------- | -------------------------------------------------------------------- | ------------------------------ | ------------------------------- | --------- |
| MT-01 | Login valido               | Ingresar como coordinador                                            | Dashboard carga                | OK                              | `01-login.png`; `02-overview.png` |
| MT-02 | Login invalido             | Contraseña incorrecta                                                | Mensaje de error               | OK                              | `smoke-test.txt` |
| MT-03 | RBAC viewer                | Login viewer; intentar admin                                         | Acceso restringido             | OK                              | `smoke-test.txt` |
| MT-04 | Alerta temperatura         | `pnpm sim:heatwave`, esperar 3 lecturas                              | `TEMP_OUT` con runbook         | Parcial: evidencia histórica    | `05-alertas.png` |
| MT-05 | Alerta consumo             | `pnpm sim:power`                                                     | `POWER_HIGH`                   | Parcial: evidencia histórica    | `05-alertas.png` |
| MT-06 | Alerta humedad             | `pnpm sim:humidity`                                                  | `HUM_OUT`                      | Parcial: evidencia histórica    | `05-alertas.png` |
| MT-07 | Ocupación fuera de horario | Ajustar horario o ejecutar fuera de horario + `pnpm sim:after-hours` | `OCC_SCHEDULE`                 | Parcial: evidencia histórica    | `05-alertas.png` |
| MT-08 | Ack con nota               | Reconocer alerta                                                     | Estado reconocida + auditoría  | OK                              | `smoke-test.txt` |
| MT-09 | Auto-resolución            | Dejar de enviar condición; 3 lecturas normales                       | Alerta resuelta                | OK                              | `smoke-test.txt` |
| MT-10 | Histórico 7 días           | Abrir histórico, rango 7 días                                        | Serie y estadísticas           | Parcial: captura en 24 h        | `04-historico.png` |
| MT-11 | Export CSV                 | Exportar temperatura                                                 | Archivo con encabezado y filas | OK                              | `smoke-test.txt` |
| MT-12 | Backup/restore             | `pnpm backup`, `pnpm restore`                                        | Conteos coinciden              | OK                              | `backup.txt`; `restore.txt` |
| MT-13 | Responsive                 | Abrir en movil/tablet                                                | Navegación usable              | Parcial: revisión CSS sin captura móvil | — |

## Métricas a registrar

| Métrica                             | Objetivo | Resultado real                                | Fecha      |
| ----------------------------------- | -------- | --------------------------------------------- | ---------- |
| Ingesta de lote de 9 lecturas (p95) | < 500 ms | **23,7 ms** (60 lotes; avg 22,6 ms; baseline) | 2026-11-30 |
| `/api/summary` (p95)                | < 300 ms | **50,4 ms** (100 requests; baseline sobre seed de 5 min) | 2026-11-30 |
| `/api/summary` con volumen real (antes)  | < 300 ms | **3 125 ms** (p95; 159 192 filas a Node)  | 2026-12-01 |
| `/api/summary` con volumen real (rollup) | < 300 ms | **8,6 ms** (p95; 997 filas a Node)         | 2026-12-01 |
| Ingesta con mantenimiento de rollup (p95) | < 500 ms | **43,1 ms** (60 lotes; p50 39,5 ms)       | 2026-12-01 |
| Latencia de alerta                  | < 5 s    | < 1 s (evaluación síncrona; smoke test)       | 2026-11-30 |
| Seed de 7 días                      | < 60 s   | **2,8 s** (20 187 lecturas)                   | 2026-11-30 |
| Arranque Docker en frío             | < 10 min | ~2 min con build inicial; < 30 s con imágenes | 2026-11-30 |
| Filas de lectura                    | > 18 000 | **20 187**                                    | 2026-11-30 |
| Alertas históricas                  | 5–16     | **8**                                         | 2026-11-30 |
| Pruebas unitarias                   | 34       | **34/34** (30 API + 4 simulación)             | 2026-12-05 |

## Resultados

- El smoke test completo (13 verificaciones) pasó: login, ingesta, idempotencia, alerta `OCC_CAPACITY`, acknowledge, auto-resolución, export CSV de 4 653 filas y bloqueo RBAC para viewer (umbrales y exportación).
- En la corrida del 30 de noviembre, backup y restore conservaron 7 ubicaciones, 20 190 lecturas y 8 alertas en `ciberlab_restore`.
- **Aclaración importante sobre el benchmark de `/api/summary`.** El valor de p95 50,4 ms registrado el 2026-11-30 se midió sobre la base sembrada cada 5 minutos, es decir ~2 600 filas dentro de la ventana de 24 h. El simulador en operación emite cada 5 segundos, o sea ~159 000 filas en la misma ventana, y en ese escenario el endpoint tardaba 3 125 ms p95. El número anterior era real pero medía el escenario equivocado. Ver [`10-rendimiento.md`](10-rendimiento.md) y [ADR-0005](adr/0005-agregacion-resumen.md).
- La corrida de 159 000 lecturas se consolidó en `docs/06-pruebas/evidencias/benchmark-rollup.txt`; la de escritura, en `ingest-rollup.txt`. Los archivos `benchmark.txt` e `ingest-benchmark.txt` quedan como baseline del seed de 5 min.
- La evaluación de alertas es síncrona: la alerta queda creada antes de responder la ingesta, por eso la latencia observada es menor a 1 s.

## Evidencias

Archivos en `docs/06-pruebas/evidencias/`:

- `01-login.png` — pantalla de acceso.
- `02-overview.png` — resumen operativo.
- `02b-overview-charts.png` — gráficas de las cuatro variables.
- `03-plano.png` — plano 2D y vista 3D isométrica.
- `04-historico.png` — histórico y estadísticas; selector de rango (la captura está en 24 h).
- `05-alertas.png` — centro de alertas y runbook.
- `06-admin.png` — administración y auditoría.
- `unit-tests.txt` — salida de Vitest (34 pruebas).
- `smoke-test.txt` — salida del flujo E2E (13 verificaciones).
- `benchmark.txt` — baseline de `/api/summary` sobre el seed de 5 min (p95 50,4 ms).
- `benchmark-rollup.txt` — `/api/summary` con rollup de 15 min (p95 8,6 ms; 997 filas).
- `ingest-benchmark.txt` — baseline de ingesta (p95 23,7 ms).
- `ingest-rollup.txt` — ingesta con mantenimiento de rollup (p95 43,1 ms; +18,0 %).
- `seed.txt` — seed y duración.
- `backup.txt` / `restore.txt` — respaldo y restauración.

> No sustituir el análisis por capturas: cada evidencia debe explicar qué requisito valida y qué resultado se obtuvo.
