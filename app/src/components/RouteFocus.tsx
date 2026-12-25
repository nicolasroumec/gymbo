import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// Al cambiar de pantalla el navegador no recarga: el foco y el título quedarían en la anterior.
// Lleva el foco al h1 (el lector de pantalla lo lee y la página arranca arriba) y actualiza el título de la pestaña.
export default function RouteFocus() {
  const { pathname } = useLocation()
  const isBack = useNavigationType() === 'POP'
  const last = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    const h1 = document.querySelector('h1')
    // El mismo h1 = misma pantalla (elegir otro día del calendario): el foco no se mueve.
    if (!h1 || h1 === last.current) return
    const isFirst = last.current === null
    last.current = h1
    document.title = h1.textContent && h1.textContent !== 'Gymbo' ? `${h1.textContent} · Gymbo` : 'Gymbo'
    if (isFirst) return
    h1.tabIndex = -1
    h1.focus({ preventScroll: isBack }) // al volver atrás, el navegador ya repone el lugar
  }, [pathname, isBack])

  return null
}
