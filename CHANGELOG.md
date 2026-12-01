# Changelog

Todos los cambios relevantes se documentan aqui. Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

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
