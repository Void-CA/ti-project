# 05 · Seguridad, roles y respaldo

## Roles

| Rol           | Lectura | Alertas     | Exportar | Umbrales | Usuarios | Auditoría |
| ------------- | ------- | ----------- | -------- | -------- | -------- | --------- |
| `ADMIN`       | Si      | Si          | Si       | Si       | Consulta | Si        |
| `COORDINATOR` | Si      | Ack/resolve | Si       | No       | No       | No        |
| `VIEWER`      | Si      | No          | No       | No       | No       | No        |

La UI oculta acciones, pero la API es la autoridad final: `requireRole` valida el JWT y el rol en cada ruta sensible.

## Controles implementados

| Control                      | Implementación                                                        |
| ---------------------------- | --------------------------------------------------------------------- |
| Hash de contrasenas          | Argon2id (`@node-rs/argon2`)                                          |
| Sesión                       | JWT firmado, cookie `HttpOnly`, `SameSite=Lax`, `Secure` configurable |
| Autorización                 | `preHandler` por rol en rutas de escritura                            |
| Rate limit                   | 20 intentos de login por IP cada 15 min                               |
| Validación                   | Zod + unidades + rangos físicos + timestamp                           |
| Autenticación de dispositivo | Header `x-ingest-key` comparado con `timingSafeEqual`                 |
| Auditoría                    | Login, login fallido, ack/resolve, umbral, export, seed               |
| Secretos                     | `.env` ignorado; `.env.example` sin valores reales                    |
| Backup                       | `pg_dump -Fc` + checksum SHA-256                                      |
| Restore                      | Script a base separada + conteos de verificación                      |

## Matriz de riesgos

| Riesgo                              | Prob. | Impacto | Control                                                  |
| ----------------------------------- | ----- | ------- | -------------------------------------------------------- |
| Alerta duplicada por reintentos     | Media | Bajo    | `UNIQUE(location, variable, ts)` + dedupe por regla      |
| Alerta inundando al usuario         | Media | Medio   | 3 lecturas consecutivas + auto-resolución                |
| Sensor simulado con valor imposible | Media | Medio   | Validación fisica y registro en `IngestError`            |
| Acceso no autorizado a umbrales     | Baja  | Alto    | RBAC + 403 + auditoría                                   |
| Fuga de credenciales                | Baja  | Alto    | `.env` ignorado; revisión manual; rotación propuesta     |
| Perdida de base                     | Baja  | Alto    | Backup manual documentado + restore probado              |
| Demo sin internet                   | Media | Bajo    | Todo local, sin dependencias cloud                       |
| Sesión insegura en HTTP             | Media | Medio   | `COOKIE_SECURE=false` solo en local; HTTPS en produccion |

## Respaldo y restauracion

### Crear backup

```bash
pnpm backup
# backups/ciberlab_YYYYMMDD_HHMMSS.dump
# backups/ciberlab_YYYYMMDD_HHMMSS.dump.sha256
```

### Restaurar y verificar

```bash
pnpm restore backups/ciberlab_YYYYMMDD_HHMMSS.dump
```

El script restaura en `ciberlab_restore` y muestra conteos de `Location`, `Reading` y `Alert`. Registrar la salida como evidencia.

### Objetivos

- **RPO:** 24 h (backup diario manual en el prototipo).
- **RTO:** < 10 min en una maquina con Docker.
- **Retencion:** 7 diarios + 4 semanales (propuesta para produccion).

## Privacidad

- La ocupación es un conteo agregado por puesto; no se identifican personas.
- No se usan camaras, biometria ni datos académicos.
- Los usuarios de demo usan correos ficticios `@ciberlab.local`.
- En un piloto real se debe aplicar la ley de protección de datos del pais y un aviso de privacidad.

## Limitaciones

- Rate limit en memoria (una instancia).
- Sin MFA ni recuperación de contraseña.
- Sin TLS local; en produccion se debe terminar TLS en un proxy inverso.
- La clave de ingesta se comparte por variable de entorno; en produccion se recomienda rotacion y un secreto por dispositivo.
