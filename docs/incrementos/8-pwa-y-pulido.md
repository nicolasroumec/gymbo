# Incremento 8: PWA y pulido

Alcance y criterios: [especificación, incremento 8](../especificacion.md#8-pwa-y-pulido).
Rama: `feat/pwa`.

- [x] **`build: add PWA support`**
  `vite-plugin-pwa`: ícono, nombre Gymbo, pantalla completa, caché de la app (no de los datos).
- [ ] **`feat: add JSON and CSV export logic`**
  `lib/export.ts` y test. Lectura paginada de a 1000 filas.
- [ ] **`feat: add export page`**
  Un JSON con todas las tablas; CSV de una tabla a elección, con `;` y coma decimal.
- [ ] **`feat: add set notes`**
  Nota por serie (`workout_sets.notes`) debajo de la grilla, con un botón por ejercicio.
- [ ] **`docs: add portfolio README`**
  Capturas con datos inventados (Supabase local) y decisiones técnicas.
- [ ] **`docs: close increment 8`**

👤 Antes del cierre: instalar la app en el teléfono y descargar un respaldo.

**Decidido en el camino:**
- La versión nueva se aplica al volver a abrir la app, sin recargar en medio de una sesión.
- Sin señal la app abre, pero no muestra datos de Supabase: no se guardan en caché.
- Restaurar un respaldo desde la app queda afuera.
