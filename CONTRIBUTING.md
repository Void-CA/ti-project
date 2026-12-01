# Contributing

## Flujo de trabajo

1. Crea una rama corta desde `main`:
   - `feat/rf-04-dashboard`
   - `fix/alert-dedup`
   - `docs/adr-003-http`
   - `test/ac-05-rbac`
2. Haz commits pequenos con [Conventional Commits](https://www.conventionalcommits.org/):
   - `feat(api): validar unidad y rango fisico`
   - `fix(web): corregir estado vacio del histórico`
   - `docs(report): agregar matriz de trazabilidad`
3. Abre un PR con:
   - requisito o issue enlazado (`RF-03`, `AC-05`),
   - que cambio y por que,
   - evidencia (captura, log o prueba),
   - checklist de Definition of Done.
4. Requiere 1 aprobacion y CI verde. Se hace squash merge.

## Definition of Done

- [ ] Requisito o issue enlazado.
- [ ] `pnpm typecheck` y `pnpm test` pasan.
- [ ] Documentación o ADR actualizado si cambia una decisión.
- [ ] Sin secretos, credenciales ni datos personales en el diff.
- [ ] `docker compose config` valido (si se toco infraestructura).
- [ ] Evidencia capturada para el informe.

## Reglas para evitar conflictos

- `schema.prisma` y las migraciones las revisa la persona duena de datos.
- `packages/contracts` lo revisan backend y simulación.
- No editar `pnpm-lock.yaml` a mano.
- No commitear `.env`, dumps, videos ni `node_modules`.
- En la semana de entrega: **feature freeze** antes de la fase de informe/video.

## Estilo

- TypeScript estricto; evitar `any` sin justificacion.
- Fechas en ISO 8601; la base guarda UTC y la UI muestra hora local.
- Textos de interfaz en espanol; identificadores y commits en ingles.
- Formateo con `pnpm format`.

## Roles sugeridos

| Persona | Foco                                          |
| ------- | --------------------------------------------- |
| A       | Backend, Prisma, reglas, seguridad, backups   |
| B       | Frontend, UX, plano, visualizaciones          |
| C       | Simulación, QA, documentación, video y slides |
