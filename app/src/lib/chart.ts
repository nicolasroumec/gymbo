// Medidas del SVG en unidades de viewBox: a 360 px de pantalla, 1 unidad = 1 px.
export const CHART = { width: 328, height: 180, left: 40, right: 312, top: 10, bottom: 154 }

// Pasa un valor de un rango a otro (de kg o fechas a píxeles). Si el rango no tiene ancho (un solo dato), va al medio.
export function scale(value: number, [min, max]: [number, number], [from, to]: [number, number]): number {
  return min === max ? (from + to) / 2 : from + ((value - min) / (max - min)) * (to - from)
}

// Marcas redondas (saltos de 1, 2 o 5 × 10ⁿ) que cubren de min a max. Los valores no pueden ser negativos.
export function niceTicks(min: number, max: number, minStep = 0): number[] {
  if (min === max) return niceTicks(Math.max(0, min - 1), max + 1, minStep)
  const raw = (max - min) / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = Math.max(minStep, [1, 2, 5, 10].find((m) => m * pow >= raw * 0.999)! * pow)
  const ticks: number[] = []
  // toFixed saca el error de coma flotante: 3 × 0,1 = 0,30000000000000004
  for (let i = Math.floor(min / step); i <= Math.ceil(max / step); i++) ticks.push(Number((i * step).toFixed(10)))
  return ticks
}

// Posición del dato más cercano a donde se tocó.
export function nearestIndex(xs: number[], x: number): number {
  return xs.reduce((best, v, i) => (Math.abs(v - x) < Math.abs(xs[best] - x) ? i : best), 0)
}
