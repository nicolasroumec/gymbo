import { useEffect, useState } from 'react'
import { useI18n } from '../lib/i18n'

export type ToastData = { text: string; onUndo?: () => void }

const VISIBLE_MS = 8000

// Aviso sobre las pestañas, con Deshacer si se puede; se va solo, salvo que el foco o el mouse estén encima. Con toast = null queda el contenedor vacío:
// los lectores de pantalla solo anuncian cambios dentro de un role="status" que ya existía.
export default function Toast({ toast, onDone }: { toast: ToastData | null; onDone: () => void }) {
  const { t } = useI18n()
  const [held, setHeld] = useState(false)

  // Al tocar Deshacer el aviso desaparece sin blur ni leave: el próximo tiene que volver a irse solo.
  if (!toast && held) setHeld(false)

  useEffect(() => {
    if (!toast || held) return
    const id = setTimeout(onDone, VISIBLE_MS)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: el tiempo corre por aviso, no por render
  }, [toast, held])

  return (
    <div role="status">
      {toast && (
        <div className="toast" onFocus={() => setHeld(true)} onBlur={() => setHeld(false)} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
          <span>{toast.text}</span>
          {toast.onUndo && <button type="button" onClick={toast.onUndo}>{t.undo}</button>}
        </div>
      )}
    </div>
  )
}
