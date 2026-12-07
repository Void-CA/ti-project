# Dataset card · CiberLab Vital

## Propósito

Dataset sintético para demostrar el flujo de captura, validación, almacenamiento, dashboard y alertas del Laboratorio de Cibernética Electrónica. No contiene datos personales.

## Generación

- Proyecto: `../ciberlab-simulator` (externo; no forma parte de este repo).
- Función: `generateHistoricalReadings`.
- Semilla: determinista por día local en el proyecto externo (`hashString('occupancy:YYYY-MM-DD')`).
- Periodo: 7 días completos con ancla fija.
- Intervalo: 5 minutos.
- Flujos: 9 (Z01/Z02 temperatura y humedad, P01–P04 ocupación, LAB consumo).
- Volumen: ~18–20 mil lecturas.

El repositorio principal **no genera datos**: versiona el CSV y el seed de la API lo carga, desplazando sus timestamps para que la última lectura caiga en la ventana actual.

## Archivo versionado

`data/sample/history-7d.csv` contiene una ventana completa de 7 dias generada con el escenario
`mixed` y un ancla fija (`2026-12-01T05:55:00.000Z`), de modo que el archivo no cambia entre
ejecuciones. El seed de la API lo carga y desplaza la ventana para que el dashboard tenga datos
del dia en curso.

Regenerar (desde el proyecto externo):

```
cd ../ciberlab-simulator
npm ci
npm run dataset:7d
```

El comando escribe en `../final/data/sample/history-7d.csv` por defecto; acepta `--out <ruta>`.

Columnas: `ts,location,variable,value,unit`. 20 736 lecturas, timestamps en UTC.

## Modelo de ocupación

La ocupación no se sortea muestra a muestra: se construye un track de llegadas por día local.

- `λ(t)` se deriva del perfil diario base como `ocupación esperada / permanencia media`.
- Las llegadas de cada bloque de 15 min son `Poisson(λ(t) · 15 min)`.
- Cada llegada permanece una lognormal con mediana 90 min y `σ = 0.4`, acotada a 20–240 min y al cierre del laboratorio.
- El puesto se asigna al de menor carga activa, con pesos P01 0.29 / P02 0.27 / P03 0.24 / P04 0.20.
- La ocupación en un instante es el número de llegadas activas; por eso `P01 + P02 + P03 + P04 = total`.

Este modelo hace que la suma de puestos sea coherente y que el aforo se comporte como una consecuencia de la dinámica, no como un ruido de redondeo. Vive en el proyecto externo `../ciberlab-simulator` y se aplicó al generar el CSV versionado; el repo principal solo consume las lecturas.

## Variables y unidades

| Variable | Unidad | Rango físico |
|---|---|---|
| Temperatura | °C | -10 a 60 |
| Humedad | % | 0 a 100 |
| Ocupación | personas | 0 a 80 |
| Consumo | W | 0 a 30,000 |

## Escenarios

| Escenario | Efecto |
|---|---|
| `heatwave` | +7 °C en Z01, -12 % HR, +450 W |
| `humidity` | +25 % HR en Z02 |
| `power-spike` | +2400 W en LAB durante 20 min |
| `after-hours` | 3 personas en P02 a las 22:30 |
| `overcrowd` | Fuerza un total de 23 personas (excedente en P01/P02) durante la demo en vivo; dispara `OCC_CAPACITY` |
| `mixed` | Los escenarios históricos anteriores; `overcrowd` es solo en vivo |

Las ventanas estan en `data/anomaly_labels.csv` con offsets relativos al inicio.

## Calidad

- Unicidad por `(location, variable, timestamp)`.
- Validación de unidad y rango físico.
- Timestamps en UTC; la UI muestra hora local.
- Se documentan los supuestos y limitaciones en el informe.

## Limitaciones

- No reproduce el comportamiento real de un laboratorio.
- Los patrones son plausibles, no calibrados con mediciones.
- El perfil de llegadas, la permanencia lognormal y la asignación de puestos son supuestos documentados.
- Los umbrales deben validarse con el responsable del laboratorio.
- No sirve para entrenar un modelo predictivo sin datos reales.

## Privacidad y licencia

Datos sintéticos, sin identificadores personales. Generados por el equipo para fines académicos. Uso libre con atribucion.
