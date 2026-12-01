# 07 · Impacto, costos y sostenibilidad

## Valor para el laboratorio

- Visibilidad historica de cuatro variables que hoy no se registran.
- Alertas antes de que una condición ambiental afecte equipos o personas.
- Evidencia para justificar mantenimiento, reemplazo de equipos o ajustes de horario.
- Base para un piloto real con sensores físicos sin reescribir el backend.

## Costos del prototipo

| Rubro               | Costo                                                    |
| ------------------- | -------------------------------------------------------- |
| Software            | $0 (open source: TypeScript, Fastify, React, PostgreSQL) |
| Infra local         | $0 adicional si se reutiliza una computadora             |
| Docker / CI público | $0 en el escenario académico                             |
| Datos               | Sintéticos, sin costo                                    |

## Costo de un piloto físico (estimacion)

| Elemento                                 | Cantidad | Estimado USD |
| ---------------------------------------- | -------- | ------------ |
| ESP32 o Raspberry Pi Pico W              | 4        | 40–60        |
| Sensor temp/humedad (SHT31/DHT22)        | 2–4      | 20–60        |
| Medidor de corriente (PZEM-004T o pinza) | 1        | 20–35        |
| Sensor de ocupación (PIR / doble haz)    | 4        | 15–30        |
| Fuente, cables, gabinete                 | 1        | 30–50        |
| **Total estimado**                       |          | **125–235**  |

> Cifras de referencia; cotizar con proveedores locales y documentar fecha y fuente.

## Sostenibilidad

- El prototipo corre en una sola maquina; no requiere cloud.
- El consumo del servidor es bajo comparado con el de los equipos monitoreados.
- El valor ambiental esta en detectar equipos encendidos sin uso y ajustar horarios.
- El informe debe estimar kWh/dia y costo con la tarifa local.
- Los nodos físicos deben usar deep sleep y reporte por intervalos para prolongar bateria.

## Etica y privacidad

- Ocupación agregada, sin identificar personas.
- Sin camaras ni biometria.
- Datos sintéticos declarados como tales.
- Uso de IA declarado y verificado por el equipo.
- Las recomendaciones de mantenimiento son sugerencias, no ordenes automaticas.

## Limitaciones

- Los datos son simulados; no sustituyen una medición real.
- Los umbrales deben calibrarse con el laboratorio.
- La detección es basada en reglas; no hay ML en el MVP.
- Sin notificaciones externas ni integración con un sistema de tickets.
- El alcance es un solo laboratorio.

## Trabajo futuro

1. Sensores físicos y gateway edge con buffer local.
2. MQTT/TLS y provisioning por dispositivo.
3. Detección estadistica/ML de anomalias con benchmark.
4. Reporte semanal automático y notificaciones.
5. Despliegue cloud con HTTPS y respaldo offsite.
6. Integración con calendario de reservas y mantenimiento.
