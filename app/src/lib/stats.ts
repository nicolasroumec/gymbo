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
