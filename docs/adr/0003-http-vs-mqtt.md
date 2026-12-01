# ADR-0003 · HTTP/REST para la ingesta en el MVP

- **Estado:** aceptado
- **Fecha:** 2026-11-30
- **Contexto:** el documento permite HTTP/REST, MQTT, WebSocket o CSV; la entrega es de una semana.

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
