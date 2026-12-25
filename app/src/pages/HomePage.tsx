import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, type Texts } from '../lib/i18n'
import Disc from '../components/Disc'
import DiscardedToast from '../components/DiscardedToast'
import Icon from '../components/Icon'
import LogPanel, { type LogKind } from '../components/LogPanel'
import Panel from '../components/Panel'
import Toast, { type ToastData } from '../components/Toast'
import { nextRoutine } from '../lib/cycle'
import { draftFromRecipe, isStarted, loadDraft, newDraft, repTarget, saveDraft, type Draft } from '../lib/draft'
import { localDate } from '../lib/history'
import { fetchPast } from '../lib/pastSets'
import { progressionTargets, weightStep } from '../lib/progression'
import { format } from '../lib/sets'
import { weekDays } from '../lib/week'
import type { Tables } from '../lib/database.types'

type Routine = Pick<Tables<'routines'>, 'id' | 'name' | 'position' | 'active' | 'color'>
type Loaded = {
  routines: Routine[]
  lastRoutineId: string | null
  workouts: { date: string; routine_id: string | null }[]
}
// Lo que se carga desde Inicio: las actividades de la semana y lo último de cada cosa.
type Log = {
  lastActivity: string | null
  kg: number | null
  steps: number | null
  activities: { date: string; activity_types: { name: string } | null }[]
}
type Goal = { id: string; name: string; text: string }

// Los ejercicios de una rutina con el objetivo de hoy. Sin historial muestra el de la receta (3 × 8–12). null = error de red.
async function fetchGoals(routineId: string): Promise<Goal[] | null> {
  const { data, error } = await supabase
    .from('routine_exercises')
    .select('*, exercises(name, equipment, weight_step)')
    .eq('routine_id', routineId)
  if (error) return null
  const draft = draftFromRecipe(newDraft(), routineId, data)
  const past = await Promise.all(draft.exercises.map((e) => fetchPast(e.exercise_id, draft.workout_id)))
  if (past.includes(null)) return null
  return draft.exercises.map((e, i) => {
    const info = data.find((r) => r.exercise_id === e.exercise_id)?.exercises
    const targets = info && progressionTargets(past[i] ?? [], e.exercise_id, routineId, e, weightStep(info))
    const reps = repTarget(e)
    return { id: e.exercise_id, name: info?.name ?? '', text: targets ? format(targets) : reps ? `${e.sets.length} × ${reps}` : '' }
  })
}

