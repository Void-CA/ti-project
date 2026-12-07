# 02 · Requisitos y criterios de aceptacion

## Requisitos funcionales

| ID    | Requisito                                                            | Implementación                                                       | Evidencia                                |
| ----- | -------------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------- |
| RF-01 | Registrar temperatura, humedad, ocupación y consumo                  | `POST /api/ingest` + dataset versionado + emisor externo             | Smoke test, capturas, logs               |
| RF-02 | Validar fecha, unidad, rango y ausencia de datos                     | Zod + validación fisica + `IngestError`                              | Pruebas unitarias, registros rechazados  |
| RF-03 | Persistir lectura con ubicación, variable, valor, unidad y timestamp | Modelo `Reading` con `locationId`, `variable`, `value`, `unit`, `ts` | Esquema Prisma, consultas                |
| RF-04 | Dashboard con estado actual, histórico, min/max y tendencia          | `/summary`, `/readings`, vistas React                                | Capturas del dashboard                   |
| RF-05 | Alertas por temperatura, humedad, ocupación y consumo                | Motor de reglas + `/alerts` + UI                                     | Smoke test, alertas historicas           |
| RF-06 | Consulta historica y exportacion                                     | `/readings`, `/export` CSV                                           | CSV de evidencia                         |
| RF-07 | Monitoreo continuo con frescura por flujo, feed y ventana cruda      | `/live` + vista `/monitoreo`                                         | Smoke test, captura, métrica de latencia |

## Requisitos no funcionales

| ID     | Requisito                     | Decisión / evidencia                                                                                        |
| ------ | ----------------------------- | ----------------------------------------------------------------------------------------------------------- |
| RNF-01 | Seguridad y mínimo privilegio | RBAC, Argon2id, cookie HttpOnly, rate limit, auditoría                                                      |
| RNF-02 | Usabilidad                    | Dashboard responsive, estados vacios, badges y runbooks                                                     |
| RNF-03 | Interoperabilidad             | Contrato JSON/Zod compartido, REST y CSV                                                                    |
| RNF-04 | Rendimiento                   | Índices, agregacion en servidor, polling de 5 s en Resumen y 2 s en Monitoreo en vivo; medir con autocannon |
| RNF-05 | Sostenibilidad                | Docker local, recurso único, costo estimado y mantenimiento                                                 |
| RNF-06 | Reproducibilidad              | `make setup`, seed automático, Docker Compose, README                                                       |

## Reglas de alerta

Todas usan **3 lecturas consecutivas** para evitar falsos positivos por ruido.

| Código         | Condición                      | Severidad base                    | Auto-resolución                        |
| -------------- | ------------------------------ | --------------------------------- | -------------------------------------- |
| `TEMP_OUT`     | < 18 °C o > 28 °C              | Advertencia; crítica si >32 o <15 | 3 lecturas normales                    |
| `HUM_OUT`      | < 40 % o > 70 %                | Advertencia; crítica si >80 o <30 | 3 lecturas normales                    |
| `OCC_SCHEDULE` | ocupación > 0 fuera de horario | Advertencia                       | 3 lecturas dentro de horario o en cero |
| `OCC_CAPACITY` | ocupación > aforo configurado  | Crítica                           | 3 lecturas bajo el aforo               |
| `POWER_HIGH`   | consumo > umbral               | Advertencia; crítica si >1.3x     | 3 lecturas bajo el 90 % del umbral     |

## Criterios de aceptacion

| ID    | Dado                            | Cuando                                    | Entonces                                                                                        |
| ----- | ------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| AC-01 | Una zona con temperatura normal | se ingieren 3 lecturas >28 °C             | se crea `TEMP_OUT` con valor y snapshot del umbral                                              |
| AC-02 | Una alerta abierta              | se ingieren 3 lecturas normales           | la alerta se auto-resuelve                                                                      |
| AC-03 | Un mensaje duplicado            | se repite el mismo `location+variable+ts` | no se duplica la lectura ni la alerta                                                           |
| AC-04 | Un usuario viewer               | intenta editar un umbral                  | recibe 403 y no hay cambio                                                                      |
| AC-05 | Un coordinador                  | reconoce una alerta con nota              | estado `ACKNOWLEDGED`, autor y nota en auditoría                                                |
| AC-06 | Un rango de 7 días              | se exporta CSV                            | el archivo contiene encabezado y filas consistentes                                             |
| AC-07 | Una base recien creada          | se ejecuta `docker compose up --build`    | migra, siembra y el dashboard responde                                                          |
| AC-08 | Un backup valido                | se restaura en `ciberlab_restore`         | conteos de ubicaciones, lecturas y alertas coinciden                                            |
| AC-09 | El emisor externo activo        | se abre `/monitoreo`                      | 9 flujos con edad ≤ 15 s, feed y tasa > 0; al detenerlo pasan a "sin datos" sin romper la vista |

## Trazabilidad

Mantener una tabla viva:

| Requisito | Issue | PR  | Prueba     | Evidencia                               | Sección del informe |
| --------- | ----- | --- | ---------- | --------------------------------------- | ------------------- |
| RF-01     | #     | #   | smoke      | `docs/06-pruebas.md`                    | 5                   |
| RF-04     | #     | #   | manual     | captura dashboard                       | 5                   |
| RF-07     | #     | #   | smoke      | `06-monitoreo.png`; métrica `/api/live` | 5                   |
| RNF-01    | #     | #   | smoke RBAC | 403 viewer                              | 5                   |

Completar antes de la entrega final.
