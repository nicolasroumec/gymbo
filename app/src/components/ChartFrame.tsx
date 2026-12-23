import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { CHART, nearestIndex, scale } from '../lib/chart'
import { useI18n } from '../lib/i18n'

type Props = {
  label: string
  xs: number[] // posición horizontal de cada dato
  readouts: string[] // texto de cada dato al elegirlo
  ticks: number[]
  children: (selected: number) => ReactNode
}

// Lo común a los gráficos: título, dato elegido (tocando, con el mouse o con las flechas) y eje Y.
// Arranca en el último dato. Si cambia la serie (otro ejercicio), pasarle otra `key` al gráfico para volver al último.
export default function ChartFrame({ label, xs, readouts, ticks, children }: Props) {
  const { lang } = useI18n()
  const [picked, setPicked] = useState<number | null>(null)
  const last = xs.length - 1
  const selected = Math.min(picked ?? last, last)

  function pick(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    setPicked(nearestIndex(xs, ((e.clientX - box.left) / box.width) * CHART.width))
  }

  function move(e: KeyboardEvent) {
    const target = {
      ArrowLeft: selected - 1,
      ArrowDown: selected - 1,
      ArrowRight: selected + 1,
      ArrowUp: selected + 1,
      Home: 0,
      End: last,
    }[e.key]
    if (target == null) return
    e.preventDefault() // que las flechas no muevan la página
    setPicked(Math.max(0, Math.min(last, target)))
  }

  return (
    <figure className="chart">
      <figcaption>
        {label}
        <strong>{readouts[selected]}</strong>
      </figcaption>
      <svg
        viewBox={`0 0 ${CHART.width} ${CHART.height}`}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={selected}
        aria-valuetext={readouts[selected]}
        onPointerDown={pick}
        onPointerMove={pick}
        onKeyDown={move}
      >
        {ticks.map((tick) => {
          const y = scale(tick, [ticks[0], ticks[ticks.length - 1]], [CHART.bottom, CHART.top])
          return (
            <g key={tick}>
              <line className="gridline" x1={CHART.left} x2={CHART.right} y1={y} y2={y} />
              <text x={CHART.left - 6} y={y} textAnchor="end" dominantBaseline="middle">
                {tick.toLocaleString(lang)}
              </text>
            </g>
          )
        })}
        {children(selected)}
      </svg>
    </figure>
  )
}
