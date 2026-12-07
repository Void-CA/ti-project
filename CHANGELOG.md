# Changelog

Todos los cambios relevantes se documentan aqui. Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Unreleased]

### Agregado

- Vista **Monitoreo en vivo** (`/monitoreo`) con latido de los 9 flujos, feed de las últimas 20 lecturas y ventana cruda de 5 minutos.
- Endpoint `GET /api/live` con frescura por flujo (crudo vs rollup), series agregadas de ventana corta y polling de 2 s.
- Pruebas unitarias de construcción de flujos, feed y series en vivo.
- ADR-0006 y actualización de arquitectura, requisitos, pruebas, README y guion de demo.
- Modelo de ocupación por **llegadas Poisson no homogéneas** con permanencia lognormal, asignación coherente a P01–P04 y PRNG determinista por día (proyecto externo `../ciberlab-simulator`).
- Escenario `overcrowd` como preset del panel del emisor externo (`../ciberlab-simulator`) para demostrar `OCC_CAPACITY` en vivo.
- Pruebas de PRNG, muestra Poisson, suma de puestos, horario y escenarios de ocupación.
- ADR-0007, dataset de 7 días regenerado y línea base actualizada.

### Cambiado

- La ocupación se deriva de llegadas y permanencias, no de un perfil con ruido independiente por puesto; el dataset y la línea base se regeneraron.
- El escenario `overcrowd` fuerza un total de 23 personas para demostrar el aforo; `after-hours` conserva su override determinista.
- **Desacoplado el emisor:** `packages/simulation` y `simulator/` salieron del repo. El seed carga `data/sample/history-7d.csv` y lo desplaza a la ventana actual; el simulador MQTT, el panel, el bridge y el generador viven en `../ciberlab-simulator`. El panel permite aplicar distribuciones de llegada (Poisson) a la ocupación.
- Docker y CI ya no construyen ni prueban el simulador; el repo queda autocontenido.

### Eliminado

- `packages/simulation/`, `simulator/` y el script `pnpm dataset:7d` del repo principal.

### Corregido

- Cierre de sesión: `apiFetch` ya no anuncia `Content-Type: application/json` en peticiones sin cuerpo, lo que provocaba un `400 FST_ERR_CTP_EMPTY_JSON_BODY` en `POST /api/auth/logout`.

## [0.1.0] - 2026-11-30

### Agregado

- Monorepo pnpm con API Fastify, dashboard React y paquetes compartidos.
- Esquema Prisma/PostgreSQL para ubicaciones, lecturas, umbrales, horarios, alertas, usuarios y auditoría.
- Simulador TypeScript con perfiles diarios y escenarios de demo.
- Seed de 7 días a intervalos de 5 minutos y alertas historicas reconstruidas.
- Motor de alertas de 3 lecturas consecutivas con auto-resolución.
- Dashboard con resumen, plano vivo, histórico, centro de alertas y administración.
- Login con cookie HttpOnly, Argon2id y RBAC de 3 roles.
- Exportacion CSV, backup/restore y smoke test E2E.
- Docker Compose, Dockerfiles y CI de GitHub Actions.
- Documentación inicial: problema, requisitos, arquitectura, datos, seguridad, pruebas, impacto, defensa y ADRs.
