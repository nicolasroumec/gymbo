import type { Texts } from './i18n'
import { parseDecimal } from './numbers'
import type { PastSet } from './previous'
import type { NotationSet } from './sets'
import { readPref, writePref } from './storage'

// La sesión en curso tal cual se ve en pantalla: los campos son texto, como los escribió el usuario.
// Los campos opcionales pueden faltar en borradores guardados antes de que existieran.
export const SET_TYPES = ['normal', 'warmup', 'drop', 'failure', 'rest_pause'] as const
export type SetType = (typeof SET_TYPES)[number]
export const TEMPOS = ['slow', 'explosive', 'pause'] as const
export type Tempo = (typeof TEMPOS)[number]

export type DraftSet = { kg: string; reps: string; done: boolean; set_type?: SetType; notes?: string }
// tempo va por ejercicio (como lo anotaba el Excel) y se guarda en cada serie; superset = mismo número, se muestran juntos.
// rest_s, rep_min y rep_max vienen de la receta de la rutina (si la sesión salió de una).
export type DraftExercise = {
  exercise_id: string
  sets: DraftSet[]
  tempo?: Tempo | null
  superset?: number | null
  rest_s?: number | null
  rep_min?: number | null
  rep_max?: number | null
}
// workout_id se genera al empezar: guardar dos veces (reintento tras un corte) pisa la misma sesión.
// editing = es una sesión ya guardada que se está corrigiendo desde el historial.
// routine_id = rutina de la que salió (null = sesión libre).
export type Draft = { workout_id: string; date: string; exercises: DraftExercise[]; editing?: boolean; routine_id?: string | null }

export const newDraft = (): Draft => ({
  workout_id: crypto.randomUUID(),
  date: new Date().toLocaleDateString('sv'),
  exercises: [],
})

// Hay una sesión empezada que no hay que pisar. Un borrador vacío no cuenta: queda al abrir una sesión libre y salir.
export const isStarted = (d: Draft | null): boolean => d !== null && (d.exercises.length > 0 || Boolean(d.editing))

export const emptySet = (set_type: SetType = 'normal'): DraftSet => ({ kg: '', reps: '', done: false, set_type })

// Reordena para que los ejercicios de una misma superserie queden juntos, donde aparece el primero. Orden estable.
export function groupSupersets(exercises: DraftExercise[]): DraftExercise[] {
  const firstIndex = (e: DraftExercise, i: number) =>
    e.superset == null ? i : exercises.findIndex((x) => x.superset === e.superset)
  return exercises
    .map((e, i) => ({ e, i, key: firstIndex(e, i) }))
    .sort((a, b) => a.key - b.key || a.i - b.i)
    .map((x) => x.e)
}

// Un ejercicio está completo cuando tiene series y todas están tildadas.
export const isComplete = (e: DraftExercise): boolean => e.sets.length > 0 && e.sets.every((s) => s.done)

// Para el resumen al terminar: series hechas y series en total.
export function setCounts(exercises: DraftExercise[]): { done: number; total: number } {
  const sets = exercises.flatMap((e) => e.sets)
  return { done: sets.filter((s) => s.done).length, total: sets.length }
}

// Los ejercicios que se abren y se completan juntos: los de la misma superserie, o el ejercicio solo.
export function openTogether(exercises: DraftExercise[], exerciseId: string | null): DraftExercise[] {
  const open = exercises.find((e) => e.exercise_id === exerciseId)
  if (!open) return []
  return open.superset == null ? [open] : exercises.filter((e) => e.superset === open.superset)
}

// Qué ejercicio queda abierto después de tildar una serie: el mismo mientras le falte algo (a él o a su superserie);
// si no, el siguiente sin terminar, volviendo al principio. null = están todos completos.
// Con exerciseId null (al entrar a la sesión) da el primero sin terminar.
export function nextOpen(exercises: DraftExercise[], exerciseId: string | null): string | null {
  if (openTogether(exercises, exerciseId).some((e) => !isComplete(e))) return exerciseId
  const from = exercises.findIndex((e) => e.exercise_id === exerciseId) + 1
  return [...exercises.slice(from), ...exercises.slice(0, from)].find((e) => !isComplete(e))?.exercise_id ?? null
}

// Lo guardado en localStorage puede venir roto o de una versión vieja: si no tiene la forma esperada, se descarta.
export function parseDraft(json: string | null): Draft | null {
  try {
    const d = JSON.parse(json ?? '')
    if (typeof d?.workout_id === 'string' && typeof d.date === 'string' && Array.isArray(d.exercises)) return d
  } catch {
    // JSON inválido
  }
  return null
}

export const loadDraft = () => parseDraft(readPref('draft'))
export const saveDraft = (draft: Draft) => writePref('draft', JSON.stringify(draft))

// Una serie como texto de los campos: kg con coma, reps o "35s" si fue por tiempo.
export function setText(s: NotationSet | undefined): { kg: string; reps: string } {
  if (!s) return { kg: '', reps: '' }
  return {
    kg: s.weight_kg == null ? '' : String(s.weight_kg).replace('.', ','),
    reps: s.seconds != null ? `${s.seconds}s` : String(s.reps ?? ''),
  }
}

