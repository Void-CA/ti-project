# 04 · Modelo de datos y calidad

## Esquema

```mermaid
erDiagram
  Location ||--o{ Reading : tiene
  Location ||--o{ Alert : genera
  User ||--o{ Alert : reconoce
  User ||--o{ AuditLog : ejecuta
  Threshold ||--o{ Alert : configura
  Schedule ||--o{ Alert : contextualiza

  Location {
    string id PK
    string code UK
    string name
    enum type
    float x
    float y
  }
  Reading {
    int id PK
    string locationId FK
    enum variable
    float value
    string unit
    datetime ts
    enum quality
  }
  Alert {
    string id PK
    string ruleCode
    string locationId FK
    enum status
    enum severity
    float value
    json thresholdSnapshot
  }
  User {
    string id PK
    string email UK
    enum role
    string passwordHash
  }
  AuditLog {
    int id PK
    string userId FK
    string action
    string entity
    json metadata
  }
```

## Diccionario de datos

| Tabla       | Campo               | Tipo           | Regla                                           |
| ----------- | ------------------- | -------------- | ----------------------------------------------- |
| `Location`  | `code`              | string unique  | `LAB`, `Z01`, `Z02`, `P01`–`P04`                |
| `Location`  | `x`, `y`            | float          | Coordenadas del plano (0–1000, 0–620)           |
| `Reading`   | `variable`          | enum           | `TEMPERATURE`, `HUMIDITY`, `OCCUPANCY`, `POWER` |
| `Reading`   | `ts`                | timestamptz    | UTC; único por ubicación+variable               |
| `Reading`   | `quality`           | enum           | `VALID` o `SUSPECT`                             |
| `Threshold` | `min`, `max`        | float nullable | Min/max operativo                               |
| `Alert`     | `status`            | enum           | `OPEN`, `ACKNOWLEDGED`, `RESOLVED`              |
| `Alert`     | `thresholdSnapshot` | JSON           | Foto del umbral al disparar                     |
| `Schedule`  | `dayOfWeek`         | int            | 0 domingo … 6 sabado                            |
| `User`      | `role`              | enum           | `ADMIN`, `COORDINATOR`, `VIEWER`                |

## Volumen del seed

- Inicio: medianoche local de hace 7 días.
- Fin: momento del seed.
- Intervalo: 5 minutos.
- Flujos: 2 zonas × 2 variables + 4 puestos × 1 variable + 1 medidor = **9 flujos**.
- Filas aproximadas: **18–20 mil lecturas**.
- Alertas historicas: hasta 16, reconstruidas con la misma lógica de 3 lecturas.

## Calidad de datos

| Dimensión    | Control                                                                  |
| ------------ | ------------------------------------------------------------------------ |
| Completitud  | 7 días continuos; intervalos de 5 min; detección de huecos en el informe |
| Validez      | Zod, unidad, rango físico y timestamp                                    |
| Unicidad     | `UNIQUE(locationId, variable, ts)` + `skipDuplicates`                    |
| Consistencia | La unidad se valida contra `VARIABLE_META`; P01–P04 suman el total       |
| Trazabilidad | `receivedAt`, `source` y `IngestError`                                   |
| Privacidad   | Ocupación agregada; sin identificadores personales                       |

## Dataset card

- **Propósito:** demostrar el flujo E2E y permitir pruebas reproducibles.
- **Generación:** el dataset `data/sample/history-7d.csv` lo produce el proyecto externo `../ciberlab-simulator`; el seed de la API lo carga y desplaza sus timestamps a la ventana actual.
- **Ocupación:** llegadas Poisson no homogéneas por bloques de 15 min, permanencia lognormal (mediana 90 min, σ 0.4) y asignación al puesto menos cargado.
- **Escenarios:** ola de calor, pico de humedad, pico de consumo, ocupación fuera de horario y `overcrowd` en vivo.
- **Etiquetas:** `data/anomaly_labels.csv` con ventanas relativas al inicio del seed.
- **Limitaciones:** no reproduce el comportamiento real de un laboratorio; los umbrales deben validarse.
- **Licencia:** datos sintéticos generados por el equipo.

### Modelo de ocupación

La ocupación es la única variable de conteo y se deriva de un proceso de llegadas, no de un sorteo independiente por muestra:

```text
λ(t) = ocupación base(t) / E[S]
N_b ~ Poisson(λ(b) · 15 min)          // llegadas por bloque
a_i ~ uniforme dentro del bloque      // hora de llegada
S_i ~ lognormal(mediana 90 min, σ 0.4) // permanencia acotada a 20–240 min
ocupación(t) = #{i : a_i ≤ t < a_i + S_i}
```

Cada llegada se asigna al puesto con menor carga activa (pesos P01 0.29, P02 0.27, P03 0.24, P04 0.20). Con λ constante, el resultado se aproxima a un sistema M/G/∞: la ocupación en un instante es Poisson(λ·E[S]). La semilla se deriva por día local en el proyecto externo, de modo que el CSV versionado es reproducible; el repo principal solo lo consume. La media de ocupación del dataset es 1,19 personas por puesto; el escenario `overcrowd` del emisor externo permite demostrar `OCC_CAPACITY` sin depender de una fluctuación aleatoria.

## Muestra de 20 lecturas

`data/sample/20_readings.csv` contiene una muestra curada para pruebas manuales y para cumplir el mínimo de “20 registros de prueba”. El dataset completo se genera con el seed.

## Consultas de verificación

```sql
-- Conteo por variable
select variable, count(*) from "Reading" group by variable order by 1;

-- Huecos por flujo (ejemplo)
select "locationId", variable, count(*), min(ts), max(ts)
from "Reading" group by 1,2 order by 1,2;

-- Alertas por regla y estado
select "ruleCode", status, count(*) from "Alert" group by 1,2 order by 1,2;
```
