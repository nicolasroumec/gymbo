import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { ROPE_METRICS, ropePoints } from '../lib/activities'
import { localDate } from '../lib/history'
import { BLOCKS } from '../lib/muscleGroups'
import { computeRecords } from '../lib/records'
import {
  averageSteps,
  bodyWeightTrend,
  metricPoints,
  monthlyFrequency,
  periodStart,
  sessionStats,
  strengthTrend,
  topGroup,
  weeklyByGroup,
  weekStart,
  type FrequencyEntry,
  type GroupSet,
  type Metric,
  type StatSet,
  type Trend,
} from '../lib/stats'
import BarChart from '../components/BarChart'
import LineChart from '../components/LineChart'
import Segmented from '../components/Segmented'

type ExerciseOption = { id: string; name: string; workout_sets: { created_at: string }[] }

const today = () => new Date().toLocaleDateString('sv')

const PERIODS = { '3': 3, '12': 12, all: null }
type Period = keyof typeof PERIODS

// Todas las filas de una consulta, de a 1000 (el tope por consulta de Supabase). null = error.
async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null }>): Promise<T[] | null> {
  const rows: T[] = []
  for (;;) {
    const { data } = await page(rows.length, rows.length + 999) // con error, data viene null
    if (!data) return null
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

async function fetchSets(exerciseId: string): Promise<StatSet[] | null> {
  const rows = await fetchAll((from, to) =>
    supabase
      .from('workout_sets')
      .select('workout_id, reps, weight_kg, set_type, workouts!inner(date, created_at)')
      .eq('exercise_id', exerciseId)
      .order('id')
      .range(from, to),
  )
  return rows && rows.map(({ workouts, ...s }) => ({ ...s, date: workouts.date, workout_created_at: workouts.created_at }))
}

const SECTIONS = { strength: Strength, volume: Volume, body: Body }
type Section = keyof typeof SECTIONS

export default function StatsPage() {
  const { t } = useI18n()
  const [section, setSection] = useState<Section>('strength')
  const Content = SECTIONS[section]
  return (
    <div className="stats">
      <h1>{t.progress}</h1>
      <Segmented
        label={t.show}
        value={section}
        onChange={setSection}
        options={(Object.keys(SECTIONS) as Section[]).map((s) => ({ value: s, label: t[`section_${s}`] }))}
      />
      <Content />
    </div>
  )
}

function PeriodPicker({ value, onChange }: { value: Period; onChange: (period: Period) => void }) {
  const { t } = useI18n()
  return (
    <Segmented label={t.period} value={value} onChange={onChange}
      options={(['3', '12', 'all'] as const).map((p) => ({ value: p, label: t[`period_${p}`] }))} />
  )
}

// "Subiste 5 kg desde marzo de 2026". Sin datos suficientes lo dice, en vez de sacar una conclusión.
function Conclusion({ trend, unit }: { trend: Trend | null; unit: string }) {
  const { t, lang } = useI18n()
  if (!trend) return <p className="muted">{t.needMoreData}</p>
  const since = localDate(trend.since).toLocaleDateString(lang, { month: 'long', year: 'numeric' })
  const change = trend.kind === 'same' ? '' : ` ${trend.change.toLocaleString(lang)} ${unit}`
  return <p className="conclusion">{t[`trend_${trend.kind}`]}{change} {t.since} {since}</p>
}

function Strength() {
  const { t, lang } = useI18n()
  const [exercises, setExercises] = useState<ExerciseOption[] | null>(null)
  const [exerciseId, setExerciseId] = useState('')
  const [period, setPeriod] = useState<Period>('12')
  const [picked, setPicked] = useState<Metric>('oneRepMax')
  // Con el id al lado: mientras carga otro ejercicio no se muestran los datos del anterior.
  const [loaded, setLoaded] = useState<{ exerciseId: string; sets: StatSet[] } | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    // Solo ejercicios con series (inner), cada uno con la última cargada: el más reciente queda elegido.
    supabase
      .from('exercises')
      .select('id, name, workout_sets!inner(created_at)')
      .order('name')
      .order('created_at', { referencedTable: 'workout_sets', ascending: false })
      .limit(1, { referencedTable: 'workout_sets' })
      .then(({ data, error }) => {
        if (error) return setError(true)
        setExercises(data)
        const last = (e: ExerciseOption) => e.workout_sets[0]?.created_at ?? ''
        setExerciseId([...data].sort((a, b) => last(b).localeCompare(last(a)))[0]?.id ?? '')
      })
  }, [])

  useEffect(() => {
    if (!exerciseId) return
    let stale = false // si se eligió otro ejercicio antes de que llegue la respuesta, se descarta
    fetchSets(exerciseId).then((sets) => {
      if (stale) return
      setError(sets === null)
      if (sets) setLoaded({ exerciseId, sets })
    })
    return () => {
      stale = true
    }
  }, [exerciseId])

  const sets = loaded?.exerciseId === exerciseId ? loaded.sets : null
  const stats = sessionStats(sets ?? [])
  const since = periodStart(today(), PERIODS[period])
  // Con peso: 1RM, peso y volumen. Sin peso (dominadas): reps. Solo las que tienen algún dato.
  const metrics = (['oneRepMax', 'weight', 'volume'] as const).filter((m) => stats.some((s) => s[m] != null))
  const metric: Metric = metrics.find((m) => m === picked) ?? metrics.at(0) ?? 'reps'
  const points = metricPoints(stats, metric, since)
  const unit = metric === 'reps' ? 'reps' : 'kg'
  const records = computeRecords(sets ?? [])
  const kg = (value: number) => `${value.toLocaleString(lang, { maximumFractionDigits: 2 })} kg`

  return (
    <>
      {error && <p role="alert" className="error">{t.loadError}</p>}
      {exercises?.length === 0 && <p className="muted">{t.noWorkouts}</p>}

      {exercises && exercises.length > 0 && (
        <div className="cols">
          <section>
            <label className="field">
              {t.exercise}
              <select value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
                {exercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </label>
            {sets && (
              <>
                <Conclusion trend={strengthTrend(points)} unit={unit} />
                <p className="muted small">{t[`metricHint_${metric}`]}</p>
                {/* La key cambia con lo elegido: el gráfico arranca de nuevo en el último dato */}
                <LineChart key={`${exerciseId}-${period}-${metric}`} label={t[`metric_${metric}`]} unit={unit} points={points} />
                {points.length === 0 && <p className="muted">{t.noDataInPeriod}</p>}
                {points.length > 1 && <p className="muted small">{t.chartHint}</p>}
              </>
            )}
            <PeriodPicker value={period} onChange={setPeriod} />
            {metrics.length > 1 && (
              <Segmented label={t.measure} value={metric} onChange={setPicked}
                options={metrics.map((m) => ({ value: m, label: t[`measure_${m}`] }))} />
            )}
          </section>

          {sets && (
            <section>
              <h2>{t.records}</h2>
              {records.repsByWeight.size === 0 && <p className="muted">{t.noRecords}</p>}
              <ul className="goals">
                {records.weight > 0 && <li>{t.metric_weight}<span className="num">{kg(records.weight)}</span></li>}
                {records.oneRepMax > 0 && <li>{t.metric_oneRepMax}<span className="num">{kg(Math.round(records.oneRepMax * 10) / 10)}</span></li>}
              </ul>
              {records.repsByWeight.size > 0 && (
                <details>
                  <summary>{t.repsByWeight}</summary>
                  <ul className="goals">
                    {[...records.repsByWeight].sort(([a], [b]) => b - a).map(([weight, reps]) => (
                      <li key={weight}>{weight === 0 ? t.noWeight : kg(weight)}<span className="num">{reps} reps</span></li>
                    ))}
                  </ul>
                </details>
              )}
            </section>
          )}
        </div>
      )}
    </>
  )
}

type Group = { id: string; name: string; block: string }
type Training = { groups: Group[]; sets: GroupSet[]; entries: FrequencyEntry[]; types: { id: string; name: string }[] }

const GYM = 'gym'

// Series de los últimos 3 meses (por grupo y por bloque) y sesiones de los últimos 12. null = error.
async function fetchTraining(): Promise<Training | null> {
  const weeksSince = weekStart(periodStart(today(), 3)!)
  const monthsSince = periodStart(`${today().slice(0, 7)}-01`, 11)!
  const [groups, sets, workouts, activities, types] = await Promise.all([
    supabase.from('muscle_groups').select('id, name, block').order('name'),
    fetchAll((from, to) =>
      supabase
        .from('workout_sets')
        .select('reps, weight_kg, set_type, workouts!inner(date), exercises!inner(muscle_group_id)')
        .gte('workouts.date', weeksSince)
        .order('id')
        .range(from, to),
    ),
    fetchAll((from, to) => supabase.from('workouts').select('date').gte('date', monthsSince).order('id').range(from, to)),
    fetchAll((from, to) => supabase.from('activities').select('date, activity_type_id').gte('date', monthsSince).order('id').range(from, to)),
    supabase.from('activity_types').select('id, name').order('name'),
  ])
  if (groups.error || types.error || !sets || !workouts || !activities) return null

  const blockOf = new Map(groups.data.map((g) => [g.id, g.block]))
  return {
    groups: groups.data,
    // Cada serie entra dos veces, por su grupo y por su bloque: las claves no chocan (uuid y 'push', 'pull'...).
    sets: sets.flatMap(({ workouts, exercises, ...s }) =>
      [exercises.muscle_group_id, blockOf.get(exercises.muscle_group_id) ?? 'other'].map((group) => ({ ...s, date: workouts.date, group })),
    ),
    entries: [...workouts.map((w) => ({ date: w.date, type: GYM })), ...activities.map((a) => ({ date: a.date, type: a.activity_type_id }))],
    types: types.data,
  }
}

function Volume() {
  const { t, lang } = useI18n()
  const [training, setTraining] = useState<Training | null>(null)
  const [error, setError] = useState(false)
  const [picked, setPicked] = useState('')

  useEffect(() => {
    fetchTraining().then((data) => (data ? setTraining(data) : setError(true)))
  }, [])

  if (error) return <p role="alert" className="error">{t.loadError}</p>
  if (!training) return null

  const weeks = weeklyByGroup(training.sets, today())
  const used = (key: string) => weeks.some((w) => w.groups.has(key))
  // Cada bloque seguido de sus grupos, solo los que tienen series.
  const groupRows = BLOCKS.filter(used).flatMap((block) => [
    { key: block as string, name: t[`block_${block}`], total: true },
    ...training.groups.filter((g) => g.block === block && used(g.id)).map((g) => ({ key: g.id, name: g.name, total: false })),
  ])
  const top = training.groups.find((g) => g.id === topGroup(weeks, training.groups.map((x) => x.id)))
  const chosen = picked || groupRows[0]?.key
  const recentWeeks = weeks.slice(-4).reverse()

  const months = monthlyFrequency(training.entries, today()).reverse()
  const typeRows = [{ id: GYM, name: t.gym }, ...training.types].filter((type) => months.some((m) => m.counts.has(type.id)))

  const dayMonth = (date: string, month: 'numeric' | 'short') => localDate(date).toLocaleDateString(lang, { day: 'numeric', month })

  if (groupRows.length + typeRows.length === 0) return <p className="muted">{t.noWorkouts}</p>

  return (
    <div className="cols">
      {groupRows.length > 0 && (
        <section>
          {top ? <p className="conclusion">{top.name} {t.topGroup}</p> : <p className="muted">{t.noTopGroup}</p>}
          {top && <p className="muted small">{t.topGroupHint}</p>}
          <h2>{t.weeklySets}</h2>
          <p className="muted small">{t.weeklySetsHint}</p>
          <CountTable
            label={t.weeklySets}
            columns={recentWeeks.map((w) => dayMonth(w.week, 'numeric'))}
            rows={groupRows.map((r) => ({ ...r, counts: recentWeeks.map((w) => w.groups.get(r.key)?.sets) }))}
          />
        </section>
      )}

      <section>
        {groupRows.length > 0 && (
          <>
            <h2>{t.weeklyVolume}</h2>
            <p className="muted small">{t.weeklyVolumeHint}</p>
            <div className="filters">
              <select aria-label={t.muscleGroups} value={chosen} onChange={(e) => setPicked(e.target.value)}>
                {groupRows.map((r) => <option key={r.key} value={r.key}>{r.total ? r.name : `– ${r.name}`}</option>)}
              </select>
            </div>
            <BarChart
              key={chosen}
              label={t.metric_volume}
              unit="kg"
              bars={weeks.map((w) => ({ label: dayMonth(w.week, 'short'), value: w.groups.get(chosen)?.volume ?? 0 }))}
            />
          </>
        )}
        {typeRows.length > 0 && (
          <>
            <h2>{t.monthlySessions}</h2>
            <CountTable
              label={t.monthlySessions}
              columns={months.map((m) => localDate(`${m.month}-01`).toLocaleDateString(lang, { month: 'short', year: '2-digit' }))}
              rows={typeRows.map((type) => ({ key: type.id, name: type.name, counts: months.map((m) => m.counts.get(type.id)) }))}
            />
          </>
        )}
      </section>
    </div>
  )
}

type CountRow = { key: string; name: string; total?: boolean; counts: (number | undefined)[] }

// Tabla de cantidades por período. Si no entra, se desliza al costado con los nombres fijos.
function CountTable({ label, columns, rows }: { label: string; columns: string[]; rows: CountRow[] }) {
  return (
    <div className="table" role="region" aria-label={label} tabIndex={0}>
      <table>
        <thead>
          <tr>
            <td />
            {columns.map((c) => <th key={c} scope="col">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={r.total ? 'total' : undefined}>
              <th scope="row">{r.name}</th>
              {columns.map((c, i) => <td key={c}>{r.counts[i] ?? '–'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Actividades con rondas, peso y pasos, de lo más viejo a lo más nuevo. null = error.
async function fetchBody() {
  const [rope, weights, steps] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from('activities')
        .select('date, rounds, work_s, jumps, best_streak, activity_type_id, activity_types!inner(name)')
        .not('rounds', 'is', null)
        .order('date')
        .order('created_at')
        .order('id')
        .range(from, to),
    ),
    fetchAll((from, to) => supabase.from('body_weights').select('date, kg').order('date').order('created_at').order('id').range(from, to)),
    fetchAll((from, to) => supabase.from('daily_steps').select('date, steps').order('date').range(from, to)), // una fila por fecha
  ])
  return rope && weights && steps && { rope, weights, steps }
}

function Body() {
  const { t, lang } = useI18n()
  const [body, setBody] = useState<Awaited<ReturnType<typeof fetchBody>>>(null)
  const [error, setError] = useState(false)
  const [period, setPeriod] = useState<Period>('3')

  useEffect(() => {
    fetchBody().then((data) => (data ? setBody(data) : setError(true)))
  }, [])

  if (error) return <p role="alert" className="error">{t.loadError}</p>
  if (!body) return null
  if (body.rope.length + body.weights.length + body.steps.length === 0) return <p className="muted">{t.noBodyData}</p>

  const since = periodStart(today(), PERIODS[period])
  const inPeriod = <T extends { date: string }>(rows: T[]) => rows.filter((r) => since == null || r.date >= since)
  const weights = inPeriod(body.weights).map((w) => ({ date: w.date, value: w.kg }))
  const allSteps = body.steps.map((s) => ({ date: s.date, value: s.steps }))
  const steps = inPeriod(allSteps)
  const average = averageSteps(allSteps)
  const ropeTypes = new Map(body.rope.map((r) => [r.activity_type_id, r.activity_types.name]))
  const labels = { jumpMinutes: t.rope_jumpMinutes, rounds: t.field_rounds, jumps: t.field_jumps, best_streak: t.field_best_streak }

  return (
    <>
      <PeriodPicker value={period} onChange={setPeriod} />
      <div className="cols">
        {body.weights.length > 0 && (
          <section>
            <h2>{t.table_body_weights}</h2>
            <Conclusion trend={bodyWeightTrend(weights)} unit="kg" />
            <LineChart key={period} label={t.table_body_weights} unit="kg" points={weights} />
            {weights.length === 0 && <p className="muted">{t.noDataInPeriod}</p>}
          </section>
        )}
        {allSteps.length > 0 && (
          <section>
            <h2>{t.steps}</h2>
            {average != null && (
              <>
                <p className="conclusion">{average.toLocaleString(lang)} {t.stepsPerDay}</p>
                <p className="muted small">{t.stepsHint}</p>
              </>
            )}
            <LineChart key={period} label={t.steps} points={steps} />
            {steps.length === 0 && <p className="muted">{t.noDataInPeriod}</p>}
          </section>
        )}
        {[...ropeTypes].map(([id, name]) => {
          const sessions = inPeriod(body.rope.filter((r) => r.activity_type_id === id))
          return (
            <section key={id}>
              <h2>{name}</h2>
              {ROPE_METRICS.map((metric) => (
                <LineChart
                  key={`${period}-${metric}`}
                  label={labels[metric]}
                  unit={metric === 'jumpMinutes' ? 'min' : undefined}
                  points={ropePoints(sessions, metric)}
                />
              ))}
              {sessions.length === 0 && <p className="muted">{t.noDataInPeriod}</p>}
            </section>
          )
        })}
      </div>
    </>
  )
}
