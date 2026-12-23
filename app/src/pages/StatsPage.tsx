import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import { computeRecords } from '../lib/records'
import { metricPoints, periodStart, sessionStats, type Metric, type StatSet } from '../lib/stats'
import LineChart from '../components/LineChart'

type ExerciseOption = { id: string; name: string; workout_sets: { created_at: string }[] }

const today = () => new Date().toLocaleDateString('sv')

const PERIODS = { '3': 3, '12': 12, all: null }
type Period = keyof typeof PERIODS

// Todas las series de un ejercicio, de a 1000 (el tope de filas por consulta de Supabase). null = error.
async function fetchSets(exerciseId: string): Promise<StatSet[] | null> {
  const sets: StatSet[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('workout_sets')
      .select('workout_id, reps, weight_kg, set_type, workouts!inner(date, created_at)')
      .eq('exercise_id', exerciseId)
      .order('id')
      .range(from, from + 999)
    if (error) return null
    sets.push(...data.map(({ workouts, ...s }) => ({ ...s, date: workouts.date, workout_created_at: workouts.created_at })))
    if (data.length < 1000) return sets
  }
}

export default function StatsPage() {
  const { t, lang } = useI18n()
  const [exercises, setExercises] = useState<ExerciseOption[] | null>(null)
  const [exerciseId, setExerciseId] = useState('')
  const [period, setPeriod] = useState<Period>('12')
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
  // Con peso: 1RM, peso y volumen. Sin peso (dominadas): reps.
  const metrics: Metric[] = stats.some((s) => s.weight != null) ? ['oneRepMax', 'weight', 'volume'] : ['reps']
  const charts = metrics.map((metric) => ({ metric, points: metricPoints(stats, metric, since) })).filter((c) => c.points.length > 0)
  const records = computeRecords(sets ?? [])
  const kg = (value: number) => `${value.toLocaleString(lang, { maximumFractionDigits: 2 })} kg`

  return (
    <>
      <h1>{t.stats}</h1>
      {error && <p role="alert" className="error">{t.loadError}</p>}
      {exercises?.length === 0 && <p className="muted">{t.noWorkouts}</p>}

      {exercises && exercises.length > 0 && (
        <section>
          <h2>{t.exerciseProgress}</h2>
          <div className="filters">
            <select aria-label={t.exercise} value={exerciseId} onChange={(e) => setExerciseId(e.target.value)}>
              {exercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <select aria-label={t.period} value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
              {(Object.keys(PERIODS) as Period[]).map((p) => <option key={p} value={p}>{t[`period_${p}`]}</option>)}
            </select>
          </div>

          {sets && (
            <>
              {charts.length === 0 && <p className="muted">{t.noDataInPeriod}</p>}
              {/* La key cambia con el ejercicio y el período: el gráfico arranca de nuevo en el último dato */}
              {charts.map(({ metric, points }) => (
                <LineChart
                  key={`${exerciseId}-${period}-${metric}`}
                  label={t[`metric_${metric}`]}
                  unit={metric === 'reps' ? 'reps' : 'kg'}
                  points={points}
                />
              ))}

              <h2>{t.records}</h2>
              {records.repsByWeight.size === 0 && <p className="muted">{t.noRecords}</p>}
              <ul className="entries">
                {records.weight > 0 && <li>{t.metric_weight}<strong>{kg(records.weight)}</strong></li>}
                {records.oneRepMax > 0 && <li>{t.metric_oneRepMax}<strong>{kg(Math.round(records.oneRepMax * 10) / 10)}</strong></li>}
              </ul>
              {records.repsByWeight.size > 0 && (
                <details>
                  <summary>{t.repsByWeight}</summary>
                  <ul className="entries">
                    {[...records.repsByWeight].sort(([a], [b]) => b - a).map(([weight, reps]) => (
                      <li key={weight}>{weight === 0 ? t.noWeight : kg(weight)}<strong>{reps} reps</strong></li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
        </section>
      )}
    </>
  )
}
