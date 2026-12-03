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
- `scripts/smoke.mjs`: flujo completo y RBAC.

## Casos manuales

| ID    | Caso                       | Pasos                                                                | Resultado esperado             | Estado    | Evidencia |
| ----- | -------------------------- | -------------------------------------------------------------------- | ------------------------------ | --------- | --------- |
| MT-01 | Login valido               | Ingresar como coordinador                                            | Dashboard carga                | Pendiente |           |
| MT-02 | Login invalido             | Contraseña incorrecta                                                | Mensaje de error               | Pendiente |           |
| MT-03 | RBAC viewer                | Login viewer; intentar admin                                         | Acceso restringido             | Pendiente |           |
| MT-04 | Alerta temperatura         | `pnpm sim:heatwave`, esperar 3 lecturas                              | `TEMP_OUT` con runbook         | Pendiente |           |
| MT-05 | Alerta consumo             | `pnpm sim:power`                                                     | `POWER_HIGH`                   | Pendiente |           |
| MT-06 | Alerta humedad             | `pnpm sim:humidity`                                                  | `HUM_OUT`                      | Pendiente |           |
| MT-07 | Ocupación fuera de horario | Ajustar horario o ejecutar fuera de horario + `pnpm sim:after-hours` | `OCC_SCHEDULE`                 | Pendiente |           |
| MT-08 | Ack con nota               | Reconocer alerta                                                     | Estado reconocida + auditoría  | Pendiente |           |
| MT-09 | Auto-resolución            | Dejar de enviar condición; 3 lecturas normales                       | Alerta resuelta                | Pendiente |           |
| MT-10 | Histórico 7 días           | Abrir histórico, rango 7 días                                        | Serie y estadísticas           | Pendiente |           |
| MT-11 | Export CSV                 | Exportar temperatura                                                 | Archivo con encabezado y filas | Pendiente |           |
| MT-12 | Backup/restore             | `pnpm backup`, `pnpm restore`                                        | Conteos coinciden              | Pendiente |           |
| MT-13 | Responsive                 | Abrir en movil/tablet                                                | Navegación usable              | Pendiente |           |

## Métricas a registrar

| Métrica                             | Objetivo | Resultado real                                | Fecha      |
| ----------------------------------- | -------- | --------------------------------------------- | ---------- |
| Ingesta de lote de 9 lecturas (p95) | < 500 ms | **23.7 ms** (60 lotes; avg 22.6 ms)           | 2026-11-30 |
| `/api/summary` (p95)                | < 300 ms | **50.4 ms** (100 requests; avg 45.5 ms)       | 2026-11-30 |
| `/api/summary` con volumen real (antes)  | < 300 ms | **3.125 ms** (p95; 159.192 filas a Node)  | 2026-12-01 |
| `/api/summary` con volumen real (rollup) | < 300 ms | **8.6 ms** (p95; 997 filas a Node)         | 2026-12-01 |
| Ingesta con mantenimiento de rollup (p95) | < 500 ms | **43.1 ms** (60 lotes; p50 39.5 ms)       | 2026-12-01 |
| Latencia de alerta                  | < 5 s    | < 1 s (evaluación síncrona; smoke test)       | 2026-11-30 |
| Seed de 7 días                      | < 60 s   | **2.8 s** (20,187 lecturas)                   | 2026-11-30 |
| Arranque Docker en frío             | < 10 min | ~2 min con build inicial; < 30 s con imágenes | 2026-11-30 |
| Filas de lectura                    | > 18,000 | **20,187**                                    | 2026-11-30 |
| Alertas históricas                  | 5–16     | **8**                                         | 2026-11-30 |
| Pruebas unitarias                   | 18       | **18/18** (14 API + 4 simulación)             | 2026-11-30 |

## Resultados

- El smoke test completo pasó: login, ingesta, idempotencia, alerta `OCC_CAPACITY`, acknowledge, auto-resolución, export CSV y bloqueo RBAC para viewer.
- Backup y restore: 7 ubicaciones, 20,190 lecturas y 8 alertas restauradas en `ciberlab_restore`.
- **Aclaracion importante sobre el benchmark de `/api/summary`.** El valor de p95 50.4 ms registrado el 2026-11-30 se midio sobre la base sembrada cada 5 minutos, es decir ~2.600 filas dentro de la ventana de 24 h. El simulador en operacion emite cada 5 segundos, o sea ~159.000 filas en la misma ventana, y en ese escenario el endpoint tardaba 3.125 ms p95. El numero anterior era real pero medía el escenario equivocado. Ver [`10-rendimiento.md`](10-rendimiento.md) y [ADR-0005](adr/0005-agregacion-resumen.md).
- El benchmark se ejecutó contra PostgreSQL en Docker con ~20 mil filas.
- La evaluación de alertas es síncrona: la alerta queda creada antes de responder la ingesta, por eso la latencia observada es menor a 1 s.

## Evidencias

Archivos en `docs/06-pruebas/evidencias/`:

- `01-login.png` — pantalla de acceso.
- `02-overview.png` — resumen operativo.
- `02b-overview-charts.png` — gráficas de las cuatro variables.
- `03-plano.png` — plano vivo.
- `04-historico.png` — histórico y estadísticas.
- `05-alertas.png` — centro de alertas y runbook.
- `06-admin.png` — administración y auditoría.
- `unit-tests.txt` — salida de Vitest.
- `smoke-test.txt` — salida del flujo E2E.
- `benchmark.txt` — benchmark de `/api/summary`.
- `ingest-benchmark.txt` — benchmark de ingesta.
- `seed.txt` — seed y duración.
- `backup.txt` / `restore.txt` — respaldo y restauración.

> No sustituir el análisis por capturas: cada evidencia debe explicar qué requisito valida y qué resultado se obtuvo.
