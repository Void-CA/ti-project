# Guion de demo (5 minutos)

## Antes de empezar

```bash
# Terminal 1
docker compose up -d db
pnpm dev

# Terminal 2: proyecto externo
cd ../ciberlab-simulator
docker compose up -d mosquitto
cp .env.example .env
cp .env.bridge.example .env.bridge
npm ci
npm run build

# Terminal 3: simulador MQTT
node dist/simulator.js

# Terminal 4: bridge MQTT -> API
node dist/bridge.js

# Terminal 5: panel de control
node dist/panel/server.js
```

Verificar:

- <http://localhost:5173> responde.
- Panel: <http://localhost:4100> responde.
- Login `coordinador@ciberlab.local` / `Coord123!`.
- Hay datos y alertas historicas.
- El video de respaldo esta listo.

## Guion

### 0:00 — Contexto (30 s)

"El Laboratorio de Cibernética Electrónica no tiene histórico de temperatura, humedad, ocupación ni consumo. CiberLab Vital convierte esas cuatro variables en una vista operativa con alertas y evidencia."

### 0:30 — Login y resumen (30 s)

- Login como coordinador.
- Mostrar las 4 tarjetas: temperatura, humedad, ocupación y consumo.
- Señalar la tendencia de 24 h, el mínimo/máximo y las alertas activas.
- Mencionar que el Resumen consulta cada 5 s.

### 1:00 — Monitoreo en vivo (30 s)

- Abrir **En vivo**.
- Mostrar los 9 flujos con su edad ("hace 5 s") y el feed de llegada.
- Señalar la ventana cruda de 5 min: no usa el rollup de 15 min, por eso sí se mueve.
- Explicar que la API consulta cada 2 s y que un flujo caído se queda visible con "sin datos".
- (Opcional) Detener el emisor y mostrar cómo envejecen los flujos; reiniciarlo.

### 1:15 — Distribución de llegadas (20 s)

- Abrir el panel <http://localhost:4100>.
- En **01 · Distribución de llegadas**, elegir **Llegadas Poisson**.
- Dejar intensidad `0.85` y permanencia `90 min`.
- Aplicar y mostrar cómo cambian las cuatro señales de ocupación (P01–P04).
- Explicar que la suma de puestos es coherente y que la ocupación total alimenta temperatura y consumo.

### 1:35 — Plano vivo (25 s)

- Abrir **Plano vivo**.
- Seleccionar Z01 y Z02.
- Explicar el plano esquemático y el significado de los colores.
- Mencionar que el mismo SVG se reutiliza en el informe.

### 2:00 — Alerta de temperatura (50 s)

- En el panel, **02 · Escenarios de prueba** → **Ola de calor**.
- Esperar 3 lecturas (15 s con intervalo de 5 s).
- Mostrar la alerta `TEMP_OUT` en el resumen o en Alertas.
- Abrir el runbook.
- Reconocer la alerta con una nota.
- Mostrar la auditoría en Administración (si el usuario es admin) o explicar que queda registrada.

### 2:50 — Alerta de consumo (25 s)

- En el panel, **02 · Escenarios** → **Pico de consumo**.
- Mostrar `POWER_HIGH`.
- Señalar el valor, el umbral y la recomendación.

### 3:15 — Ocupación fuera de horario y aforo (15 s)

- Abrir **Alertas**.
- Mostrar la alerta histórica `OCC_SCHEDULE` de P02 a las 22:30.
- Explicar que el horario es un supuesto configurable y que la regla usa 3 lecturas consecutivas.
- Si hay tiempo, en el panel **02 · Escenarios** → **Aforo excedido** y mostrar `OCC_CAPACITY` con el aforo de 20.

### 3:30 — Histórico y exportación (30 s)

- Abrir **Histórico**.
- Elegir 7 días y temperatura.
- Mostrar min/max/promedio y la serie.
- Exportar CSV.
- Mencionar que el dataset tiene ~20 mil lecturas y que el seed es reproducible.

### 4:00 — Seguridad y roles (20 s)

- Cerrar sesión e iniciar como `viewer@ciberlab.local` / `Viewer123!`.
- Mostrar que no aparece Administración y que las acciones están bloqueadas.
- Mencionar RBAC, Argon2id, cookie HttpOnly y auditoría.

### 4:20 — Cierre (30 s)

- Reproducibilidad: `docker compose up --build`.
- Pruebas: `pnpm test`, `pnpm smoke`.
- Limitaciones: datos simulados, reglas, sin ML; el emisor MQTT es externo y no incluye TLS.
- Trabajo futuro: sensores físicos, MQTT nativo/TLS, anomalías, notificaciones.

## Si algo falla

1. No reiniciar todo: usar la pestaña ya cargada.
2. Si el emisor no responde, revisar `simulator-mqtt` y el bridge; o usar los datos historicos del seed.
3. Si la API falla, mostrar el video de respaldo.
4. Si una alerta no aparece, explicar la regla de 3 lecturas y mostrar una alerta historica equivalente.

## Reparto sugerido

- **A:** arquitectura, backend, datos y seguridad.
- **B:** dashboard, plano y demo en vivo.
- **C:** problema, pruebas, impacto y cierre.

Todos deben poder responder por el flujo completo.
