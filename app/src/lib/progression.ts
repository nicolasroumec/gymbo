import { setText, type DraftSet } from './draft'
import { previousSets, type PastSet } from './previous'

// Lo que sugiere la progresión para una serie. Tiene la forma de NotationSet, para mostrarla con format().
export type Target = { reps: number; seconds: null; weight_kg: number | null }

export type RepRange = { rep_min?: number | null; rep_max?: number | null }

// Salto de peso en kg: el propio del ejercicio o, si no tiene, el del equipo.
export function weightStep(exercise: { equipment: string | null; weight_step: number | null }): number {
  return exercise.weight_step ?? (exercise.equipment === 'machine' ? 5 : 2.5)
}

// Tipos de serie que cuentan para la progresión.
const isWorkType = (type: string | undefined) => type === undefined || type === 'normal' || type === 'failure'

// Series que cuentan, por reps. Peso 0 = sin peso.
function workSets(sets: PastSet[]): Target[] {
  return sets.flatMap(({ set_type, reps, weight_kg }) =>
    reps != null && isWorkType(set_type) ? [{ reps, seconds: null, weight_kg: weight_kg || null }] : [],
  )
}

const round2 = (n: number) => Math.round(n * 100) / 100

// 10% menos, al múltiplo del salto más cercano y siempre por debajo. Si no queda un peso posible, no baja.
function lowerWeight(weight: number, step: number): number {
  const nearest = Math.round((weight * 0.9) / step) * step
  const lower = nearest < weight ? nearest : nearest - step
  return lower > 0 ? round2(lower) : weight
}

// Progresión doble: el objetivo de hoy de un ejercicio, serie por serie. null = sin rango de reps o sin historial.
// Mira la misma sesión que "Anterior" y, para bajar el peso, también la previa de esa rutina.
export function progressionTargets(
  history: PastSet[],
  exerciseId: string,
  routineId: string | null,
  range: RepRange,
  step: number,
): Target[] | null {
  // Con un solo extremo cargado, el objetivo es ese número (igual que repTarget).
  const min = range.rep_min ?? range.rep_max
  const max = range.rep_max ?? range.rep_min
  if (min == null || max == null) return null

  const lastSets = previousSets(history, routineId).get(exerciseId) ?? []
  const last = workSets(lastSets)
  if (last.length === 0) return null
  const weighted = last.some((s) => s.weight_kg != null)

  // 1. Todas llegaron al tope: sube un salto y vuelve a rep_min.
  if (weighted && last.every((s) => s.reps >= max)) {
    return last.map((s) => (s.weight_kg == null ? s : { ...s, weight_kg: round2(s.weight_kg + step), reps: min }))
  }

  // 2. Alguna bajo el mínimo en dos sesiones seguidas de la misma rutina: baja 10%.
  const { workout_id, routine_id } = lastSets[0]
  const earlier = history.filter((s) => s.workout_id !== workout_id && s.routine_id === routine_id)
  const before = workSets(previousSets(earlier, routine_id).get(exerciseId) ?? [])
  const missed = (sets: Target[]) => sets.some((s) => s.reps < min)
  if (weighted && missed(last) && missed(before)) {
    return last.map((s) =>
      s.weight_kg == null ? s : { ...s, weight_kg: lowerWeight(s.weight_kg, step), reps: Math.max(s.reps, min) },
    )
  }

  // 3. Mismo peso, una rep más en la primera que no llegó al tope. Sin peso y todas en el tope: en la de menos reps.
  const fewest = Math.min(...last.map((s) => s.reps))
  const next = last.find((s) => s.reps < max) ?? last.find((s) => s.reps === fewest)
  return last.map((s) => (s === next ? { ...s, reps: s.reps + 1 } : s))
}

// Aceptar el objetivo: completa kg y reps de las series sin tildar. Se unen por orden entre las que cuentan,
// así un calentamiento de más o de menos no corre los números. No tilda nada.
export function acceptTargets(sets: DraftSet[], targets: Target[]): DraftSet[] {
  let next = 0
  return sets.map((s) => {
    if (!isWorkType(s.set_type)) return s
    const target = targets[next++]
    return s.done || !target ? s : { ...s, ...setText(target) }
  })
}
