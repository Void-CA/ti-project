# 10 · Rendimiento del resumen

Este documento registra como se midio el costo de `GET /api/summary`, que implementaciones se compararon y por que se eligio la que se eligio. La decision esta resumida en [ADR-0005](adr/0005-agregacion-resumen.md).

## La pregunta

El benchmark original del proyecto reportaba **p95 50,4 ms** para `/api/summary` y lo daba por bueno. La pregunta de este trabajo fue si ese numero representaba el sistema en operacion.

No lo representaba. El benchmark corria sobre la base sembrada, con lecturas cada **5 minutos**, lo que deja ~2.600 filas dentro de la ventana de 24 h. En operacion el emisor externo emite cada **5 segundos**, que son ~159.000 filas en la misma ventana. El numero era real, pero medía otro escenario.

## Metodología

- **Dataset.** El fixture denso se construye remuestreando el dataset versionado `data/sample/history-7d.csv` a cadencia de 5 s (9 flujos: 2 zonas con temperatura y humedad, 4 puestos con ocupacion y 1 medidor con consumo). Resultado: 156.060 filas generadas (153.459 insertadas; el resto duplica timestamps del seed).
- **Nota de vigencia.** La medición original se hizo con el generador dentro del repo. Ahora el repo solo consume el CSV y el emisor vive en `../ciberlab-simulator`; el número de filas y el esquema son equivalentes, por lo que las conclusiones de rendimiento siguen aplicando.
- **Ventana congelada.** Como el endpoint calcula `since = now - 24h`, dos procesos distintos ven ventanas distintas y el bucket de borde cambia. Para comparar implementaciones se congela el reloj y todas trabajan sobre exactamente las mismas filas.
- **Protocolo.** Calentamiento descartado, 5 corridas de 25 peticiones secuenciales, 125 muestras por variante, misma maquina y misma base para todas. Percentiles por rango mas cercano sobre la muestra ordenada.
- **Lo que se mide además de la latencia.** Cuantas filas llegan a Node. Es la metrica que explica los resultados: dos implementaciones pueden tardar distinto con los mismos datos.

## Diagnóstico: no era la base de datos

| Camino                                                     | Tiempo       |
| ---------------------------------------------------------- | ------------ |
| PostgreSQL ejecutando la consulta original (con el join)   | **68,6 ms**  |
| `prisma.reading.findMany({ include: { location: true } })` | **3.059 ms** |
| `prisma.reading.findMany` con 4 columnas escalares         | 793 ms       |
| `prisma.$queryRaw` con 4 columnas                          | 262 ms       |
| `prisma.reading.count`                                     | 31 ms        |

La base resuelve el trabajo en 68,6 ms y el endpoint tarda 2.832 ms: **el 97,7 % del tiempo no era SQL**. Era la materializacion de objetos por fila en Node mas un agregado en JavaScript que recorria el mismo array decenas de veces.

## Resultados: lectura

Ventana congelada con ~159.000 filas crudas, 125 muestras por variante.

| Implementación                                    | Filas materializadas en Node | p50        | p95        | p99         | Mejora p50 |
| ------------------------------------------------- | ---------------------------- | ---------- | ---------- | ----------- | ---------- |
| Baseline original                                 | 159.192                      | 2.832 ms   | 3.125 ms   | 3.395 ms    | 1x         |
| A · Proyección mínima y un solo recorrido         | 159.192                      | 769 ms     | 858 ms     | 872 ms      | 3,7x       |
| B · Agregación en SQL (`date_bin` + `GROUP BY`)   | 17.462                       | 118 ms     | 147 ms     | 159 ms      | 24x        |
| C · Rollup de 15 min, energía aún cruda           | 18.021                       | 43,7 ms    | 48,5 ms    | 49,6 ms     | 65x        |
| **C · Rollup de 15 min + `internalWh` (elegida)** | **997**                      | **6,8 ms** | **8,6 ms** | **10,0 ms** | **416x**   |

Las tres estrategias **no se apilan, se sustituyen**: cada una elimina el terreno donde se paraba la anterior. A optimiza el recorrido sobre las 159.000 filas; B hace que esas filas nunca lleguen a Node, con lo cual el recorrido de A deja de existir; C evita ademas el escaneo de agregación en SQL, con lo cual el trabajo de B deja de existir. Por eso los factores no se multiplican.

El último escalon merece explicacion aparte: C sin `internalWh` tardaba 43,7 ms porque **el 98 % de ese tiempo era la lectura cruda de POWER** para la integral trapezoidal de `kwhToday`. Un rollup de 15 minutos no puede reconstruir esa integral, porque no guarda la forma intra-bucket. Guardar `internalWh` por bucket, junto con `first`/`last` y sus timestamps, permite componerla como `sum(internalWh)` mas los segmentos entre buckets contiguos, de forma exacta y sin leer filas crudas.

## Resultados: escritura

`POST /api/ingest` con lotes de 9 lecturas, 60 lotes.

|                             | p50     | p95     | p99     |
| --------------------------- | ------- | ------- | ------- |
| Baseline                    | 34,3 ms | 36,5 ms | 36,8 ms |
| Con mantenimiento de rollup | 39,5 ms | 43,1 ms | 44,2 ms |

