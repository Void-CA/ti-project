# Preguntas frecuentes de defensa

## 1. ¿Por que simulan y no usan sensores reales?

El escenario del curso permite simulación documentada y el objetivo es demostrar el flujo completo, la calidad del dato y la toma de decisiones. El repo principal no incluye simulador: el seed carga un dataset versionado y la demo en vivo usa el emisor externo `../ciberlab-simulator`. La arquitectura deja un contrato JSON listo para un adaptador físico; el siguiente paso es conectar ESP32 por MQTT o HTTP.

## 2. ¿Por que HTTP y no MQTT?

En una entrega de una semana, la API usa HTTP porque reduce broker, credenciales y depuración en el core; el PDF permite HTTP/REST. El emisor en vivo es el proyecto externo `../ciberlab-simulator`: un broker Mosquitto, un simulador que publica una lectura por topic, un panel de control y un bridge que traduce MQTT a `POST /api/ingest`. La API, la base y el dashboard no dependen del broker; el panel del simulador permite aplicar presets y la **distribución de llegadas** de la ocupación. TLS y provisioning de dispositivos siguen como trabajo futuro. La decisión está en el ADR-003.

## 3. ¿Por que PostgreSQL y no SQLite?

PostgreSQL ofrece roles, integridad, concurrencia y backups mas defendibles para un sistema multiusuario. El volumen es bajo, pero la rubrica evalua la selección de plataforma de datos y su seguridad.

## 4. ¿Como evitan alertas duplicadas?

La tabla `Reading` tiene `UNIQUE(locationId, variable, ts)` y la ingesta usa `skipDuplicates`. Las alertas se deduplican por `ruleCode + location + variable + status` y se actualiza `lastSeenAt` en lugar de crear otra.

## 5. ¿Por que 3 lecturas consecutivas?

Para evitar falsos positivos por ruido o un pico aislado. Es una ventana explicita y configurable en el código. En la demo se ve en 15 segundos porque el emisor externo usa un intervalo de 5 s.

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

Datos simulados, reglas sin ML, rate limit en memoria, un solo laboratorio y sin notificaciones externas. El emisor MQTT, el panel, el bridge y el dataset viven en un proyecto externo (`../ciberlab-simulator`); el perfil de llegadas y la permanencia son supuestos documentados, no calibrados con mediciones. El core usa HTTP; el emisor MQTT no incluye TLS ni provisioning. Estan declaradas en el informe y en la diapositiva de trabajo futuro.

## 13. ¿Que harian con una semana mas?

Sensores físicos, TLS y provisioning del emisor MQTT, detección de anomalias con benchmark, notificaciones y reporte semanal automático.

## 14. ¿Como evitan el sesgo de los datos sintéticos?

Se documentan los supuestos, se usan perfiles diarios y llegadas Poisson realistas, y se comparan los resultados contra la línea base. No se afirma que el modelo sea predictivo; se demuestra el flujo y la capacidad de análisis.

## 15. ¿Por que usan una distribución Poisson para la ocupación?

No sorteamos la ocupación muestra a muestra: el generador externo modela **llegadas** de estudiantes como un proceso Poisson no homogéneo, con `λ(t)` derivado del perfil diario. Cada llegada permanece una lognormal (mediana 90 min) y ocupa el puesto menos cargado. La ocupación en un instante es el número de llegadas activas; con `λ` constante se aproxima a un sistema M/G/∞, donde la ocupación es `Poisson(λ · E[S])`. Esto hace que `P01+...+P04` sume exactamente el total, evita los falsos positivos de aforo que producía el ruido independiente por puesto y mantiene el dataset reproducible porque la semilla se deriva del día local. El repo principal solo consume el CSV resultante.
