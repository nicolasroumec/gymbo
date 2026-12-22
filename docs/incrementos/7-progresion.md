# Incremento 7: Progresión

Alcance y criterios: [especificación, incremento 7](../especificacion.md#7-progresión).
Rama: `feat/progression`.

- [x] **`feat: add double progression logic`**
  `lib/progression.ts` con un test por regla.
- [x] **`feat: show today's target in workout grid`**
  Objetivo de peso y reps por ejercicio; se acepta con un toque.
- [x] **`docs: close increment 7`**

👤 Pendiente: empezar una rutina con sesiones cargadas y ver el objetivo de cada ejercicio. Cuando se cumpla, tildar el criterio en la especificación y sacar "(falta probarlo con datos reales)" de la tabla Estado.

**Decidido en el camino:**
- Las reglas finas quedaron en la especificación, en Estadísticas y progresión.
- El objetivo se une a la grilla por orden de series que cuentan, no por número de serie: un calentamiento de más no lo corre.
- "Usar" pisa lo escrito en las series sin tildar. Si la vez anterior hubo menos series que hoy, las que sobran quedan vacías.
