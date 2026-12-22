# Incremento 8: PWA y pulido

Alcance y criterios: [especificación, incremento 8](../especificacion.md#8-pwa-y-pulido).
Rama: `feat/pwa`.

- [x] **`build: add PWA support`**
  `vite-plugin-pwa`: ícono, nombre Gymbo, pantalla completa, caché de la app (no de los datos).
- [x] **`feat: add JSON and CSV export logic`**
  `lib/export.ts` y test. Lectura paginada de a 1000 filas; si falla una tabla, no hay respaldo.
- [x] **`feat: add export page and set notes`**
  Exportar: un JSON con todas las tablas; CSV de una tabla a elección, con `;` y coma decimal.
  Nota por serie (`workout_sets.notes`) debajo de la grilla, con un botón por ejercicio.
- [x] **`docs: add portfolio README and close increment 8`**
  Capturas con datos inventados (Supabase simulado), decisiones técnicas y cierre.

👤 Pendiente: instalar la app en el teléfono y descargar un respaldo. Cuando se cumpla, tildar el criterio en la especificación y sacar "(falta instalarla y bajar un respaldo)" de la tabla Estado.

**Decidido en el camino:**
- La versión nueva se aplica al volver a abrir la app, sin recargar en medio de una sesión.
- Sin señal la app abre, pero no muestra datos de Supabase: no se guardan en caché.
- Restaurar un respaldo desde la app queda afuera.
- El CSV suma columnas legibles (fecha, ejercicio, rutina) al lado de los ids. Ninguna exportación lleva `user_id`.
