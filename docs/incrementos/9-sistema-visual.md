# Incremento 9: Sistema visual

Alcance y criterios: [especificación, incremento 9](../especificacion.md#9-sistema-visual).
Diseño: [maqueta](../maqueta.html).
Rama: `feat/design-system`.

- [x] **`feat: add routine color`**
  Migración con el skill `migracion`, revisión con `revisor-seguridad`, `db push` con OK del usuario y tipos regenerados. `nextColor` en `lib/routines.ts`, con test. La exportación no cambia: ya lee todas las columnas.
- [x] **`feat: add color tokens and typography`**
  Variables en `index.css`, Archivo en `app/src/assets/` (Vite le pone hash y se puede cachear sin vencimiento) con su licencia y `woff2` en `globPatterns` de la PWA.
- [x] **`feat: add base UI components`**
  Íconos, panel sobre `<dialog>`, aviso con deshacer, selector segmentado y disco. Cada uno se crea con su primer uso real en una pantalla actual.
- [x] **`docs: close increment 9`**

**Decidido en el camino:**
- `routines.color` tiene default (`blue`): la versión publicada no conoce la columna y tiene que poder crear rutinas hasta el merge.
- La fuente es solo el subconjunto latino, que cubre español e inglés; otro alfabeto cae en la del sistema.
- Deshacer vuelve a insertar la fila borrada, con su mismo id. Por ahora solo en Registrar: los demás `confirm()` se reemplazan al rediseñar cada pantalla.
- El selector segmentado son radios nativos, y el panel, un `<dialog>` que se abre al montarse.
