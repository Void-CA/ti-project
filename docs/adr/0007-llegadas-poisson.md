# ADR-0007 · Ocupación por llegadas Poisson

- **Estado:** aceptado
- **Fecha:** 2026-12-06
- **Contexto:** la ocupación se generaba con un perfil diario determinista y ruido independiente por puesto.
- **Nota:** desde el 2026-12-06 el modelo y el emisor viven en `../ciberlab-simulator`; este ADR documenta la decisión del modelo, no la ubicación del código. Ver [ADR-0008](0008-desacoplar-emisor.md).

## Problema

El modelo anterior calculaba la ocupación total con un perfil suave y luego derivaba cada puesto con:

```text
ocupacion(P0x) = total * peso(P0x) + ruido_independiente(P0x)
```

Ese ruido y el redondeo hacían que la suma de los cuatro puestos no coincidiera con el total. En el dataset anterior, por ejemplo, el 2026-11-26 a las 10:45 los puestos sumaban `7 + 5 + 6 + 5 = 23` aunque el perfil total estaba topado en 20; había 43 muestras con suma mayor a 20. Como el motor de alertas calcula el aforo sumando P01–P04, el artefacto podía producir `OCC_CAPACITY` falsos.

Además, una ocupación sorteada muestra a muestra no representa llegadas: la gente no aparece y desaparece cada 5 minutos. El perfil era plausible para el dashboard, pero no explicaba la dinámica del aforo.

## Decisión

Modelar **llegadas** de estudiantes con un proceso Poisson no homogéneo y derivar la ocupación:

1. `λ(t) = occupancyBaseFor(t) / E[S]`, con el perfil diario existente como media objetivo y `E[S]` la permanencia media.
2. Por cada bloque de 15 min: `N_b ~ Poisson(λ(t) · 0.25 h)`.
3. Cada llegada recibe una hora uniforme dentro del bloque y una permanencia lognormal con mediana 90 min, `σ = 0.4`, acotada a 20–240 min y al cierre del laboratorio.
4. El puesto se asigna al de menor carga activa, con pesos P01 0.29, P02 0.27, P03 0.24 y P04 0.20.
5. La ocupación en un instante es el número de llegadas activas; `P01 + P02 + P03 + P04 = total` por construcción.
6. La semilla se deriva del día local (`hashString('occupancy:YYYY-MM-DD')`), así que el histórico y el vivo usan el mismo track determinista.
7. El aforo se maneja con desbordamiento suave: no se rechazan llegadas. El escenario `overcrowd` fuerza un total de 23 personas, con el excedente en P01/P02, para demostrar `OCC_CAPACITY` en vivo.

Con `λ` constante, el modelo se aproxima a un sistema **M/G/∞**: la ocupación en un instante es `Poisson(λ · E[S])`. Con `λ(t)`, la media es una convolución con la supervivencia de la permanencia; por eso el proceso suaviza los picos del perfil.

Parámetros calibrados: `arrivalScale = 0.85`, tope suave de 6 personas por puesto, caché de 64 días.

## Alternativas descartadas

1. **Sortear `Poisson(λ)` en cada muestra de 5 min.** La marginal sería correcta, pero las muestras quedarían incorrelacionadas: saltos de ocupación sin persistencia y una regla de 3 lecturas consecutivas sin sentido.
2. **Repartir el total de forma determinista (multinomial).** Arregla la suma con ~40 líneas, pero no aporta dinámica de llegadas ni una justificación de aforo; se descartó como solución principal, aunque queda como parche de bajo riesgo.
3. **Sistema de capacidad finita M/M/c/c.** Rechazaría llegadas al llenar el aforo, de modo que `OCC_CAPACITY` nunca se dispararía sin bajar el umbral o el aforo. Se prefirió desbordamiento suave y un escenario explícito.
4. **Mantener el perfil con ruido independiente.** Es el statu quo, pero conserva la suma incoherente y los falsos positivos de capacidad.

## Consecuencias

- La suma de puestos coincide con el total en todas las muestras de operación normal. Las únicas excepciones son los escenarios que inyectan ocupación fuera de horario (`after-hours`) o el desbordamiento de `overcrowd`.
- El aforo se vuelve una consecuencia de la dinámica: en el histórico de 7 días hay 14 muestras sobre capacidad y 2 series de 3 lecturas consecutivas, suficientes para que `OCC_CAPACITY` sea observable sin saturar el centro de alertas.
- La media de ocupación baja a 1,19 personas por puesto (antes 1,5) porque el proceso de llegadas suaviza los picos. El pico horario queda alrededor de 12 personas totales; el escenario `overcrowd` cubre la demostración de saturación.
- Temperatura y consumo dependen de la ocupación (`+0.035 °C/persona`, `+68 W/persona`), así que la línea base completa cambia: temperatura media 22,96 °C, consumo medio 1 182 W y energía 28,4 kWh/día. La Tabla 2 del informe debe regenerarse.
- La ocupación es más variable que el perfil anterior. Es el comportamiento esperado de un conteo Poisson y se mitiga con la ventana de 3 lecturas del motor de alertas.
- El determinismo se conserva: dos corridas del mismo día producen el mismo track. El proyecto externo cubre el modelo con pruebas de PRNG, muestra Poisson, perfiles y llegadas.

## Evidencia

- `../ciberlab-simulator/src/arrivals.test.ts`: 5 pruebas de normalización, PRNG/Poisson, perfil base, suma de puestos y límites.
- `../ciberlab-simulator/src/profiles.test.ts`: línea base, presets y generador histórico.
- `pnpm -r test`: 48/48 pruebas del repo principal (39 API + 9 web); `npm test` en `../ciberlab-simulator`: 30/30.
- `npm run dataset:7d` desde `../ciberlab-simulator`: 20 736 lecturas, 2 304 marcas; suma de puestos coherente salvo las 7 marcas del escenario `after-hours`.
- `docs/01-problema.md`: línea base regenerada.
