import { useEffect } from 'react'
import { useI18n } from '../lib/i18n'

export type ToastData = { text: string; onUndo?: () => void }

const VISIBLE_MS = 8000

// Aviso sobre las pestañas, con Deshacer si se puede; se va solo. Con toast = null queda el contenedor vacío:
// los lectores de pantalla solo anuncian cambios dentro de un role="status" que ya existía.
export default function Toast({ toast, onDone }: { toast: ToastData | null; onDone: () => void }) {
  const { t } = useI18n()

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(onDone, VISIBLE_MS)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: el tiempo corre por aviso, no por render
  }, [toast])

  return (
    <div role="status">
      {toast && (
        <div className="toast">
          <span>{toast.text}</span>
          {toast.onUndo && <button type="button" onClick={toast.onUndo}>{t.undo}</button>}
        </div>
      )}
    </div>
  )
}
