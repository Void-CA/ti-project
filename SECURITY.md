# Security

## Alcance

CiberLab Vital es un prototipo academico con datos sinteticos. No debe usarse para monitorear personas reales ni como sistema de produccion sin una revisión de seguridad adicional.

## Controles implementados

- Contrasenas con Argon2id.
- Sesión JWT en cookie `HttpOnly`, `SameSite=Lax`; `Secure` configurable.
- RBAC: `ADMIN`, `COORDINATOR`, `VIEWER`.
- Rate limit en login (20 intentos / 15 minutos por IP).
- Validación de payload con Zod.
- Clave compartida para la ingesta (`x-ingest-key`).
- Auditoría de login, cambios de umbral, acknowledge/resolve y exportacion.
- Backups con `pg_dump -Fc` + checksum; restauracion documentada.
- Secretos fuera del repositorio (`.env` ignorado).

## Limitaciones conocidas del prototipo

- El rate limit es en memoria; con multiples instancias se requiere un store compartido.
- La ingesta usa HTTP en lugar de MQTT/TLS.
- No hay recuperación de contraseña ni MFA.
- Las credenciales de demo son publicas por diseno academico.

## Reporte de vulnerabilidades

Abre un issue privado o contacta al equipo. No publiques credenciales ni datos de la demo en issues publicos.
