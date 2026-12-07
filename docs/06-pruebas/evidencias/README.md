# Evidencias de prueba

Capturas y salidas generadas durante la validación del prototipo.

| Archivo                   | Qué demuestra                                                                                      |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| `01-login.png`            | Autenticación y cuentas de demostración                                                            |
| `02-overview.png`         | Dashboard con las cuatro variables y alertas                                                       |
| `02b-overview-charts.png` | Gráficas de las cuatro variables                                                                   |
| `03-plano.png`            | Plano 2D y vista 3D isométrica con estado por ubicación                                            |
| `04-historico.png`        | Serie histórica, estadísticas y exportación                                                        |
| `05-alertas.png`          | Ciclo de vida, runbook y RBAC                                                                      |
| `06-admin.png`            | Umbrales, horarios, usuarios y auditoría                                                           |
| `06-monitoreo.png`        | Monitoreo en vivo: 9 flujos, feed y ventana cruda                                                  |
| `06-monitoreo-movil.png`  | Monitoreo en vivo en viewport móvil                                                                |
| `unit-tests.txt`          | 48 pruebas unitarias: reglas, métricas, ocupación, alertas históricas, dataset, cliente API y live |
| `smoke-test.txt`          | Flujo E2E (17 verificaciones): login, ingesta, live, alerta, ack, export y RBAC                    |
| `benchmark.txt`           | Baseline de `/api/summary` sobre el seed de 5 min (p95 50,4 ms)                                    |
| `benchmark-rollup.txt`    | `/api/summary` con rollup de 15 min sobre ~159 000 lecturas (p95 8,6 ms)                           |
| `ingest-benchmark.txt`    | Baseline de ingesta sin mantenimiento de rollup (p95 23,7 ms)                                      |
| `ingest-rollup.txt`       | Ingesta con mantenimiento de rollup (p95 43,1 ms; +18,0 %)                                         |
| `seed.txt`                | Seed de 7 días y duración                                                                          |
| `backup.txt`              | Backup con checksum                                                                                |
| `restore.txt`             | Restauración y conteos de verificación                                                             |

Fecha de captura: 2 de diciembre de 2026 (UI); salidas automáticas: 30 de noviembre a 6 de diciembre de 2026. Entorno: Docker Compose, PostgreSQL 16, datos simulados.

## Notas de lectura

- `04-historico.png` muestra el selector de rango en **24 h**; la interfaz permite cambiar a **7 días** y **30 días**. El informe describe el selector, no afirma que la captura sea de siete días.
- `benchmark.txt` y `ingest-benchmark.txt` corresponden al baseline sobre el seed de 5 minutos. No deben citarse como evidencia de la corrida de 159 000 lecturas.
- `benchmark-rollup.txt` e `ingest-rollup.txt` consolidan los percentiles de la corrida documentada en `docs/10-rendimiento.md`; la metodología y los comandos están ahí.
- La revisión manual de las vistas principales está registrada en `docs/06-pruebas.md`; las pruebas dinámicas de escenarios siguen marcadas como parciales cuando no hay captura específica.
- **Pendiente (modelo Poisson, 2026-12-06):** las capturas `02-overview.png`, `02b-overview-charts.png`, `03-plano.png`, `04-historico.png`, `05-alertas.png` y `06-monitoreo*.png` corresponden al modelo de ocupación anterior. Regenerarlas junto con el informe y la presentación; `unit-tests.txt`, `smoke-test.txt` y `seed.txt` ya reflejan la corrida nueva.