// Lee los campos de una fila: reps entero o "35s", kg opcional con coma o punto. Inválido = null.
export function readSet(s: DraftSet): NotationSet | null {
  const amount = /^(\d+)(s?)$/i.exec(s.reps.trim())
  const kg = s.kg.trim() ? parseDecimal(s.kg) : null
  if (!amount || (s.kg.trim() && kg === null)) return null
  const n = Number(amount[1])
  return { reps: amount[2] ? null : n, seconds: amount[2] ? n : null, weight_kg: kg }
}

// Atajo de notación: las series escritas reemplazan la grilla, tildadas. Cada fila conserva su tipo y su nota.
export function setsFromNotation(current: DraftSet[], parsed: NotationSet[]): DraftSet[] {
  return parsed.map((p, i) => ({ ...setText(p), done: true, set_type: current[i]?.set_type ?? 'normal', notes: current[i]?.notes }))
}

// La grilla como notación (para verla como texto): solo las filas con datos válidos.
export function setsToNotation(sets: DraftSet[]): NotationSet[] {
  return sets.map(readSet).filter((s) => s !== null)
}

// Tildar ✓ copia lo de la vez anterior en los campos vacíos; destildar no borra nada.
export function toggleDone(set: DraftSet, prev: PastSet | undefined): DraftSet {
  if (set.done) return { ...set, done: false }
  const p = setText(prev)
  return { ...set, kg: set.kg.trim() || p.kg, reps: set.reps.trim() || p.reps, done: true }
}

export type SetRow = {
  workout_id: string
  exercise_id: string
  position: number
  set_number: number
  reps: number | null
  seconds: number | null
  weight_kg: number | null
  set_type: SetType
  tempo: Tempo | null
  superset_group: number | null
  notes: string | null
}

// Filas de workout_sets a guardar: solo las series tildadas, numeradas de nuevo desde 1 en cada ejercicio.
export function draftToRows(draft: Draft): { rows: SetRow[] } | { error: keyof Texts } {
  const rows: SetRow[] = []
  for (const [position, ex] of draft.exercises.entries()) {
    let setNumber = 0
    for (const s of ex.sets.filter((x) => x.done)) {
      const values = readSet(s)
      if (!values) return { error: 'invalidSet' }
      rows.push({
        ...values,
        workout_id: draft.workout_id,
        exercise_id: ex.exercise_id,
        position,
        set_number: ++setNumber,
        set_type: s.set_type ?? 'normal',
        tempo: ex.tempo ?? null,
        superset_group: ex.superset ?? null,
        notes: s.notes?.trim() || null,
      })
    }
  }
  return rows.length ? { rows } : { error: 'noSetsDone' }
}

// Una serie guardada, tal como viene de workout_sets (los textos ya los valida la base con check).
export type SavedSet = Omit<SetRow, 'workout_id' | 'set_type' | 'tempo'> & { set_type: string; tempo: string | null }

// Sesión guardada → borrador para editarla con la misma grilla. Cada position es una tarjeta.
export function workoutToDraft(workout_id: string, date: string, sets: SavedSet[], routine_id: string | null = null): Draft {
  const sorted = [...sets].sort((a, b) => a.position - b.position || a.set_number - b.set_number)
  const exercises: DraftExercise[] = []
  let lastPosition: number | null = null
  for (const s of sorted) {
    if (s.position !== lastPosition) {
      exercises.push({ exercise_id: s.exercise_id, tempo: s.tempo as Tempo | null, superset: s.superset_group, sets: [] })
      lastPosition = s.position
    }
    exercises[exercises.length - 1].sets.push({ ...setText(s), done: true, set_type: s.set_type as SetType, notes: s.notes ?? undefined })
  }
  return { workout_id, date, exercises, editing: true, routine_id }
}

// "Repetir": sesión nueva con los mismos ejercicios, tipos de serie, tempo y superseries, sin cargar.
// La columna Anterior muestra los valores; tildar ✓ los copia.
export function repeatDraft(source: Draft, workout_id: string, date: string): Draft {
  return {
    workout_id,
    date,
    routine_id: source.routine_id ?? null,
    exercises: source.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => emptySet(s.set_type)) })),
  }
}

// Una fila de routine_exercises, tal como viene de la base.
export type RecipeEntry = {
  exercise_id: string
  position: number
  target_sets: number | null
  rep_min: number | null
  rep_max: number | null
  default_set_type: string
  rest_s: number | null
  superset_group: number | null
}

// "Hoy toca": la sesión armada desde la receta, con tantas filas como series objetivo y su tipo por defecto.
export function draftFromRecipe(base: Draft, routine_id: string, recipe: RecipeEntry[]): Draft {
  const exercises = [...recipe]
    .sort((a, b) => a.position - b.position)
    .map((r) => ({
      exercise_id: r.exercise_id,
      superset: r.superset_group,
      rest_s: r.rest_s,
      rep_min: r.rep_min,
      rep_max: r.rep_max,
      sets: Array.from({ length: r.target_sets ?? 1 }, () => emptySet(r.default_set_type as SetType)),
    }))
  return { ...base, routine_id, exercises }
}

// Objetivo de reps de la receta: "8–12", "10" o null si no tiene.
export function repTarget(ex: DraftExercise): string | null {
  const { rep_min: min, rep_max: max } = ex
  if (min != null && max != null) return min === max ? String(min) : `${min}–${max}`
  return min != null ? String(min) : max != null ? String(max) : null
}
