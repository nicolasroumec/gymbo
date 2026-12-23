# Incremento 6: Estadísticas

Alcance y criterios: [especificación, incremento 6](../especificacion.md#6-estadísticas).
Rama: `feat/stats`.

- [x] **`feat: add strength stats calculations`**
  `lib/stats.ts`: 1RM Epley, volumen, peso máximo por sesión. Tests.
- [x] **`feat: add weekly sets by muscle group and monthly frequency`**
  Se suma a `lib/stats.ts`, con tests.
- [x] **`feat: add SVG line and bar charts`**
  `components/LineChart.tsx` y `components/BarChart.tsx`, sobre `ChartFrame.tsx` (eje y dato elegido). Escalas en `lib/chart.ts`, con tests.
- [x] **`feat: add exercise progress and records to stats page`**
  `StatsPage`: abre en el último ejercicio hecho y los últimos 12 meses. Récords de todo el historial.
- [x] **`feat: add monthly table and weekly volume by group`**
  Tabla de series por semana (últimas 4, por bloque y grupo), barras de volumen del grupo elegido y tabla mensual (12 meses).
- [x] **`feat: add rope, body weight and steps charts`**
  Soga = cualquier actividad con rondas: tiempo de salto y rondas (saltos y mejor tanda si están). Período propio, arranca en 3 meses.
- [ ] **`docs: close increment 6`**
