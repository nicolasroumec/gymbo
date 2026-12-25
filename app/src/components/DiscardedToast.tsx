import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import { isStarted, loadDraft, saveDraft, type Draft } from '../lib/draft'
import Toast, { type ToastData } from './Toast'

// Aviso para recuperar la sesión que se acaba de descartar. La manda la pantalla de sesión al salir.
export default function DiscardedToast() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const discarded = useLocation().state?.discarded as Draft | undefined
  const [toast, setToast] = useState<ToastData | null>(() => {
    // Al volver con el botón atrás puede haber otra sesión empezada: esa no se pisa.
    if (!discarded || isStarted(loadDraft())) return null
    return {
      text: discarded.editing ? t.changesDiscarded : t.workoutDiscarded,
      onUndo: () => {
        saveDraft(discarded)
        navigate('/sesion', { replace: true })
      },
    }
  })
  return <Toast toast={toast} onDone={() => setToast(null)} />
}
