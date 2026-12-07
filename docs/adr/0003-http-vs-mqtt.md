# ADR-0003 · HTTP/REST para la ingesta en el MVP

- **Estado:** aceptado
- **Fecha:** 2026-11-30
- **Contexto:** el documento permite HTTP/REST, MQTT, WebSocket o CSV; la entrega es de una semana.
- **Nota (2026-12-06):** el emisor MQTT/panel y el generador viven ahora en `../ciberlab-simulator`; el seed del repo usa el dataset versionado. Ver [ADR-0008](0008-desacoplar-emisor.md).

## Decisión

El simulador pública lotes de lecturas a `POST /api/ingest` con un contrato JSON versionado y una clave de dispositivo.

## Alternativas

1. **MQTT + Mosquitto:** estandar IoT y desacoplamiento, pero agrega broker, topics, QoS, credenciales y depuracion.
2. **WebSocket:** util para push, pero la ingesta es unidireccional y HTTP es mas simple.
3. **CSV batch:** facil de importar, pero no demuestra un flujo en vivo.

## Consecuencias

- Positivas: menos piezas, facil de probar con `curl`/`fetch`, mismo contrato para un futuro adaptador MQTT.
- Negativas: no hay QoS ni buffer nativo; se compensa con idempotencia (`UNIQUE`) y reintentos del simulador.
- La capa de conectividad queda aislada: cambiar a MQTT solo requiere un consumidor que llame al mismo servicio de ingesta.

## Criterio de éxito

El simulador en vivo y el seed usan el mismo contrato; el smoke test demuestra el flujo completo.

## Addendum 2026-12-05 · Adaptador MQTT externo

Se implemento un adaptador MQTT **fuera del repositorio** (`../ciberlab-simulator`) para demostrar el flujo IoT sin cambiar la API:

- Mosquitto como broker; topics por señal, no por lote ni por escenario.
- Un emisor externo que publica telemetría y se suscribe a comandos por señal.
- Un bridge que traduce MQTT a `POST /api/ingest` con la misma clave e idempotencia.
- Un panel de control externo que publica comandos y lee estado por MQTT.

La decisión del core sigue vigente: CiberLab usa HTTP/REST y no depende del broker. TLS, autenticación de dispositivos y provisioning quedan como trabajo futuro.
