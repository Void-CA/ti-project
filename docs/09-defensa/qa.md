# Preguntas frecuentes de defensa

## 1. ¿Por que simulan y no usan sensores reales?

El escenario del curso permite simulación documentada y el objetivo es demostrar el flujo completo, la calidad del dato y la toma de decisiones. La arquitectura deja un contrato JSON listo para un adaptador físico; el siguiente paso es conectar ESP32 por MQTT o HTTP.

## 2. ¿Por que HTTP y no MQTT?

En una entrega de una semana, HTTP reduce broker, credenciales y depuracion. El PDF permite HTTP/REST. MQTT se documento como evolucion y el contrato de lectura no cambia. La decisión esta en el ADR-003.

Como trabajo adicional se implemento un **adaptador MQTT externo opcional** (fuera de este repositorio, en `../ciberlab-simulator`): un broker Mosquitto, un emisor que publica una lectura por topic y un bridge que traduce MQTT a `POST /api/ingest`. La API, la base y el dashboard no cambiaron; el core sigue siendo HTTP. TLS y provisioning de dispositivos siguen como trabajo futuro.

## 3. ¿Por que PostgreSQL y no SQLite?

PostgreSQL ofrece roles, integridad, concurrencia y backups mas defendibles para un sistema multiusuario. El volumen es bajo, pero la rubrica evalua la selección de plataforma de datos y su seguridad.

## 4. ¿Como evitan alertas duplicadas?

La tabla `Reading` tiene `UNIQUE(locationId, variable, ts)` y la ingesta usa `skipDuplicates`. Las alertas se deduplican por `ruleCode + location + variable + status` y se actualiza `lastSeenAt` en lugar de crear otra.

## 5. ¿Por que 3 lecturas consecutivas?

Para evitar falsos positivos por ruido o un pico aislado. Es una ventana explicita y configurable en el código. En la demo se ve en 15 segundos porque el simulador acelera el intervalo.

## 6. ¿Como se resuelve una alerta?

Manual: el coordinador la marca como resuelta con una nota. Automática: cuando la condición vuelve al rango normal durante 3 lecturas. Ambas quedan en la auditoría.

## 7. ¿Que pasa si un sensor envia basura?

La API valida unidad, rango físico, timestamp y esquema. Rechaza la lectura, la registra en `IngestError` y no contamina las series ni las alertas.

## 8. ¿Cual es la diferencia entre admin, coordinador y viewer?

Admin configura umbrales y ve auditoría; coordinador opera alertas y exporta; viewer solo consulta. La API valida el rol en el servidor.

## 9. ¿Como protegen las contrasenas y la sesión?

Argon2id para hash; JWT firmado en cookie HttpOnly, SameSite=Lax; `Secure` en HTTPS; rate limit en login; secretos fuera del repo.

## 10. ¿Como respaldan los datos?

`pg_dump -Fc` + checksum, retencion propuesta y restauracion en una base separada con conteos de verificación. El RTO objetivo es menor a 10 minutos.

## 11. ¿Que métricas demuestran que funciona?

Latencia de ingesta, p95 de `/api/summary`, latencia de alerta, tiempo de seed, arranque en frio y resultados de pruebas. Se registran en `docs/06-pruebas.md`.

## 12. ¿Cuales son las limitaciones?

Datos simulados, reglas sin ML, rate limit en memoria, un solo laboratorio y sin notificaciones externas. El core usa HTTP; el adaptador MQTT externo es opcional y no incluye TLS ni provisioning. Estan declaradas en el informe y en la diapositiva de trabajo futuro.

## 13. ¿Que harian con una semana mas?

Sensores físicos, MQTT nativo/TLS con provisioning, detección de anomalias con benchmark, notificaciones y reporte semanal automático.

## 14. ¿Como evitan el sesgo de los datos sintéticos?

Se documentan los supuestos, se usan perfiles diarios realistas y se comparan los resultados contra la línea base. No se afirma que el modelo sea predictivo; se demuestra el flujo y la capacidad de análisis.
