# ADR-0004 · Monolito modular y reglas sincronas

- **Estado:** aceptado
- **Fecha:** 2026-11-30
- **Contexto:** 9 flujos de datos, 4 variables, equipo de 3 personas y una semana.

## Decisión

Una sola API Fastify con módulos (`routes`, `lib`, `plugins`) y evaluación de alertas dentro de la ingesta. Sin worker, cola ni microservicios.

## Alternativas

1. **Microservicios + Kafka/RabbitMQ:** escalabilidad innecesaria; mucho tiempo de infraestructura.
2. **Worker separado:** util para procesos largos, pero las reglas consultan 3 lecturas y responden en milisegundos.
3. **Serverless:** dependencia cloud y latencia de arranque en frio para la demo.

## Consecuencias

- Positivas: menos piezas, despliegue simple, depuracion directa, menos costo.
- Negativas: la ingesta y las reglas comparten proceso; si una regla falla, se registra el error y la lectura ya quedo almacenada.
- El diseño permite extraer un worker cuando el volumen o las notificaciones lo justifiquen.

## Criterio de éxito

La alerta aparece en menos de 5 segundos y el equipo puede explicar el flujo sin ambiguedad.
