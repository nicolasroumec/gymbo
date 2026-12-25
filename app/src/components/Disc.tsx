import type { CSSProperties } from 'react'

// Disco del color de una rutina; sin rutina (sesión libre) es gris.
// Es decorativo: siempre va al lado del nombre, porque el color solo no alcanza para distinguirlas.
export default function Disc({ color }: { color: string | null | undefined }) {
  return <span className="disc" aria-hidden="true" style={{ '--disc': `var(--${color ?? 'gray'})` } as CSSProperties} />
}
