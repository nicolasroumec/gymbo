import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, type Texts } from '../lib/i18n'
import Disc from '../components/Disc'
import DiscardedToast from '../components/DiscardedToast'
import Icon from '../components/Icon'
import Panel from '../components/Panel'
import Toast, { type ToastData } from '../components/Toast'
import { filledFields } from '../lib/activities'
import { isStarted, loadDraft, repeatDraft, saveDraft, setsToNotation, workoutToDraft, type Draft } from '../lib/draft'
import { localDate, readDay } from '../lib/history'
import { restore, type Deleted } from '../lib/restore'
import { format } from '../lib/sets'
import { addMonths } from '../lib/stats'
import { monthDays, weekDays } from '../lib/week'

// Todo lo de un mes, con las series: alcanza para el calendario y para el detalle de cualquier día.
async function fetchMonth(month: string) {
  const [from, to] = [`${month}-01`, `${addMonths(month)}-01`]
  const [workouts, activities] = await Promise.all([
    supabase
      .from('workouts')
      .select('id, date, routine_id, routines(name, color), workout_sets(exercise_id, position, set_number, reps, seconds, weight_kg, set_type, tempo, superset_group, notes, exercises(name))')
      .gte('date', from).lt('date', to).order('created_at'),
    supabase.from('activities').select('*, activity_types(name)').gte('date', from).lt('date', to).order('created_at'),
  ])
  if (workouts.error || activities.error) return null
  return { month, workouts: workouts.data, activities: activities.data }
}

type Month = NonNullable<Awaited<ReturnType<typeof fetchMonth>>>
type Workout = Month['workouts'][number]
type Activity = Month['activities'][number]

