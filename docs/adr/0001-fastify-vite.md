# ADR-0001 · Fastify + Vite/React en lugar de Next.js

- **Estado:** aceptado
- **Fecha:** 2026-11-30
- **Contexto:** entrega de una semana, equipo de 3 personas con experiencia en TypeScript.

## Decisión

Construir un monorepo con:

- API Fastify independiente en `apps/api`.
- SPA React + Vite en `apps/web`.
- Contratos Zod compartidos en `packages/contracts`.

## Alternativas

1. **Next.js full-stack:** menos piezas, pero mezcla UI y API en un solo despliegue y concentra la configuración.
2. **NestJS + React:** arquitectura mas pesada de lo necesario.
3. **Django/Flask + React:** introduce Python y duplica lenguaje.

## Consecuencias

- Positivas: separacion clara, despliegues independientes, API testeable con `fetch`, frontend rápido con Vite.
- Negativas: CORS y dos procesos en desarrollo; se mitiga con proxy de Vite y Docker Compose.
- La autenticación por cookie funciona a traves del proxy `/api`.

## Criterio de éxito

`pnpm dev` levanta API y web; el smoke test pasa; el equipo puede trabajar en paralelo sin bloquearse.
