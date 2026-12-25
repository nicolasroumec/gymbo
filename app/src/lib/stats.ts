import { localDate } from './history'
import { estimateOneRepMax, type RecordSet } from './records'

// Una serie de un ejercicio con los datos de su sesión.
export type StatSet = RecordSet & {
  workout_id: string
  date: string // YYYY-MM-DD
  workout_created_at: string // desempata dos sesiones del mismo día
}

// Un punto del gráfico de progreso: lo mejor de una sesión. null = ese dato no aplica (sin peso, por tiempo...).
export type SessionStats = {
  workout_id: string
  date: string
  weight: number | null // mayor peso
  oneRepMax: number | null // mejor 1RM estimado
  volume: number | null // suma de reps × kg
  reps: number | null // más reps en una serie
}

const best = (current: number | null, value: number | null) =>
  value == null ? current : Math.max(current ?? value, value)

// Métricas por sesión de un ejercicio, de la más vieja a la más nueva. Ignora el calentamiento.
// Una sesión sin reps ni peso (plancha por tiempo) no tiene qué graficar y no aparece.
export function sessionStats(sets: StatSet[]): SessionStats[] {
  const sorted = [...sets].sort(
    (a, b) => a.date.localeCompare(b.date) || a.workout_created_at.localeCompare(b.workout_created_at),
  )
  const sessions = new Map<string, SessionStats>()
  for (const s of sorted) {
    const weight = s.weight_kg || null // 0 = sin peso
    if (s.set_type === 'warmup' || (s.reps == null && weight == null)) continue
    const prev = sessions.get(s.workout_id)
    const volume = s.reps != null && weight != null ? s.reps * weight : null
    sessions.set(s.workout_id, {
      workout_id: s.workout_id,
      date: s.date,
      weight: best(prev?.weight ?? null, weight),
      oneRepMax: best(prev?.oneRepMax ?? null, estimateOneRepMax(weight, s.reps)),
      volume: volume == null ? (prev?.volume ?? null) : (prev?.volume ?? 0) + volume,
      reps: best(prev?.reps ?? null, s.reps),
    })
  }
  return [...sessions.values()]
}

// Lunes de la semana de una fecha, como YYYY-MM-DD.
export function weekStart(date: string): string {
  const d = localDate(date)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)) // getDay: 0 = domingo → lo corre para que 0 sea lunes
  return d.toLocaleDateString('sv')
}

function nextWeek(week: string): string {
  const d = localDate(week)
  d.setDate(d.getDate() + 7)
  return d.toLocaleDateString('sv')
}

// Corre un mes YYYY-MM: 1 = el siguiente, -1 = el anterior.
export function addMonths(month: string, months = 1): string {
  const d = localDate(`${month}-01`)
  d.setMonth(d.getMonth() + months)
  return d.toLocaleDateString('sv').slice(0, 7)
}

// Todos los períodos entre el primero con datos y el de hoy, también los vacíos: un hueco en el gráfico tiene que verse.
function fillPeriods(used: string[], current: string, next: (p: string) => string): string[] {
  if (used.length === 0) return []
  const sorted = [...used, current].sort()
  const periods: string[] = []
  for (let p = sorted[0]; p <= sorted[sorted.length - 1]; p = next(p)) periods.push(p)
  return periods
}

// group = id del grupo muscular o bloque (empuje, tirón...), según qué se quiera comparar.
export type GroupSet = RecordSet & { date: string; group: string }
export type WeekStats = { week: string; groups: Map<string, { sets: number; volume: number }> }

// Series y volumen por semana y grupo, sin calentamiento. Las series sin peso o por tiempo cuentan como serie, con volumen 0.
export function weeklyByGroup(sets: GroupSet[], today: string): WeekStats[] {
  const work = sets.filter((s) => s.set_type !== 'warmup').map((s) => ({ ...s, week: weekStart(s.date) }))
  const weeks = new Map<string, WeekStats['groups']>(
    fillPeriods(work.map((s) => s.week), weekStart(today), nextWeek).map((w) => [w, new Map()]),
  )
  for (const s of work) {
    const groups = weeks.get(s.week)!
    const prev = groups.get(s.group) ?? { sets: 0, volume: 0 }
    groups.set(s.group, { sets: prev.sets + 1, volume: prev.volume + (s.reps ?? 0) * (s.weight_kg ?? 0) })
  }
  return [...weeks].map(([week, groups]) => ({ week, groups }))
}