// La dirección dice qué se ve: /historial (hoy), /historial/2026-01 (un mes) o /historial/2026-01-08 (un día).
export default function HistoryPage() {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const [today] = useState(() => new Date().toLocaleDateString('sv'))
  const { month, date } = readDay(useParams().date, today)
  const [loaded, setLoaded] = useState<Month | null>(null)
  const [error, setError] = useState<keyof Texts | null>(null)
  const [toast, setToast] = useState<ToastData | null>(null)
  const [version, setVersion] = useState(0) // sumar 1 vuelve a pedir el mes
  const reload = () => setVersion((v) => v + 1)

  useEffect(() => {
    let stale = false // si se cambió de mes antes de que llegue la respuesta, se descarta
    fetchMonth(month).then((data) => {
      if (stale) return
      setError(data ? null : 'loadError')
      if (data) setLoaded(data)
    })
    return () => {
      stale = true
    }
  }, [month, version])

  const data = loaded?.month === month ? loaded : null
  const days = monthDays(month, data?.workouts ?? [], data?.activities ?? [])
  const day = days.find((d) => d?.date === date)
  const workoutName = (w: Workout) => w.routines?.name ?? t.freeWorkout
  const activityName = (a: Activity) => a.activity_types?.name ?? t.activity
  // Referencia de colores: una entrada por rutina usada en el mes.
  const legend = new Map(data?.workouts.map((w) => [workoutName(w), w.routines?.color]))
  const text = (d: string, options: Intl.DateTimeFormatOptions) => localDate(d).toLocaleDateString(lang, options)

  // replace: tocar varios días no llena el botón atrás.
  const show = (target: string) => navigate(`/historial/${target}`, { replace: true })

  function offerUndo(text: string, undo: () => Promise<boolean>) {
    const onUndo = async () => {
      const ok = await undo()
      setToast(ok ? null : { text: t.saveError, onUndo })
      if (ok) reload()
    }
    setToast({ text, onUndo })
  }

  async function removeActivity(id: string) {
    // La base devuelve la fila borrada: Deshacer la vuelve a insertar igual, con su mismo id.
    const { data, error } = await supabase.from('activities').delete().eq('id', id).select().single()
    if (error) return setError('saveError')
    reload()
    offerUndo(t.deleted, async () => !(await supabase.from('activities').insert(data)).error)
  }

  async function removeWorkout(id: string) {
    // Las series se borran solas (on delete cascade): se piden antes, completas, para poder deshacer.
    const sets = await supabase.from('workout_sets').select().eq('workout_id', id)
    const workout = sets.error ? sets : await supabase.from('workouts').delete().eq('id', id).select()
    if (sets.error || workout.error) return setError('saveError')
    const deleted: Deleted = [{ table: 'workouts', rows: workout.data }, { table: 'workout_sets', rows: sets.data }]
    reload()
    offerUndo(t.workoutDeleted, () => restore(deleted))
  }

  return (
    <div className="cols">
      <div>
        <div className="page-head">
          <h1>{t.history}</h1>
          {data && <p className="muted">{t.gym}: {data.workouts.length} · {t.table_activities}: {data.activities.length}</p>}
        </div>
        <div className="month">
          <button type="button" className="icon-button" aria-label={t.previousMonth} onClick={() => show(addMonths(month, -1))}><Icon name="back" /></button>
          <h2 aria-live="polite">{text(`${month}-01`, { month: 'long', year: 'numeric' })}</h2>
          <button type="button" className="icon-button" aria-label={t.nextMonth} onClick={() => show(addMonths(month))}><Icon name="forward" /></button>
        </div>
        {error && <p role="alert" className="error">{t[error]}</p>}

        <div className="calendar">
          {weekDays(today, [], []).map((d) => <span key={d.date} aria-hidden="true">{text(d.date, { weekday: 'narrow' })}</span>)}
          {days.map((d, i) => {
            if (!d) return <span key={i} />
            const names = [...d.workouts.map(workoutName), ...d.activities.map(activityName)]
            return (
              <button
                key={d.date}
                type="button"
                className={d.date === today ? 'today' : undefined}
                aria-pressed={d.date === date}
                aria-current={d.date === today ? 'date' : undefined}
                aria-label={[text(d.date, { weekday: 'long', day: 'numeric', month: 'long' }), ...names].join(', ')}
                disabled={d.date > today && names.length === 0}
                onClick={() => show(d.date)}
              >
                {Number(d.date.slice(8))}
                <span className="marks">
                  {d.workouts.map((w) => <Disc key={w.id} color={w.routines?.color} />)}
                  {d.activities.map((a) => <i key={a.id} />)}
                </span>
              </button>
            )
          })}
        </div>
        {data && (
          <p className="legend">
            {[...legend].map(([name, color]) => <span key={name}><Disc color={color} />{name}</span>)}
            {data.activities.length > 0 && <span><i />{t.activity}</span>}
          </p>
        )}
      </div>

      {data && (
        <section className="day" aria-label={t.dayDetail}>
          {day ? <h2 aria-live="polite">{text(day.date, { weekday: 'long', day: 'numeric' })}</h2> : <p className="muted">{t.pickDay}</p>}
          {day && day.workouts.length + day.activities.length === 0 && <p className="muted">{t.emptyDay}</p>}
          {day?.workouts.map((w) => <WorkoutDetail key={w.id} workout={w} name={workoutName(w)} onRemove={() => removeWorkout(w.id)} />)}
          {day && day.activities.length > 0 && (
            <ul className="entries">
              {day.activities.map((a) => (
                <li key={a.id}>
                  <div>
                    <strong>{activityName(a)}</strong>
                    <div className="muted">
                      {[...filledFields(a).map(([f, v]) => `${t[`field_${f}`]} ${v.toLocaleString(lang)}`), a.notes].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <button type="button" className="secondary" aria-label={`${t.delete}: ${activityName(a)}`} onClick={() => removeActivity(a.id)}>{t.delete}</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <Toast toast={toast} onDone={() => setToast(null)} />
      <DiscardedToast />
    </div>
  )
}

type DetailProps = { workout: Workout; name: string; onRemove: () => Promise<void> }

function WorkoutDetail({ workout: w, name, onRemove }: DetailProps) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [replacing, setReplacing] = useState<Draft | null>(null) // la que reemplazaría a la sesión en curso
  const draft = workoutToDraft(w.id, w.date, w.workout_sets, w.routine_id)
  const names = new Map(w.workout_sets.map((s) => [s.exercise_id, s.exercises?.name]))

  function open(next: Draft) {
    saveDraft(next)
    navigate('/sesion')
  }

  // Si hay otra sesión en curso sin guardar, primero pregunta.
  function openInWorkout(next: Draft) {
    const current = loadDraft()
    if (isStarted(current) && current?.workout_id !== next.workout_id) setReplacing(next)
    else open(next)
  }

  async function remove() {
    setBusy(true)
    await onRemove()
    setBusy(false)
  }

  return (
    <article>
      <h3 className="big">{name}</h3>
      <ul className="goals">
        {draft.exercises.map((ex, i) => {
          const details = [
            ex.superset && `${t.superset} ${ex.superset}`,
            ex.tempo && `${t.tempo}: ${t[`tempo_${ex.tempo}`].toLowerCase()}`,
            ...ex.sets.flatMap((s, j) => {
              const about = [s.set_type && s.set_type !== 'normal' && t[`setType_${s.set_type}`], s.notes].filter(Boolean)
              return about.length ? [`${t.setNumber} ${j + 1}: ${about.join(', ')}`] : []
            }),
          ].filter(Boolean)
          return (
            <li key={i}>
              <div>
                {names.get(ex.exercise_id)}
                {details.length > 0 && <div className="muted small">{details.join(' · ')}</div>}
              </div>
              <span className="num">{format(setsToNotation(ex.sets), '\n')}</span>
            </li>
          )
        })}
      </ul>
      <div className="actions">
        <button type="button" className="secondary" disabled={busy} onClick={() => openInWorkout(repeatDraft(draft, crypto.randomUUID(), new Date().toLocaleDateString('sv')))}>
          {t.repeat}
        </button>
        {/* Editar: misma sesión (mismo id), así al guardar se pisa */}
        <button type="button" className="secondary" disabled={busy} onClick={() => openInWorkout(draft)}>{t.edit}</button>
        <button type="button" className="danger" disabled={busy} onClick={remove}>{t.delete}</button>
      </div>
      {replacing && (
        <Panel title={t.workoutInProgress} onClose={() => setReplacing(null)}>
          <div className="options">
            <p>{t.replaceDraftHint}</p>
            <Link to="/sesion" className="button wide">{t.resumeWorkout}</Link>
            <button type="button" className="danger wide" onClick={() => open(replacing)}>{t.replaceDraft}</button>
          </div>
        </Panel>
      )}
    </article>
  )
}
