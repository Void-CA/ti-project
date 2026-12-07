# Guia del informe técnico (Word + APA 7)

## Formato

- Documento Word (`.docx`) y exportacion PDF.
- 15–25 páginas sin anexos.
- Portada con datos del equipo, asignatura y fecha.
- Resumen de 150–200 palabras + 4–6 palabras clave.
- Citas y referencias en APA 7; figuras y tablas numeradas y citadas en el texto.
- Declaracion de uso de IA antes de las referencias o en la sección de etica.

## Presupuesto de páginas sugerido

| Sección | Páginas |
|---|---|
| Portada y resumen | 1–2 |
| 1. Problema y contexto | 3 |
| 2. Marco técnico | 3 |
| 3. Requisitos | 3 |
| 4. Arquitectura | 4 |
| 5. Implementación | 3 |
| 6. Pruebas y resultados | 3 |
| 7. Impacto y sostenibilidad | 2 |
| 8. Conclusiones | 1–2 |
| Referencias | 1 |

## Figuras y tablas minimas

| # | Figura | Fuente |
|---|---|---|
| 1 | Plano esquematico del laboratorio | `FloorPlan.tsx` / captura |
| 2 | Arquitectura por capas | `docs/03-arquitectura.md` |
| 3 | Flujo de una lectura | Secuencia propia |
| 4 | Modelo entidad-relacion | `docs/04-datos.md` |
| 5 | Dashboard de resumen | captura |
| 6 | Plano vivo | captura |
| 7 | Centro de alertas y runbook | captura |
| 8 | Histórico y exportacion | captura |
| 9 | Evidencia de RBAC (403 viewer) | captura |
| 10 | Resultados de pruebas / métricas | tabla |

Tablas: variables y umbrales, RF/RNF, matriz de riesgos, casos de prueba, costos, comparacion de decisiones.

## Estructura de archivos

```text
docs/08-informe/
├── Plantilla_Informe_APA7.docx   # plantilla editable con estructura y placeholders
├── Informe_Tecnico.docx          # documento final (renombrar la plantilla)
├── figuras/                      # PNG/SVG numerados
└── README.md                     # esta guía
```

La plantilla incluye portada, resumen, secciones 1–8, referencias y anexos con formato APA 7 (Times New Roman 12, doble espacio, márgenes de 1 pulgada, número de página). Reemplazar los textos entre corchetes y las tablas de ejemplo.

Guardar una copia del PDF en `deliverables/01_Informe_Tecnico.pdf`.

## Declaracion de uso de IA (modelo)

> El equipo utilizo herramientas de IA generativa para ideacion, scaffolding, revisión de código y apoyo de redaccion. Todas las decisiones tecnicas, resultados, pruebas y afirmaciones fueron verificados por los integrantes. Las fuentes se citan en APA 7 y el contenido final es responsabilidad del equipo.

> **Nota de actualización (2026-12-06).** El simulador salió del repo: el modelo de ocupación y el emisor viven en `../ciberlab-simulator`, y el seed carga el dataset versionado. La Tabla 2, la descripción de la captura, el conteo de pruebas y las figuras con ocupación deben regenerarse antes de la entrega. La línea base vigente está en `docs/01-problema.md` y el detalle del modelo en `docs/adr/0007-llegadas-poisson.md`.

Ajustar segun las herramientas realmente usadas y las normas del profesor.

## Referencias

Usar `docs/referencias.md` como base y verificar cada entrada. Mínimo 8; se recomienda 10–12. Mezclar normas, artículos y documentación oficial.

## Checklist antes de entregar

- [ ] 15–25 páginas sin anexos.
- [ ] Resumen de 150–200 palabras y palabras clave.
- [ ] 8+ referencias APA 7 citadas en el texto.
- [ ] Figuras y tablas numeradas y mencionadas.
- [ ] Declaracion de IA.
- [ ] Sección de privacidad y datos personales.
- [ ] Matriz de riesgos y controles.
- [ ] Plan de pruebas con resultados reales.
- [ ] Conclusiones con limitaciones y trabajo futuro.
- [ ] PDF exportado y revisado.
- [ ] Archivo `.docx` y `.pdf` en `deliverables/`.
