# ADR-0008 · Desacoplar el emisor y el dataset del repo principal

- **Estado:** aceptado
- **Fecha:** 2026-12-06
- **Contexto:** `packages/simulation` generaba el dataset del seed, los fixtures y las lecturas del simulador HTTP.

## Problema

El repo principal mezclaba dos responsabilidades:

1. El sistema de monitoreo: API, PostgreSQL, dashboard, contratos y seed.
2. La generación de datos: perfiles, llegadas Poisson, escenarios y emisor HTTP.

Ese acoplamiento hacía que el seed, los fixtures, Docker y CI dependieran de `@ciberlab/simulation`. El simulador se creó para la demostración, no como fuente principal del sistema: el dashboard debe funcionar con datos versionados aunque no haya ningún emisor activo.

## Decisión

Mover `simulation` y `simulator` al proyecto externo `../ciberlab-simulator` y dejar el repo principal autocontenido:

- Se eliminan `packages/simulation/` y `simulator/`.
- El seed carga `data/sample/history-7d.csv`, lo parsea y desplaza sus timestamps para que la última lectura caiga en la ventana actual.
- El repo no importa `@ciberlab/simulation`; `apps/api` y el workspace no lo declaran.
- `docker-compose.yml` ya no tiene servicio `simulator`; las imágenes copian el CSV y el seed funciona sin emisor.
- CI construye solo `@ciberlab/contracts`, ejecuta las 48 pruebas del repo y siembra desde el CSV.
- El proyecto externo concentra el simulador MQTT, el panel de control, el bridge HTTP y el generador del dataset; sus 30 pruebas cubren topics, presets, perfiles, panel, PRNG y llegadas. Es el único emisor del flujo de demostración.
- El panel permite aplicar presets y configurar la **distribución de llegadas** de la ocupación por MQTT; el simulador la aplica en caliente.
- El proyecto externo es standalone y mantiene su propio subconjunto de dominio; el repo principal no depende de él.

El fixture denso de rendimiento se adaptó para remuestrear el CSV a 5 s; ya no genera datos con el modelo.

## Alternativas descartadas

1. **Workspace hermano (`../ciberlab-simulator` en `pnpm-workspace.yaml`).** Mantiene el código compartido, pero el repo principal seguiría sin poder construir/seedear sin el folder hermano y CI necesitaría un checkout extra. No cumple el objetivo de autonomía.
2. **Dependencia `file:../../../ciberlab-simulator`.** Es la misma dependencia, solo cambia el mecanismo; Docker y CI seguirían necesitando el proyecto externo.
3. **Vendorizar una copia del paquete.** Evita el folder externo, pero duplica la fuente de verdad y contradice la separación.
4. **Eliminar el seed histórico y dejar solo datos en vivo.** El dashboard dejaría de funcionar sin emisor y se perdería la evidencia reproducible de 7 días.

## Consecuencias

- El repo principal se instala, construye, prueba y siembra sin el proyecto externo.
- El seed es reproducible y más rápido de razonar: 20 736 lecturas versionadas, 16 alertas históricas y ~2,9 s.
- El CI baja de 57 a 48 pruebas (39 API + 9 web); las 30 pruebas del simulador/panel se ejecutan en el proyecto externo.
- La demo en vivo requiere `../ciberlab-simulator`; el repo documenta cómo arrancarlo. Sin él, el dashboard muestra el histórico y la vista `/monitoreo` envejece hasta "sin datos", que es el comportamiento esperado.
- Cambiar el modelo o regenerar el CSV es una tarea del proyecto externo; el repo solo versiona el resultado.
- Docker ya no tiene el perfil `demo`; el emisor MQTT corre en su propio proyecto (host o Docker).

## Evidencia

- `apps/api/prisma/dataset.ts`: parser y desplazamiento del CSV.
- `apps/api/prisma/seed.ts`: seed desde el dataset versionado.
- `apps/api/prisma/fixtures/dense-24h.ts`: remuestreo a 5 s.
- `docker-compose.yml` y `apps/api/Dockerfile`: sin simulador; incluyen `data/sample/`.
- `pnpm -r test`: 48/48.
- `pnpm db:seed`: 20 736 lecturas y 16 alertas.
- `../ciberlab-simulator`: 30 pruebas, simulador MQTT, panel, bridge y `npm run dataset:7d`.
