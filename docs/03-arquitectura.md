# 03 · Arquitectura y decisiones

## Vista por capas

```mermaid
flowchart LR
  subgraph Captura
    DATA["Dataset 7 días<br/>data/sample/history-7d.csv"]
    EXT["Emisor externo<br/>../ciberlab-simulator"]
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
  DATA --> API
  EXT --> HTTP --> API --> DB
  API --> ROLL
  DB --> ROLL
  ROLL --> WEB
  SEC -.-> API
  SEC -.-> WEB
```

## Componentes

| Componente              | Responsabilidad                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| `data/sample/`          | Dataset histórico versionado; el seed lo carga y desplaza a la ventana actual                       |
| `../ciberlab-simulator` | Simulador MQTT, panel de control, bridge HTTP y generador del dataset; no forma parte del workspace |
| `packages/contracts`    | Zod schemas, tipos de DTO, metadatos y helpers de horario                                           |
| `apps/api`              | Ingesta, validación, reglas, auth, consultas, export, auditoría                                     |
| `apps/web`              | Dashboard, plano SVG, histórico, alertas, admin                                                     |
| PostgreSQL              | Fuente de verdad de lecturas, alertas, umbrales, usuarios y auditoría                               |
| `ReadingRollup`         | Tabla derivada: buckets de 15 min por ubicacion y variable; sirve `/summary`                        |
| `prisma/fixtures/`      | Fixture denso de volumen, reconstruccion y verificacion del rollup                                  |

## Flujo de una lectura

1. El seed carga el dataset versionado; para datos en vivo, el simulador MQTT externo `../ciberlab-simulator` publica 9 señales (2 zonas ambientales, 4 puestos, 1 medidor) y el bridge las reenvía a la API.
2. La API valida la clave `x-ingest-key`, el esquema Zod, la unidad, el rango físico y el timestamp.
3. Inserta con `createMany` y `skipDuplicates`; la restriccion `UNIQUE(location, variable, ts)` garantiza idempotencia.
4. Recalcula desde `"Reading"` los buckets de 15 minutos afectados en `ReadingRollup` (suma, conteo, minimo, maximo, primero, ultimo y horas-watt para POWER).
5. Evalua las últimas 3 lecturas por flujo.
6. Abre, actualiza o auto-resuelve alertas segun la regla.
7. El dashboard consulta `/summary` cada 5 s —servido desde el rollup— y `/alerts` cada 5 s.
8. La vista **Monitoreo en vivo** consulta `/live` cada 2 s: lee los últimos 5 minutos de `"Reading"` crudo y el `lastTs` del rollup por flujo para detectar sensores caídos sin volver a materializar la ventana de 24 h.

## Decisiones principales

| Decisión                             | Alternativa descartada | Razon                                                                                          |
| ------------------------------------ | ---------------------- | ---------------------------------------------------------------------------------------------- |
| Fastify + Vite/React                 | Next.js full-stack     | Separacion clara API/UI, stack TS conocido y menor acoplamiento de despliegue                  |
| PostgreSQL + Prisma                  | SQLite                 | Roles, integridad, concurrencia y backups mas defendibles                                      |
| HTTP/REST para ingesta               | MQTT                   | Menos piezas moviles en una semana; el PDF permite HTTP; adaptador MQTT externo disponible     |
| Monolito modular API                 | Microservicios         | Volumen bajo; menos infraestructura y mas tiempo para evidencia                                |
| Motor de reglas sincrono             | Worker/cola            | 9 flujos y 3 lecturas por regla; no se justifica una cola                                      |
| Cookie HttpOnly + JWT                | Token en localStorage  | Evita exposicion a XSS; sesión de 8 h                                                          |
| Plano SVG 2D + vista isométrica      | Gemelo digital 3D      | Visualización volumétrica sin motor 3D ni calibración física; comparte coordenadas y selección |
| Monitoreo en vivo por polling de 2 s | SSE / WebSocket        | El emisor externo emite cada 5 s; push agregaría infraestructura sin latencia perceptible      |

### Emisor MQTT, panel y dataset externos

El repo principal no incluye simulador. `../ciberlab-simulator` es el proyecto externo que contiene el simulador MQTT, el panel de control, el bridge HTTP y el generador del dataset:

- El simulador publica una lectura por topic (`ciberlab/lab01/{location}/{device}/telemetry/{signal}`) y se suscribe a comandos por señal.
- El panel permite aplicar presets y configurar la **distribución de llegadas** (Poisson, intensidad y permanencia mediana) de la ocupación P01–P04. La configuración viaja por `simulator/commands/arrivals` y el simulador la aplica en caliente.
- El bridge traduce la telemetría a `POST /api/ingest`; CiberLab sigue validando, calculando el rollup y evaluando alertas.
- El dataset versionado `data/sample/history-7d.csv` se genera con `npm run dataset:7d` en ese proyecto. El build del repo principal no depende de él: solo consume el CSV.

La decisión está en [ADR-0008](adr/0008-desacoplar-emisor.md).

## Diseño de la interfaz

La interfaz se rediseñó como un **panel de control académico con lenguaje neumórfico**, sin perder la orientación industrial:

- Superficies claras con doble sombra —una oscura y una luz— en lugar de bordes de 1 px; sidebar azul `#3D97BC` y tarjetas crema `#FFFBD5` para separar regiones.
- Tipografías Robox Std en títulos, Chillax en secundarios y Toreno en cifras, con fallback a las fuentes del sistema. La jerarquía se resuelve por tamaño, color y tracking, no por pesos sintéticos.
- El color funciona como superficie y no solo como filete; verde, ámbar y rojo se reservan para estados semánticos y siempre se acompañan de texto.
- Plano 2D y vista 3D isométrica conmutables. La vista 3D muestra temperatura y humedad por zona, comparte coordenadas y contrato de selección con la 2D y **no es un gemelo digital**: no hay motor 3D ni calibración física.
- Tablas densas, bitácora de alertas con runbook y formularios de administración; se conservan foco visible, etiquetas y mensajes de error.
- Diseño responsive: sidebar colapsable, header móvil y tablas con desplazamiento horizontal.
- Un único indicador de frescura, concentrado en la vista **Monitoreo en vivo**; el Resumen conserva una marca discreta de “Datos simulados” y la hora de actualización.

La decisión mantiene el carácter académico e industrial: la estética acompaña la lectura, pero la prioridad sigue siendo la interpretación, la trazabilidad y la evidencia.

## Interfaces

- `POST /api/ingest` — lote de lecturas; header `x-ingest-key`.
- `GET /api/summary` — KPIs, series de 24 h, ubicaciones, energía y umbrales.
- `GET /api/live` — snapshot de monitoreo continuo: 9 flujos con frescura, ventana cruda de 5 min y feed de 20 lecturas; incluye la tasa por minuto que usa el aviso de ingesta detenida.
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
  "source": "external-emitter"
}
```

## Seguridad en la arquitectura

- La API no confia en el emisor: valida unidad, rango y timestamp.
- La clave de ingesta es distinta de las credenciales de usuario.
- Los roles se verifican en el servidor, no solo en la UI.
- Las acciones sensibles se auditan.

## Deuda técnica y trabajo futuro

- MQTT nativo/TLS y provisioning de dispositivos (el adaptador MQTT externo actual no incluye TLS).
- Notificaciones externas (correo/Telegram/webhook).
- Detección estadistica de anomalias y comparacion de modelos.
- Despliegue cloud con HTTPS real y almacenamiento de sesiones.
- Reporte semanal automático en PDF.
