import { CHART, niceTicks, scale } from '../lib/chart'
import { useI18n } from '../lib/i18n'
import ChartFrame from './ChartFrame'

type Props = {
  label: string
  unit?: string
  bars: { label: string; value: number }[]
}

// Cantidades por período o categoría. El eje arranca siempre en cero: el largo de la barra es el dato.
export default function BarChart({ label, unit = '', bars }: Props) {
  const { lang } = useI18n()
  if (bars.length === 0) return null

  const ticks = niceTicks(0, Math.max(...bars.map((b) => b.value)), 1)
  const slot = (CHART.right - CHART.left) / bars.length
  const width = Math.min(24, slot * 0.8)
  const xs = bars.map((_, i) => CHART.left + slot * (i + 0.5))
  const every = Math.ceil(bars.length / 5) // hasta 5 etiquetas, contando desde la última

  return (
    <ChartFrame
      label={label}
      xs={xs}
      ticks={ticks}
      readouts={bars.map((b) => `${b.value.toLocaleString(lang)} ${unit} · ${b.label}`)}
    >
      {(selected) =>
        bars.map((b, i) => {
          const y = scale(b.value, [0, ticks[ticks.length - 1]], [CHART.bottom, CHART.top])
          return (
            <g key={i}>
              <rect
                className={i === selected ? 'selected' : undefined}
                x={xs[i] - width / 2}
                y={y}
                width={width}
                height={CHART.bottom - y}
                rx={Math.min(2, width / 4)}
              />
              {(bars.length - 1 - i) % every === 0 && (
                <text x={xs[i]} y={CHART.height - 8} textAnchor="middle">
                  {b.label}
                </text>
              )}
            </g>
          )
        })
      }
    </ChartFrame>
  )
}
