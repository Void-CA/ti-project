# CiberLab Vital

**Sistema inteligente de monitoreo del Laboratorio de Cibernética Electrónica (ULSA) — simulación documentada.**

Dashboard operativo de temperatura, humedad, ocupación y consumo eléctrico, con historial de 7 días, alertas por umbral, ciclo de vida de alertas, roles y auditoría.

[![CI](https://github.com/OWNER/ciberlab-vital/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/ciberlab-vital/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6)
![Fastify](https://img.shields.io/badge/Fastify-5.x-000000)
![React](https://img.shields.io/badge/React-19-61dafb)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791)
![License](https://img.shields.io/badge/license-MIT-green)

## Vista previa

| Resumen operativo                                      | Plano del laboratorio                             |
| ------------------------------------------------------ | ------------------------------------------------- |
| ![Resumen](docs/06-pruebas/evidencias/02-overview.png) | ![Plano](docs/06-pruebas/evidencias/03-plano.png) |

| Histórico                                                 | Alertas                                               |
| --------------------------------------------------------- | ----------------------------------------------------- |
| ![Histórico](docs/06-pruebas/evidencias/04-historico.png) | ![Alertas](docs/06-pruebas/evidencias/05-alertas.png) |

| Monitoreo en vivo                                         |
| --------------------------------------------------------- |
| ![Monitoreo](docs/06-pruebas/evidencias/06-monitoreo.png) |

> Las capturas con ocupación son del modelo anterior; la nota de regeneración está en [`docs/06-pruebas.md`](docs/06-pruebas.md).

---

## Que resuelve

El laboratorio no cuenta con un registro histórico de sus condiciones ambientales y su consumo eléctrico. **CiberLab Vital** convierte esa necesidad en un flujo completo:

```text
Dataset 7 días  ->  API Fastify  ->  PostgreSQL  ->  Dashboard React
Emisor externo  ->       |                              |
                         +--> motor de alertas ---------+
```

- **Captura:** dataset versionado de 7 días (`data/sample/history-7d.csv`) y emisor externo `../ciberlab-simulator` para la demo en vivo. El repo principal no incluye simulador.
- **Validación:** Zod, unidades, rangos fisicos, timestamps y clave de dispositivo.
- **Datos:** PostgreSQL + Prisma, 7+ días de histórico a intervalos de 5 minutos.
- **Alertas:** temperatura, humedad, ocupación fuera de horario, aforo y consumo; con debounce de 3 lecturas y auto-resolución.
- **Operación:** acknowledge, resolve, notas, runbook por regla y auditoría.
- **Monitoreo continuo:** vista `/monitoreo` con latido de los 9 flujos, ventana cruda de 5 min y feed de llegada, actualizada cada 2 s.
- **Seguridad:** sesión HttpOnly, Argon2id, RBAC de 3 roles, rate limit y backups.
- **Reproducibilidad:** Docker Compose, seed desde el dataset versionado, smoke test y CI.

> Todos los datos son sinteticos. No se usan camaras, nombres de estudiantes ni datos personales.

---

## Stack

| Capa          | Tecnología                                             |
| ------------- | ------------------------------------------------------ |
| Frontend      | React 19 + TypeScript + Vite + Tailwind CSS + Recharts |
| Backend       | Fastify 5 + TypeScript + Zod                           |
| Base de datos | PostgreSQL 16 + Prisma ORM                             |
| Autenticación | JWT en cookie HttpOnly + Argon2id + RBAC               |
| Simulación    | Dataset versionado + emisor externo TypeScript         |
| Infra         | Docker Compose + pnpm workspaces + GitHub Actions      |
| Pruebas       | Vitest + smoke test E2E con Node `fetch`               |

**Decisión de alcance:** el MVP usa HTTP/REST para la ingesta porque el documento permite explicitamente esa alternativa y reduce piezas moviles en una entrega de una semana. El core no depende de un broker ni de un simulador: el seed carga el dataset versionado. Para la demo en vivo, el emisor es el proyecto externo `../ciberlab-simulator` (simulador MQTT + panel + bridge HTTP), que usa el mismo contrato y la misma clave de ingesta. Ver `docs/adr/0003-http-vs-mqtt.md` y `docs/adr/0008-desacoplar-emisor.md`.

---

## Inicio rapido (local)

### Requisitos

- Node.js 22+
- pnpm 10+
- Docker + Docker Compose

### 1. Configurar entorno

```bash
cp .env.example .env
```

### 2. Instalar, levantar PostgreSQL, migrar y sembrar

```bash
pnpm install
make setup
```

`make setup` ejecuta:

1. `pnpm install`
2. build de los paquetes compartidos
3. `docker compose up -d db`
4. migraciones de Prisma
5. seed de 7 días + alertas historicas

### 3. Levantar API y dashboard

```bash
make dev
```

- Dashboard: <http://localhost:5173>
- API: <http://localhost:3001>
- Health: <http://localhost:3001/api/health>

### 4. Datos en vivo y panel (opcional)

El repo principal funciona solo con el dataset versionado. Para la demo en vivo
usa el proyecto externo `../ciberlab-simulator`, que incluye el simulador MQTT,
el bridge HTTP y el panel de control:

```bash
cd ../ciberlab-simulator
docker compose up -d mosquitto
cp .env.example .env
cp .env.bridge.example .env.bridge
npm ci
npm run build

# Terminal A: simulador MQTT
node dist/simulator.js

# Terminal B: bridge MQTT -> API
node dist/bridge.js

# Terminal C: panel de control
node dist/panel/server.js
```

- Panel: <http://localhost:4100>
- El bridge apunta a `http://localhost:3001` por defecto; la API debe estar arriba.

En el panel puedes aplicar los presets (`heatwave`, `humidity`, `power-spike`,
`after-hours`, `overcrowd`) y, en **Distribución de llegadas**, activar el
modelo Poisson con intensidad y permanencia mediana. El panel publica la
configuración por MQTT y el simulador la aplica en caliente.

### 5. Smoke test E2E

```bash
pnpm smoke
```

---

## Docker: dashboard con un comando

```bash
docker compose up --build
```

Abre <http://localhost:8080>. La API corre migraciones y, si la base esta vacia, carga el dataset historico versionado.

El dashboard funciona sin simulador. Para la demo en vivo, el stack externo `../ciberlab-simulator` incluye el simulador MQTT, el bridge y el panel; levántalo con su compose combinado:

```bash
cd ../ciberlab-simulator
cp .env.example .env
cp .env.bridge.example .env.bridge
docker compose up --build -d
```

Panel: <http://localhost:4100>. La distribución de llegadas se aplica desde el panel.

> En local se usa HTTP y `COOKIE_SECURE=false`. En un despliegue con HTTPS, cambia `COOKIE_SECURE=true`.

---

## Credenciales de demostración

| Rol           | Correo                       | Contraseña   | Puede                                                        |
| ------------- | ---------------------------- | ------------ | ------------------------------------------------------------ |
| Administrador | `admin@ciberlab.local`       | `Admin123!`  | Umbrales, consulta de usuarios/horarios, auditoría y alertas |
| Coordinador   | `coordinador@ciberlab.local` | `Coord123!`  | Dashboard, acknowledge/resolve, exportar                     |
| Consulta      | `viewer@ciberlab.local`      | `Viewer123!` | Solo lectura                                                 |

Las contrasenas se almacenan con Argon2id. Estas cuentas son **solo para la demo academica**; no deben reutilizarse en produccion.

---

## Guion de demo (5 minutos)

| Tiempo | Acción                                                                                          |
| ------ | ----------------------------------------------------------------------------------------------- |
| 0:00   | Login como coordinador y recorrido del resumen                                                  |
| 0:45   | Abrir `Plano vivo`, seleccionar Z01 y explicar el contrato de datos                             |
| 1:15   | Panel (`http://localhost:4100`) → **Distribución de llegadas** → Poisson ×0.85, 90 min; aplicar |
| 1:30   | Panel → Escenarios → **Ola de calor**; esperar 3 lecturas; mostrar TEMP_OUT                     |
| 2:30   | Reconocer la alerta con una nota; mostrar la auditoría                                          |
| 3:00   | Panel → Escenarios → **Pico de consumo**; mostrar POWER_HIGH y runbook                          |
| 3:45   | Histórico de 7 días, mínimos/máximos, exportacion CSV                                           |
| 4:30   | Cambiar a viewer: no puede editar umbrales; evidencia RBAC                                      |
| 5:00   | Cierre: métricas, limitaciones y trabajo futuro                                                 |

Guion ampliado en [`docs/09-defensa/guion-demo.md`](docs/09-defensa/guion-demo.md).

> La alerta `OCC_SCHEDULE` se demuestra con la alerta histórica ya sembrada en el centro de alertas, o ejecutando la demo fuera del horario autorizado. El horario es de solo lectura en esta versión.

---

## Estructura del repositorio

```text
.
├── apps/
│   ├── api/                 # Fastify + Prisma + motor de reglas + seed desde CSV
│   └── web/                 # React + Vite + dashboard
├── packages/
│   └── contracts/           # Zod schemas, tipos y reglas de dominio compartidas
├── scripts/                 # smoke test, backup y restore
├── data/                    # dataset versionado de 7 días, muestra y etiquetas
├── docs/                    # problema, requisitos, arquitectura, pruebas, defensa
├── docker-compose.yml
├── Makefile
└── .github/workflows/ci.yml

../ciberlab-simulator/      # simulador MQTT + panel + generador (externo)
```

---

## Comandos utiles

| Comando                             | Descripción                                              |
| ----------------------------------- | -------------------------------------------------------- |
| `make setup`                        | Instala, migra y siembra la base desde el CSV            |
| `make dev`                          | API + frontend en modo desarrollo                        |
| `pnpm smoke`                        | Prueba E2E de login, ingesta, alerta, ack, export y RBAC |
| `pnpm benchmark`                    | Benchmark de `/api/summary`                              |
| `pnpm perf:fixture`                 | Fixture denso de 24 h a 5 s (~156 mil lecturas)          |
| `pnpm perf:rollup-rebuild`          | Reconstruye el rollup de 15 min desde `Reading`          |
| `pnpm perf:verify-rollup`           | Verifica el rollup contra SQL crudo                      |
| `pnpm perf:rollup-write`            | Benchmark del mantenimiento del rollup en la ingesta     |
| `pnpm perf:bench`                   | Benchmark de `/api/summary` con el fixture denso         |
| `pnpm perf:bench-ingest`            | Benchmark de `POST /api/ingest`                          |
| `pnpm test`                         | Pruebas unitarias de la API y el frontend                |
| `pnpm build`                        | Build de todos los paquetes                              |
| `pnpm backup`                       | `pg_dump` comprimido + checksum                          |
| `pnpm restore backups/archivo.dump` | Restauracion en una base de prueba                       |
| `docker compose up --build`         | Demo completa en Docker                                  |

---

## Documentación

- [Problema y contexto](docs/01-problema.md)
- [Requisitos y criterios de aceptacion](docs/02-requisitos.md)
- [Arquitectura y decisiones](docs/03-arquitectura.md)
- [Modelo de datos y calidad](docs/04-datos.md)
- [Seguridad y respaldo](docs/05-seguridad.md)
- [Plan de pruebas](docs/06-pruebas.md)
- [Impacto, costos y sostenibilidad](docs/07-impacto.md)
- [Guia del informe Word + APA 7](docs/08-informe/README.md)
- [Guion de defensa](docs/09-defensa/guion-demo.md)
- [Preguntas frecuentes de defensa](docs/09-defensa/qa.md)
- [Rendimiento y agregacion del resumen](docs/10-rendimiento.md)
- [ADRs](docs/adr/)
- [Referencias APA 7](docs/referencias.md)

---

## Métricas que reporta el proyecto

| Metrica               | Como se obtiene                                          |
| --------------------- | -------------------------------------------------------- |
| Latencia de ingesta   | `pnpm perf:bench-ingest`                                 |
| p95 de `/api/summary` | `pnpm perf:bench` con el fixture denso (24 h a 5 s)      |
| p95 de `/api/live`    | 100 peticiones autenticadas con el emisor externo activo |
| Tiempo de seed        | salida de `pnpm db:seed`                                 |
| Arranque en frio      | `docker compose up --build` + healthcheck                |
| Cobertura funcional   | pruebas unitarias + smoke + tabla de casos               |
| Integridad del rollup | `pnpm perf:verify-rollup`                                |

### Rendimiento del resumen

`GET /api/summary` se sirve desde un rollup de 15 minutos que la ingesta mantiene de forma idempotente. Con el volumen de operación del emisor externo (24 h a cadencia de 5 segundos, ~159 mil lecturas en la ventana):

|         | p50        | p95        | Filas materializadas |
| ------- | ---------- | ---------- | -------------------- |
| Antes   | 2.832 ms   | 3.125 ms   | 159.192              |
| Despues | **6,8 ms** | **8,6 ms** | **997**              |

El costo se paga en la escritura: la ingesta pasa de 34,3 ms a 39,5 ms p50 (+15,2 %). El detalle, la metodologia y las alternativas descartadas estan en [docs/10-rendimiento.md](docs/10-rendimiento.md) y en [ADR-0005](docs/adr/0005-agregacion-resumen.md).

### Monitoreo en vivo

`GET /api/live` es la excepción deliberada al rollup: lee los últimos 5 minutos de lecturas crudas (~540 filas), el último `lastTs` por flujo y las 20 lecturas más recientes. La vista consulta cada 2 segundos y muestra frescura por flujo (15 s / 60 s). Medición de 100 peticiones: **p50 15,2 ms, p95 23,1 ms, ~40 kB**. Ver [ADR-0006](docs/adr/0006-monitoreo-en-vivo.md).

Los resultados reales deben registrarse en [`docs/06-pruebas.md`](docs/06-pruebas.md) antes de la entrega.

---

## Entregables

- [Informe técnico (Word)](deliverables/01_Informe_Tecnico.docx) y [PDF](deliverables/01_Informe_Tecnico.pdf).
- [Presentación de defensa (PPTX)](deliverables/04_Presentacion.pptx) y [PDF](deliverables/04_Presentacion.pdf).
- Video de demostración: pendiente de enlace.
- Figuras y capturas: `deliverables/assets/`.

## Equipo

| Persona | Rol                         | Contacto    |
| ------- | --------------------------- | ----------- |
| A       | Backend / datos / seguridad | por definir |
| B       | Frontend / UX / plano       | por definir |
| C       | Datos / QA / documentación  | por definir |

Actualiza esta tabla antes de publicar el repositorio.

---

## Uso de IA

Este proyecto puede apoyarse en herramientas de IA para ideacion, scaffolding, revisión de código y redaccion. El equipo debe declarar las herramientas usadas y verificar cada afirmacion tecnica. Ver la seccion de declaracion en el informe y `docs/08-informe/README.md`.

---

## Licencia

Código bajo licencia MIT. Documentación y figuras bajo CC BY 4.0, salvo que se indique lo contrario.

# ti-project
