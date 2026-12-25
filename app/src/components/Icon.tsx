// Íconos propios: un trazo por nombre, en una grilla de 24.
const PATHS = {
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  check: 'M5 13l4 4L19 7',
  close: 'M6 6l12 12M18 6L6 18',
  dots: 'M5 12h.01M12 12h.01M19 12h.01',
  home: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12',
  history: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  progress: 'M4 19h16M5 15l5-5 4 3 6-8',
  plan: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
}

// Decorativo: el texto accesible va en el botón que lo contiene. Toma el color del texto.
export default function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