export default function HomePage() {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const saved = useLocation().state?.saved === true // lo manda la sesión al guardarse
  const [today] = useState(() => new Date().toLocaleDateString('sv'))
  const [draft] = useState(loadDraft)
  const [data, setData] = useState<Loaded | null>(null) // null = cargando
  const [log, setLog] = useState<Log | null>(null)
  const [goals, setGoals] = useState<Goal[]>([])
  const [choosing, setChoosing] = useState(false)
  const [logging, setLogging] = useState<LogKind | null>(null) // panel de carga abierto
  const [toast, setToast] = useState<ToastData | null>(null)
  const [error, setError] = useState<keyof Texts | null>(null)

  const week = weekDays(today, [], [])
  const [from, to] = [week[0].date, week[6].date]

  async function loadLog() {
    const newest = { ascending: false }
    const [week, last, weight, steps] = await Promise.all([
      supabase.from('activities').select('date, activity_types(name)').gte('date', from).lte('date', to).order('created_at'),
      supabase.from('activities').select('activity_types(name)').order('date', newest).order('created_at', newest).limit(1).maybeSingle(),
      supabase.from('body_weights').select('kg').order('date', newest).order('created_at', newest).limit(1).maybeSingle(),
      supabase.from('daily_steps').select('steps').order('date', newest).limit(1).maybeSingle(),
    ])
    if (week.error || last.error || weight.error || steps.error) return setError('loadError')
    setLog({
      activities: week.data,
      lastActivity: last.data?.activity_types?.name ?? null,
      kg: weight.data?.kg ?? null,
      steps: steps.data?.steps ?? null,
    })
  }

  useEffect(() => {
    loadLog()
    Promise.all([
      supabase.from('routines').select('id, name, position, active, color').order('position'),
      supabase.from('workouts').select('routine_id').not('routine_id', 'is', null)
        .order('date', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle(),
      supabase.from('workouts').select('date, routine_id').gte('date', from).lte('date', to).order('created_at'),
    ]).then(async ([r, last, w]) => {
      if (r.error || last.error || w.error) return setError('loadError')
      const lastRoutineId = last.data?.routine_id ?? null
      setData({ routines: r.data, lastRoutineId, workouts: w.data })
      // Los objetivos llegan después: no hacen falta para empezar.
      const next = nextRoutine(r.data, lastRoutineId)
      const found = next ? await fetchGoals(next.id) : []
      if (found) setGoals(found)
      else setError('loadError')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: solo al abrir
  }, [])

  const routines = data?.routines ?? []
  const next = nextRoutine(routines, data?.lastRoutineId ?? null)
  const started = isStarted(draft)

  const days = weekDays(today, data?.workouts ?? [], log?.activities ?? []).map((d) => {
    const done = [
      ...d.workouts.map((w) => {
        const routine = routines.find((r) => r.id === w.routine_id)
        return { kind: 'workout', name: routine?.name ?? t.freeWorkout, color: routine?.color ?? 'gray' }
      }),
      ...d.activities.map((a) => ({ kind: 'activity', name: a.activity_types?.name ?? t.activity, color: null })),
    ]
    return { date: d.date, done }
  })
  const weekday = (date: string, style: 'long' | 'narrow') => localDate(date).toLocaleDateString(lang, { weekday: style })
  const summary = days.filter((d) => d.done.length).map((d) => `${weekday(d.date, 'long')} ${d.done.map((x) => x.name).join(' + ')}`)
  const trainedToday = data?.workouts.some((w) => w.date === today && w.routine_id) ?? false

  // El borrador se guarda antes de cambiar de pantalla: la sesión lo levanta al abrirse.
  function open(next: Draft) {
    saveDraft(next)
    navigate('/sesion')
  }

  async function startRoutine(routineId: string) {
    setChoosing(false)
    const { data, error } = await supabase.from('routine_exercises').select().eq('routine_id', routineId)
    if (error) return setError('loadError')
    if (data.length === 0) return setError('emptyRoutine')
    open(draftFromRecipe(newDraft(), routineId, data))
  }

  const logRows: { kind: LogKind; label: string; value: string | null | undefined }[] = [
    { kind: 'activity', label: t.activity, value: log?.lastActivity && `${t.last}: ${log.lastActivity}` },
    { kind: 'bodyWeight', label: t.bodyWeight, value: log?.kg?.toLocaleString(lang) },
    { kind: 'steps', label: t.steps, value: log?.steps?.toLocaleString(lang) },
  ]

  return (
    <div className="home">
      <div className="page-head">
        <h1 className="date">{localDate(today).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
        <Link to="/ajustes" className="icon-button" aria-label={t.settings}><Icon name="settings" /></Link>
      </div>
      {error && <p role="alert" className="error">{t[error]}</p>}
      {saved && !error && <p role="status" className="success">{t.workoutSaved}</p>}

      <div className="week" role="img" aria-label={`${t.week}: ${summary.join(', ') || t.nothingYet}`}>
        <div className="bar">
          {days.map(({ date, done: [first] }) => {
            const kind = first?.kind ?? (date === today && next ? 'now' : 'none')
            return <i key={date} className={kind} style={{ '--disc': `var(--${first?.color ?? next?.color ?? 'gray'})` } as CSSProperties} />
          })}
        </div>
        <div className="days">
          {days.map(({ date, done: [first] }) => (
            <div key={date}>
              <b>{weekday(date, 'narrow')}</b>
              <span>{first?.name ?? (date === today ? t.today : '')}</span>
            </div>
          ))}
        </div>
      </div>

      {(data || started) && (
        <section className="next">
          {next && (
            <>
              <h2 className="muted">{trainedToday ? t.nextRoutine : t.todayRoutine}</h2>
              <p className="big">{next.name}</p>
            </>
          )}
          {started ? (
            <Link to="/sesion" className="button">{t.resumeWorkout}</Link>
          ) : (
            <>
              {next && <button className="primary" onClick={() => startRoutine(next.id)}>{t.start}</button>}
              {!next && <p><Link to="/plan/rutinas">{t.noRoutines}</Link></p>}
              <div className="actions">
                {next && <button className="secondary" onClick={() => setChoosing(true)}>{t.otherRoutine}</button>}
                <button className="secondary" onClick={() => open(newDraft())}>{t.freeWorkout}</button>
              </div>
            </>
          )}
          <ul className="goals">
            {goals.map((g) => (
              <li key={g.id}>
                <span>{g.name}</span>
                <span className="num">{g.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="log">
        <h2>{t.log}</h2>
        {logRows.map((r) => (
          <button key={r.kind} type="button" onClick={() => setLogging(r.kind)}>
            <span>{r.label}</span>
            <span className="muted">{r.value}</span>
          </button>
        ))}
      </section>

      {logging && (
        <LogPanel kind={logging} toast={toast} onToast={setToast} onChange={loadLog} onClose={() => setLogging(null)} />
      )}
      {/* Con el panel abierto, el aviso se muestra adentro del panel */}
      <Toast toast={logging ? null : toast} onDone={() => setToast(null)} />
      <DiscardedToast />

      {choosing && (
        <Panel title={t.chooseRoutine} onClose={() => setChoosing(false)}>
          <ul className="list">
            {routines.filter((r) => r.active).map((r) => (
              <li key={r.id}>
                <button className="pick with-disc" onClick={() => startRoutine(r.id)}>
                  <Disc color={r.color} />
                  {r.name}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
