# 03 · Arquitectura y decisiones

## Vista por capas

```mermaid
flowchart LR
  subgraph Captura
    SIM["Simulador TS<br/>perfiles + escenarios"]
  end
  subgraph Conectividad
    HTTP["HTTP POST /api/ingest<br/>JSON + x-ingest-key"]
  end
  subgraph Procesamiento
    API["Fastify API<br/>Zod + reglas"]
  end
  subgraph Datos
    DB[("PostgreSQL 16<br/>Prisma")]
    ROLL[("ReadingRollup<br/>buckets de 15 min")]
  end
  subgraph Aplicación
    WEB["React + Vite<br/>dashboard + plano"]
  end
  subgraph Seguridad
    SEC["Cookie HttpOnly<br/>RBAC + auditoría"]
  end
  SIM --> HTTP --> API --> DB
  API --> ROLL
  DB --> ROLL
  ROLL --> WEB
  SEC -.-> API
  SEC -.-> WEB
```

## Componentes

| Componente            | Responsabilidad                                                          |
| --------------------- | ------------------------------------------------------------------------ |
| `simulator/`          | Genera lecturas actuales y las envia a la API con escenario configurable |
| `packages/simulation` | Perfiles diarios, escenarios historicos y generador determinista         |
| `packages/contracts`  | Zod schemas, tipos de DTO, metadatos y helpers de horario                |
| `apps/api`            | Ingesta, validación, reglas, auth, consultas, export, auditoría          |
| `apps/web`            | Dashboard, plano SVG, histórico, alertas, admin                          |
| PostgreSQL            | Fuente de verdad de lecturas, alertas, umbrales, usuarios y auditoría    |
| `ReadingRollup`       | Tabla derivada: buckets de 15 min por ubicacion y variable; sirve `/summary` |
| `prisma/fixtures/`    | Fixture denso de volumen, reconstruccion y verificacion del rollup        |

## Flujo de una lectura

1. El simulador genera un lote de 9 lecturas (2 zonas ambientales, 4 puestos, 1 medidor).
2. La API valida la clave `x-ingest-key`, el esquema Zod, la unidad, el rango físico y el timestamp.
3. Inserta con `createMany` y `skipDuplicates`; la restriccion `UNIQUE(location, variable, ts)` garantiza idempotencia.
4. Recalcula desde `"Reading"` los buckets de 15 minutos afectados en `ReadingRollup` (suma, conteo, minimo, maximo, primero, ultimo y horas-watt para POWER).
5. Evalua las últimas 3 lecturas por flujo.
6. Abre, actualiza o auto-resuelve alertas segun la regla.
7. El dashboard consulta `/summary` cada 5 s —servido desde el rollup— y `/alerts` cada 5 s.

## Decisiones principales

| Decisión                 | Alternativa descartada | Razon                                                                                  |
| ------------------------ | ---------------------- | -------------------------------------------------------------------------------------- |
| Fastify + Vite/React     | Next.js full-stack     | Separacion clara API/UI, stack TS conocido y menor acoplamiento de despliegue          |
| PostgreSQL + Prisma      | SQLite                 | Roles, integridad, concurrencia y backups mas defendibles                              |
| HTTP/REST para ingesta   | MQTT                   | Menos piezas moviles en una semana; el PDF permite HTTP; contrato listo para adaptador |
| Monolito modular API     | Microservicios         | Volumen bajo; menos infraestructura y mas tiempo para evidencia                        |
| Motor de reglas sincrono | Worker/cola            | 9 flujos y 3 lecturas por regla; no se justifica una cola                              |
| Cookie HttpOnly + JWT    | Token en localStorage  | Evita exposicion a XSS; sesión de 8 h                                                  |
| Plano SVG propio         | Gemelo 3D              | Impacto visual alto con bajo costo y sin dependencias pesadas                          |

## Diseño de la interfaz

La interfaz se planteó como un **panel de control industrial/académico**, no como una aplicación de consumo:

- Tema claro con fondo neutro y alto contraste; sin gradientes, animaciones, brillos ni “modo oscuro”.
- Tipografía Inter para texto y monoespaciada para valores; jerarquía sobria y tamaños contenidos.
- Tablas densas y legibles para variables, alertas y ubicaciones; el color se usa solo para estados anómalos y siempre acompañado de texto.
- Plano esquemático con muros, zonas, puestos y tarjetas de sensor rotuladas; no se depende de puntos brillantes ni de hover.
- Alertas como bitácora: severidad, regla, ubicación, valor, estado y acciones; el detalle y el runbook se expanden en la misma fila.
- Sin indicadores “en vivo” redundantes; se muestra una marca discreta de “Datos simulados” y la hora de actualización.

Esta decisión responde al carácter académico y a la orientación industrial del proyecto: prioriza interpretación, trazabilidad y lectura rápida sobre efectos visuales.

## Interfaces

- `POST /api/ingest` — lote de lecturas; header `x-ingest-key`.
- `GET /api/summary` — KPIs, series de 24 h, ubicaciones, energía y umbrales.
- `GET /api/readings` — serie historica agregada y estadísticas.
- `GET /api/alerts` — alertas con ubicación y autor de acknowledge.
- `PATCH /api/alerts/:id` — `ack` o `resolve` con nota.
- `GET /api/export` — CSV.
- `GET /api/thresholds`, `PUT /api/thresholds/:variable` — administración.
- `GET /api/schedules`, `GET /api/users`, `GET /api/audit` — consulta administrativa.
- `GET /api/health` — estado de API y base.

Contrato de lectura:

```json
{
  "locationCode": "Z01",
  "variable": "TEMPERATURE",
  "value": 29.4,
  "unit": "\u00b0C",
  "ts": "2026-11-30T18:00:00.000Z",
  "source": "simulator"
}
```

## Seguridad en la arquitectura

- La API no confia en el simulador: valida unidad, rango y timestamp.
- La clave de ingesta es distinta de las credenciales de usuario.
- Los roles se verifican en el servidor, no solo en la UI.
- Las acciones sensibles se auditan.

## Deuda técnica y trabajo futuro

- Adaptador MQTT/TLS y provisioning de dispositivos.
- Notificaciones externas (correo/Telegram/webhook).
- Detección estadistica de anomalias y comparacion de modelos.
- Despliegue cloud con HTTPS real y almacenamiento de sesiones.
- Reporte semanal automático en PDF.
