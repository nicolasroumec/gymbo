import type { PastSet } from './previous'
import { supabase } from './supabase'

// Series pasadas de un ejercicio, aplanadas con los datos de su sesión. null = error de red.
// exceptWorkoutId = la sesión que se está cargando, que no cuenta como pasada.
// ponytail: últimas 20 sesiones, alcanza para "Anterior" y la progresión.
export async function fetchPast(exerciseId: string, exceptWorkoutId: string): Promise<PastSet[] | null> {
  const { data, error } = await supabase
    .from('workouts')
    .select('id, date, created_at, routine_id, workout_sets!inner(exercise_id, set_number, reps, seconds, weight_kg, set_type)')
    .eq('workout_sets.exercise_id', exerciseId)
    .neq('id', exceptWorkoutId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) return null
  return data.flatMap((w) =>
    w.workout_sets.map((s) => ({ ...s, workout_id: w.id, date: w.date, workout_created_at: w.created_at, routine_id: w.routine_id })),
  )
}
