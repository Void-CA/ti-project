# Evidencias de prueba

Capturas y salidas generadas durante la validación del prototipo.

| Archivo                   | Qué demuestra                                         |
| ------------------------- | ----------------------------------------------------- |
| `01-login.png`            | Autenticación y cuentas de demostración               |
| `02-overview.png`         | Dashboard con las cuatro variables y alertas          |
| `02b-overview-charts.png` | Gráficas de las cuatro variables                      |
| `03-plano.png`            | Plano vivo y estado por ubicación                     |
| `04-historico.png`        | Serie histórica, estadísticas y exportación           |
| `05-alertas.png`          | Ciclo de vida, runbook y RBAC                         |
| `06-admin.png`            | Umbrales, horarios, usuarios y auditoría              |
| `unit-tests.txt`          | Pruebas unitarias de reglas y métricas                |
| `smoke-test.txt`          | Flujo E2E: login, ingesta, alerta, ack, export y RBAC |
| `benchmark.txt`           | p95 de `/api/summary`                                 |
| `ingest-benchmark.txt`    | p95 de `POST /api/ingest`                             |
| `seed.txt`                | Seed de 7 días y duración                             |
| `backup.txt`              | Backup con checksum                                   |
| `restore.txt`             | Restauración y conteos de verificación                |

Fecha de captura: 30 de noviembre de 2026. Entorno: Docker Compose, PostgreSQL 16, datos simulados.
