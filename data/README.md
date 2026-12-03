# Dataset card · CiberLab Vital

## Propósito

Dataset sintético para demostrar el flujo de captura, validación, almacenamiento, dashboard y alertas del Laboratorio de Cibernética Electrónica. No contiene datos personales.

## Generación

- Paquete: `packages/simulation`.
- Función: `generateHistoricalReadings`.
- Semilla: determinista a partir de la marca temporal y la ubicación.
- Periodo: desde la medianoche local de hace 7 días hasta el momento del seed.
- Intervalo: 5 minutos.
- Flujos: 9 (Z01/Z02 temperatura y humedad, P01–P04 ocupación, LAB consumo).
- Volumen: ~18–20 mil lecturas.

## Archivo versionado

`data/sample/history-7d.csv` contiene una ventana completa de 7 dias generada con el escenario
`mixed` y un ancla fija (`2026-12-01T05:55:00.000Z`), de modo que el archivo no cambia entre
ejecuciones. El seed en vivo sigue generando su propia ventana relativa al momento de ejecucion
para que el dashboard tenga datos del dia en curso.

Regenerar (requiere `pnpm build:packages`):

```
pnpm dataset:7d
```

Columnas: `ts,location,variable,value,unit`. 20 736 lecturas, timestamps en UTC.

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
| `mixed` | Todos los anteriores en el seed histórico |

Las ventanas estan en `data/anomaly_labels.csv` con offsets relativos al inicio.

## Calidad

- Unicidad por `(location, variable, timestamp)`.
- Validación de unidad y rango físico.
- Timestamps en UTC; la UI muestra hora local.
- Se documentan los supuestos y limitaciones en el informe.

## Limitaciones

- No reproduce el comportamiento real de un laboratorio.
- Los patrones son plausibles, no calibrados con mediciones.
- Los umbrales deben validarse con el responsable del laboratorio.
- No sirve para entrenar un modelo predictivo sin datos reales.

## Privacidad y licencia

Datos sintéticos, sin identificadores personales. Generados por el equipo para fines académicos. Uso libre con atribucion.