**+15,2 % en p50 y +18 % en p95.** El mantenimiento recalcula los buckets afectados desde la tabla cruda en una sola sentencia por lote; no incrementa contadores justamente para que un reintento del emisor no duplique valores.

## El caché, medido en serio

Se implemento un cache-aside con Redis sobre dos implementaciones distintas para medir el costo de un acierto y de un fallo.

|               | Acierto (HIT) | Fallo (MISS) | Filas en el fallo |
| ------------- | ------------- | ------------ | ----------------- |
| Redis sobre A | 3,4 ms        | 748 ms       | 159.192           |
| Redis sobre C | 2,0 ms        | 45,2 ms      | 18.100            |

Dos conclusiones que solo aparecen midiendo:

1. **El caché no abarata el fallo.** 748 ms frente a 769 ms de A sin caché: el `SET` es gratis porque el costo esta en otro lugar. Lo que hace es amortizar entre clientes concurrentes.
2. **El acierto oculta el problema detras de la metrica.** Un p50 de 3,4 ms con un fallo de 748 ms describe un sistema cuyo percentil depende enteramente de la tasa de acierto.

Y la tasa de acierto no depende del codigo, sino de la relacion entre el TTL y el intervalo de poll. Medido con un cliente real consultando cada 5 segundos:

| TTL  | Tasa de acierto | Media   | Frescura del dato |
| ---- | --------------- | ------- | ----------------- |
| 6 s  | 50 %            | 26,3 ms | hasta 6 s         |
| 30 s | 80 %            | 13,3 ms | hasta 30 s        |
| 60 s | 90 %            | 8,5 ms  | hasta 60 s        |

Para N clientes, la tasa se aproxima a `1 - poll / (TTL · N)`. Es decir: un caché amortiza entre clientes pero obliga a elegir entre latencia y frescura, y en un panel que muestra condiciones actuales la frescura es un requisito, no un detalle. Con TTL igual al intervalo de poll, un solo cliente casi nunca acierta.

Por eso el cache quedo fuera: el rollup baja el piso de forma incondicional y sin ventana de obsolescencia, y deja el cache como una palanca futura solo si el numero de clientes concurrentes lo justifica.

## Divergencia aceptada

La implementacion con rollup **no es identica byte a byte** a la anterior. Difieren **6 de 396 puntos de serie**, todos de humedad, y el delta maximo es **0,1** (un empate de redondeo: `58,95` puede redondear a `58,9` o a `59` segun el orden de suma en punto flotante). Como consecuencia tambien difiere `variables.HUMIDITY.avg24h`.

Se verifico campo por campo que `energy` (`kwhToday`, `costToday`), `locations`, `lastReadingAt`, `activeAlerts`, `thresholds`, `current`, `status`, `trend`, `min24h` y `max24h` son **identicos**.

La igualdad exacta entre dos motores de agregacion no es alcanzable en general: el orden de suma en punto flotante cambia el desempate en los bordes de redondeo. Cualquier afirmacion de equivalencia byte a byte entre implementaciones de agregacion supone un orden de suma identico, que aqui no existe. El criterio honesto es "sin diferencia funcional y delta acotado por la cantidad de decimales reportados", y eso es lo que se verifica.

## Amenazas a la validez

- **Un solo cliente.** Todas las mediciones son secuenciales. No se midio concurrencia, contencion de pool ni comportamiento bajo carga sostenida.
- **Una sola maquina.** PostgreSQL local en Docker sobre el mismo equipo que ejecuta la API; los tiempos absolutos no son extrapolables a otra infraestructura. Las comparaciones relativas entre variantes si son consistentes.
- **Dataset sintetico.** La distribucion de valores viene del dataset versionado generado por `../ciberlab-simulator`. Un dataset real con huecos o rachas atipicas cambiaria el tamaño de los buckets.
- **Un solo POWER.** `internalWh` es exacto mientras una unica ubicacion reporte consumo; el fixture lo comprueba y falla si aparece una segunda.
- **El rollup es derivado.** Su frescura depende de `recomputeBuckets` o de `pnpm perf:rollup-rebuild`. Escrituras fuera del camino de ingesta producen respuestas desactualizadas sin aviso.

## Reproducción

```bash
# 1. Entorno y base
cp .env.example .env
pnpm install
make setup

# 2. Fixture denso: 24 h a cadencia de 5 s (~155.000 lecturas)
pnpm perf:fixture

# 3. Rollup derivado
pnpm perf:rollup-rebuild

# 4. Integridad del rollup contra SQL crudo
pnpm perf:verify-rollup

# 5. Lectura y escritura
pnpm perf:bench                         # GET /api/summary
pnpm perf:rollup-write                  # costo del mantenimiento

# Limpieza del fixture
pnpm --filter @ciberlab/api prisma:fixture:dense --cleanup
```

`scripts/perf/equivalence.mjs` permite capturar el payload de `/api/summary` antes de un cambio y compararlo despues, para verificar que un refactor no altera el contrato.

Los scripts de `/api/summary` e ingesta tambien aceptan `BENCH_RUNS`, `BENCH_REQUESTS`, `BENCH_WARMUP`, `BENCH_BATCHES` e `API_URL` por entorno.
