# ADR-0002 · PostgreSQL + Prisma

- **Estado:** aceptado
- **Fecha:** 2026-11-30
- **Contexto:** datos de series temporales, usuarios, alertas y auditoría; necesidad de reproducibilidad y respaldo.

## Decisión

PostgreSQL 16 como fuente de verdad y Prisma como ORM/migraciones.

## Alternativas

1. **SQLite:** cero infraestructura, pero sin roles reales, concurrencia limitada y backup menos defendible.
2. **MongoDB:** esquema flexible, pero la rubrica evalua integridad y consultas; el dominio es relacional.
3. **TimescaleDB:** optimo para series, pero sobredimensionado para ~20 mil filas y agrega una extensión.

## Consecuencias

- Positivas: integridad referencial, índices, migraciones versionadas, backup `pg_dump`, roles.
- Negativas: requiere Docker/PostgreSQL en desarrollo; se resuelve con `docker compose up -d db`.
- La tabla `Reading` usa un esquema largo (`location, variable, value, ts`), flexible para nuevas variables.

## Criterio de éxito

`prisma migrate deploy` + seed reproducen la base; backup/restore conserva conteos.
