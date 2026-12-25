import { supabase } from './supabase'

// Lo que se borró, en el orden en que hay que volver a guardarlo (primero la sesión, después sus series).
export type Deleted = { table: 'routines' | 'routine_exercises' | 'exercises' | 'workouts' | 'workout_sets'; rows: object[] }[]

// Vuelve a guardar lo borrado, con los mismos ids. false = falló; se puede reintentar.
export async function restore(deleted: Deleted): Promise<boolean> {
  for (const { table, rows } of deleted) {
    if (rows.length === 0) continue
    // upsert: si se cortó a la mitad, reintentar no duplica nada.
    // never: las filas salieron de esa misma tabla, pero TypeScript no puede relacionar una con otra.
    const { error } = await supabase.from(table).upsert(rows as never)
    if (error) return false
  }
  return true
}
