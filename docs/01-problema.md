# 01 · Problema y contexto

## Escenario

**Laboratorio de Cibernética Electrónica de ULSA (simulación).** El laboratorio dispone de puestos de trabajo y equipos electronicos, pero no cuenta con un registro histórico de temperatura, humedad, ocupación y consumo eléctrico. Esa ausencia impide:

- prevenir condiciones ambientales inadecuadas para equipos y personas;
- detectar consumo anomalo o equipos encendidos fuera de horario;
- justificar mantenimiento, mejoras de infraestructura o decisiones de eficiencia energetica.

## Usuario objetivo

**Responsable del laboratorio / coordinador de mantenimiento.** Necesita una vista operativa, alertas accionables y evidencia historica para tomar decisiones y justificarlas.

## Variables monitoreadas

| Variable          | Unidad   | Rango / regla                            | Fuente simulada     |
| ----------------- | -------- | ---------------------------------------- | ------------------- |
| Temperatura       | °C       | 18–28 °C                                 | Zona 01 y Zona 02   |
| Humedad relativa  | %        | 40–70 %                                  | Zona 01 y Zona 02   |
| Ocupación         | personas | fuera de horario / aforo 20              | Puestos P01–P04     |
| Consumo eléctrico | W / kWh  | umbral configurable (3500 W por defecto) | Medidor general LAB |

## Horario autorizado (supuesto)

| Día             | Apertura | Cierre | Aforo |
| --------------- | -------- | ------ | ----- |
| Lunes a viernes | 07:00    | 21:00  | 20    |
| Sábado          | 08:00    | 12:00  | 10    |
| Domingo         | cerrado  | —      | —     |

> Validar este horario con el responsable real del laboratorio antes de la defensa. Es un supuesto documentado, no un dato medido.

## Plano esquematico

El repositorio incluye un plano **disenado para la simulación**, no un levantamiento arquitectonico:

- **Zona 01:** electrónica e instrumentacion.
- **Zona 02:** computo, redes y rack.
- **Puestos P01–P04:** bancos de trabajo.
- **LAB:** medidor general de consumo.
- **Acceso:** puerta inferior izquierda.

El mismo plano se reutiliza en el dashboard y en el informe. La fuente editable es `apps/web/src/components/FloorPlan.tsx` (SVG en React).

## Supuestos y restricciones

1. Todos los datos son sintéticos y documentados; no se usan personas reales.
2. La ocupación se representa como conteo agregado, generado por llegadas Poisson y sin identificación individual ni camaras.
3. La frecuencia de demostración es de 60 s o menos; el histórico se genera cada 5 min para mantener el volumen manejable.
4. El umbral de consumo debe justificarse con la línea base simulada y la tarifa electrica local.
5. La ingesta usa HTTP/REST en el MVP; MQTT se documenta como evolucion. Se incluye un adaptador MQTT externo opcional que reutiliza `/api/ingest` sin modificar la API.
6. La zona horaria de la simulación se configura con `TZ` (por defecto `America/Mexico_City`).
7. La ocupación se genera en el proyecto externo `../ciberlab-simulator` con llegadas Poisson no homogéneas, permanencia lognormal (mediana 90 min) y asignación al puesto menos cargado; este repo versiona el CSV resultante y el seed lo desplaza a la ventana actual.

## Línea base

La línea base se calculó sobre `data/sample/history-7d.csv` (20 736 lecturas, 7+ días) y se registra en la Tabla 2 del informe:

- Temperatura: media 22,96 °C; rango 20,7–31,8 °C; p95 24,6 °C.
- Humedad relativa: media 53,44 %; rango 34,1–77,5 %; p95 59,5 %.
- Ocupación: media 1,19 personas; rango 0–6; p95 5.
- Consumo: media 1 182 W; rango 272–3 235 W; p95 2 399 W.
- Energía: 28,4 kWh/día.

El máximo de temperatura (31,8 °C) y el de humedad (77,5 %) superan los umbrales de 28 °C y 70 %, lo que justifica las reglas. El consumo p95 queda por debajo de 3 500 W y se valida con el escenario `power-spike`. La media de ocupación es menor que el perfil base porque el proceso de llegadas suaviza los picos y evita saturar el aforo; el escenario `overcrowd` cubre la demostración de capacidad.