// Una sesión de gym o una actividad. type = id del tipo de actividad, o el que use la pantalla para el gym.
export type FrequencyEntry = { date: string; type: string }
export type MonthStats = { month: string; counts: Map<string, number> } // month = YYYY-MM

// Cuántas veces se hizo cada cosa por mes.
export function monthlyFrequency(entries: FrequencyEntry[], today: string): MonthStats[] {
  const months = new Map<string, MonthStats['counts']>(
    fillPeriods(entries.map((e) => e.date.slice(0, 7)), today.slice(0, 7), addMonths).map((m) => [m, new Map()]),
  )
  for (const e of entries) {
    const counts = months.get(e.date.slice(0, 7))!
    counts.set(e.type, (counts.get(e.type) ?? 0) + 1)
  }
  return [...months].map(([month, counts]) => ({ month, counts }))
}

// Fecha desde la que se muestra un período de los últimos N meses. null = todo.
export function periodStart(today: string, months: number | null): string | null {
  if (months == null) return null
  const d = localDate(today)
  d.setMonth(d.getMonth() - months)
  return d.toLocaleDateString('sv')
}

export type Metric = 'weight' | 'oneRepMax' | 'volume' | 'reps'

// Puntos de una métrica para el gráfico: sin las sesiones donde no aplica ni las anteriores a `since`.
export function metricPoints(stats: SessionStats[], metric: Metric, since: string | null): { date: string; value: number }[] {
  return stats.flatMap((s) => {
    const value = s[metric]
    if (value == null || (since != null && s.date < since)) return []
    // El 1RM es una estimación: más de un decimal es precisión falsa.
    return [{ date: s.date, value: metric === 'oneRepMax' ? Math.round(value * 10) / 10 : value }]
  })
}

type Point = { date: string; value: number }
export type Trend = { kind: 'up' | 'down' | 'same'; change: number; since: string } // change siempre positivo

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length
const round1 = (value: number) => Math.round(value * 10) / 10

// Compara los primeros 3 puntos con los últimos 3: un mal día suelto no cambia la conclusión.
// Con menos de 6 puntos los grupos se pisarían: null, no se afirma nada.
function trend(points: Point[], summarize: (values: number[]) => number, minChange: (first: number) => number): Trend | null {
  if (points.length < 6) return null
  const values = points.map((p) => p.value)
  const first = summarize(values.slice(0, 3))
  const change = round1(summarize(values.slice(-3)) - first)
  const kind = change === 0 || Math.abs(change) < minChange(first) ? 'same' : change > 0 ? 'up' : 'down'
  return { kind, change: Math.abs(change), since: points[0].date }
}

// Fuerza: lo mejor de cada grupo. Menos del 2 % es la variación normal entre sesiones.
export const strengthTrend = (points: Point[]) => trend(points, (values) => Math.max(...values), (first) => first * 0.02)

// Peso corporal: el promedio de cada grupo, porque cambia de un día a otro. Menos de 0,5 kg cuenta como igual.
export const bodyWeightTrend = (points: Point[]) => trend(points, mean, () => 0.5)

// El grupo con más series en las últimas 4 semanas. null = sin series o empate: no hay uno que nombrar.
// groups: los ids a comparar, porque weeks también puede traer los bloques.
export function topGroup(weeks: WeekStats[], groups: string[]): string | null {
  const totals = groups
    .map((id) => ({ id, sets: weeks.slice(-4).reduce((sum, w) => sum + (w.groups.get(id)?.sets ?? 0), 0) }))
    .sort((a, b) => b.sets - a.sets)
  const [first, second] = totals
  return first && first.sets > (second?.sets ?? 0) ? first.id : null
}

// Promedio de los últimos 7 registros de pasos. null = todavía no hay 7.
export const averageSteps = (points: Point[]): number | null =>
  points.length < 7 ? null : Math.round(mean(points.slice(-7).map((p) => p.value)))
