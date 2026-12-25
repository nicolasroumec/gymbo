import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import { restore, type Deleted } from '../lib/restore'
import Toast, { type ToastData } from './Toast'

// Aviso para recuperar lo que se acaba de borrar en otra pantalla, que lo manda al navegar: state: { deleted }.
export default function DeletedToast({ onRestored }: { onRestored: () => void }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const deleted = useLocation().state?.deleted as Deleted | undefined
  const [toast, setToast] = useState<ToastData | null>(() => (deleted ? { text: t.deleted, onUndo: () => undo(deleted) } : null))

  async function undo(items: Deleted) {
    if (!(await restore(items))) return setToast({ text: t.saveError, onUndo: () => undo(items) })
    setToast(null)
    navigate('.', { replace: true, state: null })
    onRestored()
  }

  return <Toast toast={toast} onDone={() => setToast(null)} />
}
