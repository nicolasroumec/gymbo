import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useI18n } from '../lib/i18n'
import Icon from './Icon'

// Panel sobre <dialog> nativo: atrapa el foco, cierra con Escape y devuelve el foco a donde estaba.
// Se abre al montarse: quien lo usa lo renderiza solo mientras está abierto.
export default function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n()
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)

  // Layout: la limpieza corre antes de sacar el <dialog> de la página, a tiempo para que close() devuelva el foco.
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="panel"
      aria-labelledby={titleId}
      // StrictMode cierra y vuelve a abrir al montar: ese aviso de cierre llega con el panel ya abierto y se ignora.
      onClose={(e) => !e.currentTarget.open && onClose()}
      // El contenido está dentro del <div>: un toque sobre el propio <dialog> es en el fondo.
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div>
        <header>
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-button" aria-label={t.close} onClick={() => ref.current?.close()}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
