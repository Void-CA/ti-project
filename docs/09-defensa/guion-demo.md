# Guion de demo (5 minutos)

## Antes de empezar

```bash
# Terminal 1
docker compose up -d db
pnpm dev

# Terminal 2
pnpm sim
```

Verificar:

- <http://localhost:5173> responde.
- Login `coordinador@ciberlab.local` / `Coord123!`.
- Hay datos y alertas historicas.
- El video de respaldo esta listo.

## Guion

### 0:00 — Contexto (30 s)

"El Laboratorio de Cibernética Electrónica no tiene histórico de temperatura, humedad, ocupación ni consumo. CiberLab Vital convierte esas cuatro variables en una vista operativa con alertas y evidencia."

### 0:30 — Login y resumen (40 s)

- Login como coordinador.
- Mostrar las 4 tarjetas: temperatura, humedad, ocupación y consumo.
- Señalar la tendencia de 24 h, el mínimo/máximo y las alertas activas.
- Mencionar que el dashboard consulta cada 5 s.

### 1:10 — Plano vivo (30 s)

- Abrir **Plano vivo**.
- Seleccionar Z01 y Z02.
- Explicar el plano esquemático y el significado de los colores.
- Mencionar que el mismo SVG se reutiliza en el informe.

### 1:40 — Alerta de temperatura (60 s)

```bash
pnpm sim:heatwave
```

- Esperar 3 lecturas (15 s con intervalo de 5 s).
- Mostrar la alerta `TEMP_OUT` en el resumen o en Alertas.
- Abrir el runbook.
- Reconocer la alerta con una nota.
- Mostrar la auditoría en Administración (si el usuario es admin) o explicar que queda registrada.

### 2:40 — Alerta de consumo (30 s)

```bash
pnpm sim:power
```

- Mostrar `POWER_HIGH`.
- Señalar el valor, el umbral y la recomendación.

### 3:00 — Ocupación fuera de horario (20 s)

- Abrir **Alertas**.
- Mostrar la alerta histórica `OCC_SCHEDULE` de P02 a las 22:30.
- Explicar que el horario es un supuesto configurable y que la regla usa 3 lecturas consecutivas.

### 3:20 — Histórico y exportación (40 s)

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
- Limitaciones: datos simulados, reglas, sin ML; MQTT existe como adaptador externo opcional, sin TLS.
- Trabajo futuro: sensores físicos, MQTT nativo/TLS, anomalías, notificaciones.

## Si algo falla

1. No reiniciar todo: usar la pestaña ya cargada.
2. Si el simulador no responde, ejecutar `pnpm sim --once` o usar los datos historicos.
3. Si la API falla, mostrar el video de respaldo.
4. Si una alerta no aparece, explicar la regla de 3 lecturas y mostrar una alerta historica equivalente.

## Reparto sugerido

- **A:** arquitectura, backend, datos y seguridad.
- **B:** dashboard, plano y demo en vivo.
- **C:** problema, pruebas, impacto y cierre.

Todos deben poder responder por el flujo completo.
