import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { readPref, writePref } from './storage'

// El descanso se guarda como la hora (ms) en que termina, no como segundos restantes:
// así sigue bien aunque se recargue la página o el celular frene la app.

// Lo guardado en el dispositivo. Vacío, roto o ya vencido = no hay descanso corriendo.
export function parseRestEnd(text: string | null, now: number): number | null {
  const end = Number(text)
  return Number.isFinite(end) && end > now ? end : null
}

// Segundos que faltan, redondeados para arriba y nunca negativos.
export const secondsLeft = (end: number, now: number): number => Math.max(0, Math.ceil((end - now) / 1000))

// Vibra solo si terminó recién: al volver a la app un rato después, el aviso ya no sirve.
export const shouldBuzz = (end: number, now: number): boolean => now >= end && now - end < 3000

type Rest = {
  left: number | null // segundos que faltan; null = no hay descanso corriendo
  start: (seconds: number) => void
  adjust: (seconds: number) => void
  stop: () => void
}

const RestContext = createContext<Rest | null>(null)

// Envuelve toda la app: el descanso corre y vibra en cualquier pantalla.
export function RestProvider({ children }: { children: ReactNode }) {
  const [end, setEnd] = useState(() => parseRestEnd(readPref('rest'), Date.now()))
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    writePref('rest', end === null ? '' : String(end))
    if (end === null) return
    const id = setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (time < end) return
      if (shouldBuzz(end, time)) navigator.vibrate?.(300) // en iPhone no existe
      setEnd(null)
    }, 250)
    return () => clearInterval(id)
  }, [end])

  const rest: Rest = {
    left: end === null ? null : secondsLeft(end, now),
    start: (seconds) => {
      setNow(Date.now())
      setEnd(Date.now() + seconds * 1000)
    },
    adjust: (seconds) => setEnd((e) => e && e + seconds * 1000),
    stop: () => setEnd(null),
  }
  return <RestContext value={rest}>{children}</RestContext>
}

export function useRest(): Rest {
  const rest = useContext(RestContext)
  if (!rest) throw new Error('useRest va adentro de RestProvider')
  return rest
}
