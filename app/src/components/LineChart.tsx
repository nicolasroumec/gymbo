import { CHART, niceTicks, scale } from '../lib/chart'
import { formatDate, formatShortDate, localDate } from '../lib/history'
import { useI18n } from '../lib/i18n'
import ChartFrame from './ChartFrame'

type Props = {
  label: string
  unit?: string
  points: { date: string; value: number }[] // de la más vieja a la más nueva
}

// Evolución en el tiempo. Las fechas van a escala real: un mes sin entrenar se ve como un hueco entre puntos.
export default function LineChart({ label, unit = '', points }: Props) {
  const { lang } = useI18n()
  if (points.length === 0) return null

  const times = points.map((p) => localDate(p.date).getTime())
  const values = points.map((p) => p.value)
  const ticks = niceTicks(Math.min(...values), Math.max(...values))
  const xs = times.map((time) => scale(time, [times[0], times[times.length - 1]], [CHART.left + 6, CHART.right - 6]))
  const ys = values.map((v) => scale(v, [ticks[0], ticks[ticks.length - 1]], [CHART.bottom, CHART.top]))
  const first = points[0].date
  const last = points[points.length - 1].date

  return (
    <ChartFrame
      label={label}
      xs={xs}
      ticks={ticks}
      readouts={points.map((p) => `${p.value.toLocaleString(lang)} ${unit} · ${formatDate(p.date, lang)}`)}
    >
      {(selected) => (
        <>
          <line className="cursor" x1={xs[selected]} x2={xs[selected]} y1={CHART.top} y2={CHART.bottom} />
          <polyline points={xs.map((x, i) => `${x},${ys[i]}`).join(' ')} />
          {/* Con muchos datos los puntos se pisan: queda solo la línea */}
          {points.length <= 40 && xs.map((x, i) => <circle key={i} cx={x} cy={ys[i]} r={2.5} />)}
          <circle className="selected" cx={xs[selected]} cy={ys[selected]} r={5} />
          {first === last ? (
            <text x={xs[0]} y={CHART.height - 8} textAnchor="middle">
              {formatShortDate(first, lang)}
            </text>
          ) : (
            <>
              <text x={CHART.left} y={CHART.height - 8}>
                {formatShortDate(first, lang)}
              </text>
              <text x={CHART.right} y={CHART.height - 8} textAnchor="end">
                {formatShortDate(last, lang)}
              </text>
            </>
          )}
        </>
      )}
    </ChartFrame>
  )
}
