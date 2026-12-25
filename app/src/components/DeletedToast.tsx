import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import Toast, { type ToastData } from './Toast'

// Lo que se borró, en el orden en que hay que volver a guardarlo (primero la rutina, después sus ejercicios).
export type Deleted = { table: 'routines' | 'routine_exercises' | 'exercises'; rows: object[] }[]

// Aviso para recuperar lo que se acaba de borrar en otra pantalla, que lo manda al navegar: state: { deleted }.
export default function DeletedToast({ onRestored }: { onRestored: () => void }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const deleted = useLocation().state?.deleted as Deleted | undefined
  const [toast, setToast] = useState<ToastData | null>(() => (deleted ? { text: t.deleted, onUndo: () => undo(deleted) } : null))

  async function undo(items: Deleted) {
    for (const { table, rows } of items) {
      if (rows.length === 0) continue
      // upsert con el mismo id: si se cortó a la mitad, reintentar no duplica nada.
      // never: las filas salieron de esa misma tabla, pero TypeScript no puede relacionar una con otra.
      const { error } = await supabase.from(table).upsert(rows as never)
      if (error) return setToast({ text: t.saveError, onUndo: () => undo(items) })
    }
    setToast(null)
    navigate('.', { replace: true, state: null })
    onRestored()
  }

  return <Toast toast={toast} onDone={() => setToast(null)} />
}
