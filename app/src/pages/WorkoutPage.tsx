import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Disc from '../components/Disc'
import Icon from '../components/Icon'
import Panel from '../components/Panel'
import Segmented from '../components/Segmented'
import Toast, { type ToastData } from '../components/Toast'
import { supabase } from '../lib/supabase'
import { useI18n, type Texts } from '../lib/i18n'
import { filterExercises } from '../lib/exercises'
import {
  draftToRows, emptySet, groupSupersets, isComplete, isStarted, loadDraft, newDraft, nextOpen, openTogether, readSet, repTarget, saveDraft, setCounts, setsFromNotation,
  setsToNotation, setText, SET_TYPES, TEMPOS, toggleDone,
  type Draft, type DraftExercise, type DraftSet, type SetType, type Tempo,
} from '../lib/draft'
import { fetchPast } from '../lib/pastSets'
import { previousSets, type PastSet } from '../lib/previous'
import { acceptTargets, progressionTargets, weightStep } from '../lib/progression'
import { useRest } from '../lib/rest'
import { sessionRecords, type RecordSet } from '../lib/records'
import { format, parse } from '../lib/sets'
import { formatTimestamp } from '../lib/video'
import type { Tables } from '../lib/database.types'

// Descanso cuando la receta no dice nada (o es una sesión libre).
const REST_S = 90

type RecordRow = RecordSet & { exercise_id: string }

// Todas las series efectivas de un ejercicio, para los récords. Paginado: Supabase devuelve hasta 1000 filas por consulta.
async function fetchRecordSets(exerciseId: string, workoutId: string): Promise<RecordRow[] | null> {
  const rows: RecordRow[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('workout_sets')
      .select('exercise_id, reps, weight_kg, set_type')
      .eq('exercise_id', exerciseId)
      .neq('workout_id', workoutId)
      .neq('set_type', 'warmup')
      .not('reps', 'is', null)
      .order('id')
      .range(from, from + 999)
    if (error) return null
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

// "Anterior" y récords de un ejercicio, sin contar la sesión que se está cargando. null = error de red.
async function fetchHistory(exerciseId: string, workoutId: string) {
  const [past, records] = await Promise.all([fetchPast(exerciseId, workoutId), fetchRecordSets(exerciseId, workoutId)])
  return past && records ? { past, records } : null
}

export default function WorkoutPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const rest = useRest()
  const [draft, setDraft] = useState<Draft>(() => loadDraft() ?? newDraft())
  const [catalog, setCatalog] = useState<Tables<'exercises'>[]>([])
  const [past, setPast] = useState<PastSet[]>([])
  const [records, setRecords] = useState<RecordRow[]>([])
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState<keyof Texts | null>(null)
  const [saving, setSaving] = useState(false)
  const [routine, setRoutine] = useState<{ name: string; color: string } | null>(null)
  // El ejercicio abierto (con los de su superserie); null = todos plegados.
  const [openId, setOpenId] = useState(() => nextOpen(draft.exercises, null))
  const shownId = useRef(openId)
  // Panel abierto: las opciones de un ejercicio o, con set, las de una de sus series.
  const [panel, setPanel] = useState<{ exerciseId: string; set?: number } | null>(null)
  const [finishing, setFinishing] = useState(false) // resumen de Terminar abierto
  const [toast, setToast] = useState<ToastData | null>(null)

  // Cada cambio queda en localStorage: si se corta la señal o se cierra la pestaña, no se pierde nada.
  useEffect(() => saveDraft(draft), [draft])

  // Al abrirse otro ejercicio, se lo trae a la vista y se le da el foco: el botón que se tocó ya no está en pantalla.
  useEffect(() => {
    if (openId === shownId.current) return
    shownId.current = openId
    const section = document.getElementById(`ex-${openId}`)
    section?.scrollIntoView({ block: 'nearest' })
    section?.querySelector('h2')?.focus({ preventScroll: true })
  }, [openId])

  // Solo al abrir: después cada ejercicio trae su historial al agregarlo.
  useEffect(() => {
    supabase.from('exercises').select().then(({ data, error }) => (error ? setMessage('loadError') : setCatalog(data)))
    if (draft.routine_id) {
      supabase.from('routines').select('name, color').eq('id', draft.routine_id).maybeSingle()
        .then(({ data, error }) => (error ? setMessage('loadError') : setRoutine(data)))
    }
    Promise.all(draft.exercises.map((e) => fetchHistory(e.exercise_id, draft.workout_id))).then((results) => {
      if (results.includes(null)) setMessage('loadError')
      setPast(results.flatMap((r) => r?.past ?? []))
      setRecords(results.flatMap((r) => r?.records ?? []))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: solo al montar
  }, [])

  // "Anterior" prioriza la última vez de la misma rutina.
  const previous = previousSets(past, draft.routine_id ?? null)

  const added = new Set(draft.exercises.map((e) => e.exercise_id))
  const matches = filterExercises(catalog.filter((c) => !added.has(c.id)), query, null, false)

  async function addExercise(id: string) {
    setQuery('')
    const history = await fetchHistory(id, draft.workout_id)
    if (!history) setMessage('loadError')
    // Si ya estaba (se quitó y se vuelve a agregar), se reemplaza: con las series repetidas, el objetivo saldría mal.
    setPast((p) => [...p.filter((s) => s.exercise_id !== id), ...(history?.past ?? [])])
    setRecords((r) => [...r.filter((s) => s.exercise_id !== id), ...(history?.records ?? [])])
    // Arranca con las filas de la vez anterior y sus tipos (el calentamiento vuelve a ser calentamiento). set_type viene validado por la base.
    const prevSets = previousSets(history?.past ?? [], null).get(id) ?? []
    const sets = prevSets.length ? prevSets.map((p) => emptySet(p.set_type as SetType)) : [emptySet()]
    setDraft((d) => ({ ...d, exercises: [...d.exercises, { exercise_id: id, sets }] }))
    setOpenId(id)
  }

  function updateExercise(index: number, patch: Partial<DraftExercise>) {
    setDraft((d) => {
      const exercises = d.exercises.map((e, i) => (i === index ? { ...e, ...patch } : e))
      return { ...d, exercises: 'superset' in patch ? groupSupersets(exercises) : exercises }
    })
  }

  // Atajo: "8-6-4 x 20" reemplaza la grilla del ejercicio, con todas las series hechas.
  function applyNotation(index: number, form: HTMLFormElement) {
    const parsed = parse(String(new FormData(form).get('notation') ?? ''))
    if (!parsed || parsed.length === 0) return setMessage('invalidNotation')
    const ex = draft.exercises[index]
    const exercises = draft.exercises.with(index, { ...ex, sets: setsFromNotation(ex.sets, parsed) })
    setDraft({ ...draft, exercises })
    closePanel()
    setOpenId(nextOpen(exercises, ex.exercise_id))
  }

  function closePanel() {
    setPanel(null)
    setFinishing(false)
    setMessage(null)
  }

  // Quitar es inmediato y se deshace desde el aviso. Deshacer reinserta solo lo quitado: lo cargado mientras tanto queda.
  function removeExercise(index: number) {
    const ex = draft.exercises[index]
    const exercises = draft.exercises.toSpliced(index, 1)
    setDraft({ ...draft, exercises })
    closePanel()
    setOpenId(nextOpen(exercises, null))
    setToast({
      text: t.exerciseRemoved,
      onUndo: () => {
        // Si mientras tanto se volvió a agregar a mano, no se duplica.
        setDraft((d) => d.exercises.some((e) => e.exercise_id === ex.exercise_id) ? d : { ...d, exercises: groupSupersets(d.exercises.toSpliced(index, 0, ex)) })
        setOpenId(ex.exercise_id)
        setToast(null)
      },
    })
  }

  function removeSet(index: number, setIndex: number) {
    const ex = draft.exercises[index]
    const removed = ex.sets[setIndex]
    updateExercise(index, { sets: ex.sets.toSpliced(setIndex, 1) })
    closePanel()
    setToast({
      text: t.setRemoved,
      onUndo: () => {
        setDraft((d) => ({
          ...d,
          exercises: d.exercises.map((e) => (e.exercise_id === ex.exercise_id ? { ...e, sets: e.sets.toSpliced(setIndex, 0, removed) } : e)),
        }))
        setToast(null)
      },
    })
  }

  // Limpia el borrador y sale: a Inicio, o al detalle si se estaba corrigiendo una sesión guardada.
  // Se guarda directo y no con setDraft: al cambiar de pantalla, el efecto que persiste el borrador no llega a correr.
  // Si se descartó, la pantalla siguiente ofrece deshacerlo.
  function leave(state: { saved: true } | { discarded: Draft }) {
    saveDraft(newDraft())
    rest.stop()
    navigate(draft.editing ? `/historial/${draft.workout_id}` : '/', { replace: true, state })
  }

  async function save() {
    if (!draft.date) return setMessage('invalidDate')
    const result = draftToRows(draft)
    if ('error' in result) return setMessage(result.error)
    setSaving(true)
    setMessage(null)
    // Pisa la sesión y sus series: si un intento anterior se cortó a la mitad, reintentar no duplica nada.
    const workout = await supabase.from('workouts').upsert({ id: draft.workout_id, date: draft.date, routine_id: draft.routine_id ?? null })
    const cleared = workout.error ? workout : await supabase.from('workout_sets').delete().eq('workout_id', draft.workout_id)
    const inserted = cleared.error ? cleared : await supabase.from('workout_sets').insert(result.rows)
    setSaving(false)
    if (inserted.error) return setMessage('saveError')
    // Recién con el OK de Supabase se descarta el borrador.
    leave({ saved: true })
  }

  // Marca o desmarca una serie. Al completar el ejercicio (o su superserie) se abre el siguiente.
  function tick(index: number, setIndex: number, prev: PastSet | undefined) {
    const ex = draft.exercises[index]
    const next = toggleDone(ex.sets[setIndex], prev)
    if (next.done && !readSet(next)) {
      setMessage('needReps')
      document.getElementById(`reps-${ex.exercise_id}-${setIndex}`)?.focus()
      return
    }
    const sets = ex.sets.map((s, k) => (k === setIndex ? next : s))
    const exercises = draft.exercises.map((e, k) => (k === index ? { ...e, sets } : e))
    setDraft({ ...draft, exercises })
    setMessage(null)
    if (!next.done) return
    rest.start(ex.rest_s ?? REST_S)
    setOpenId(nextOpen(exercises, ex.exercise_id))
  }

  // Para cada serie del ejercicio, si es récord.
  const recordFlags = (ex: DraftExercise) =>
    sessionRecords(records.filter((r) => r.exercise_id === ex.exercise_id), ex.sets.map((s) => {
      const values = s.done ? readSet(s) : null
      return values && { ...values, set_type: s.set_type ?? 'normal' }
    }))
  const counts = setCounts(draft.exercises)

  const panelIndex = draft.exercises.findIndex((e) => e.exercise_id === panel?.exerciseId)
  const panelExercise = draft.exercises[panelIndex] as DraftExercise | undefined
  const panelSet = panel?.set === undefined ? undefined : panelExercise?.sets[panel.set]
  const panelName = catalog.find((c) => c.id === panel?.exerciseId)?.name ?? ''

  function updatePanelSet(patch: Partial<DraftSet>) {
    if (!panelExercise || !panelSet || panel?.set === undefined) return
    updateExercise(panelIndex, { sets: panelExercise.sets.with(panel.set, { ...panelSet, ...patch }) })
  }

  const open = new Set(openTogether(draft.exercises, openId).map((e) => e.exercise_id))
  const completed = draft.exercises.filter(isComplete).length
  const total = draft.exercises.length
  const anyDone = draft.exercises.some((e) => e.sets.some((s) => s.done))

  return (
    <main className="session">
      <header>
        <Link to={draft.editing ? `/historial/${draft.workout_id}` : '/'} className="icon-button" aria-label={t.backKeepsWorkout}>
          <Icon name="back" />
        </Link>
        <h1>{draft.editing && `${t.edit}: `}{routine?.name ?? t.freeWorkout}</h1>
        {isStarted(draft) && <button type="button" className="secondary" onClick={() => setFinishing(true)}>{t.finish}</button>}
      </header>
      {message && !panel && !finishing && <p role="alert" className="error">{t[message]}</p>}

      {total > 0 && (
        <>
          <div className="progress" aria-hidden="true" style={{ '--disc': `var(--${routine?.color ?? 'gray'})` } as CSSProperties}>
            <i style={{ width: `${(completed / total) * 100}%` }} />
          </div>
          <p className="muted small">{completed} {t.of} {total} {t.exercises.toLowerCase()}</p>
        </>
      )}
      {total > 0 && !anyDone && <p className="hint">{t.firstSetHint}</p>}

      {draft.exercises.map((ex, i) => {
        const info = catalog.find((c) => c.id === ex.exercise_id)
        const reps = repTarget(ex)
        const startsSuperset = ex.superset != null && draft.exercises[i - 1]?.superset !== ex.superset
        const supersetNote = startsSuperset && <p className="superset-note">{t.supersetHint}</p>

        if (!open.has(ex.exercise_id)) {
          const complete = isComplete(ex)
          return (
            <Fragment key={ex.exercise_id}>
              {supersetNote}
              <h2 className="exercise-row">
                <button type="button" aria-expanded="false" onClick={() => setOpenId(ex.exercise_id)}>
                  <span className="name">
                    {complete ? <Icon name="check" /> : <Disc color={routine?.color} />}
                    {info?.name}
                    {complete && <span className="sr-only">{t.completed}</span>}
                  </span>
                  <span className="num">{complete ? format(setsToNotation(ex.sets)) : reps ? `${ex.sets.length} × ${reps}` : ''}</span>
                </button>
              </h2>
            </Fragment>
          )
        }

        const prev = previous.get(ex.exercise_id) ?? []
        const targets = info ? progressionTargets(past, ex.exercise_id, draft.routine_id ?? null, ex, weightStep(info)) : null
        const isRecord = recordFlags(ex)
        const details = [reps && `${reps} ${t.reps.toLowerCase()}`, ex.tempo && `${t.tempo}: ${t[`tempo_${ex.tempo}`].toLowerCase()}`, info?.notes]
        return (
          <Fragment key={ex.exercise_id}>
            {supersetNote}
            <section className="exercise" id={`ex-${ex.exercise_id}`}>
              <header>
                <h2 tabIndex={-1}>{info?.name}</h2>
                <button type="button" className="icon-button dots" aria-label={`${t.options}: ${info?.name ?? ''}`}
                  onClick={() => setPanel({ exerciseId: ex.exercise_id })}>
                  <Icon name="dots" />
                </button>
              </header>
              <p className="muted small">{details.filter(Boolean).join(' · ')}</p>
              {targets && ex.sets.some((s) => !s.done) && (
                <button type="button" className="use-target" onClick={() => updateExercise(i, { sets: acceptTargets(ex.sets, targets) })}>
                  <span>{t.target} <span className="num">{format(targets)}</span></span>
                  <strong>{t.useTarget}</strong>
                </button>
              )}
              <div className="grid">
                <span>{t.setNumber}</span>
                <span>{t.previous}</span>
                <span>{t.kg}</span>
                <span>{t.reps}</span>
                <span />
                {ex.sets.map((s, j) => {
                  const p = prev.find((x) => x.set_number === j + 1)
                  const pv = setText(p)
                  const update = (next: DraftSet) => updateExercise(i, { sets: ex.sets.map((x, k) => (k === j ? next : x)) })
                  const type = s.set_type ?? 'normal'
                  return (
                    <Fragment key={j}>
                      <button type="button" className="set-type" aria-label={`${t.setNumber} ${j + 1}: ${t[`setType_${type}`]}. ${t.options}`}
                        onClick={() => setPanel({ exerciseId: ex.exercise_id, set: j })}>
                        {j + 1}
                      </button>
                      <div className="previous">
                        <span className="num">{!p ? '–' : pv.kg ? `${pv.kg} × ${pv.reps}` : pv.reps}</span>
                        {type !== 'normal' && <span>{t[`setType_${type}`]}</span>}
                        {s.notes?.trim() && <span>{t.withNote}</span>}
                        {isRecord[j] && <strong>{t.newRecord}</strong>}
                      </div>
                      <input inputMode="decimal" autoComplete="off" aria-label={`${t.kg}, ${t.setNumber} ${j + 1}`} placeholder={pv.kg} value={s.kg}
                        onChange={(e) => update({ ...s, kg: e.target.value })} />
                      <input id={`reps-${ex.exercise_id}-${j}`} inputMode="numeric" autoComplete="off" aria-label={`${t.reps}, ${t.setNumber} ${j + 1}`}
                        placeholder={pv.reps} value={s.reps} onChange={(e) => update({ ...s, reps: e.target.value })} />
                      <button type="button" className="tick" aria-pressed={s.done} aria-label={`${t.setNumber} ${j + 1} ${t.done.toLowerCase()}`}
                        onClick={() => tick(i, j, p)}>
                        <Icon name="check" />
                      </button>
                    </Fragment>
                  )
                })}
              </div>
              <button type="button" className="secondary wide" onClick={() => updateExercise(i, { sets: [...ex.sets, emptySet()] })}>{t.addSet}</button>
            </section>
          </Fragment>
        )
      })}

      {total > 0 && completed === total && (
        <div className="hint">
          <p role="status">{t.allDone}</p>
          <button type="button" className="primary wide" onClick={() => setFinishing(true)}>{t.finishWorkout}</button>
        </div>
      )}

      <div className="add-exercise">
        <input type="search" placeholder={t.addExercise} aria-label={t.addExercise} value={query}
          onChange={(e) => setQuery(e.target.value)} />
        {total === 0 && !query && <p className="muted small">{t.addFirstExercise}</p>}
        {query && matches.length === 0 && <p className="muted">{t.noMatches}</p>}
        {query && (
          <ul className="list">
            {matches.slice(0, 10).map((e) => (
              <li key={e.id}>
                <button className="pick" onClick={() => addExercise(e.id)}>{e.name}</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {rest.left !== null && (
        <>
          <div className="rest-spacer" />
          <div className="rest" role="timer">
            <span>{t.rest} <b className="num">{formatTimestamp(rest.left)}</b></span>
            <button onClick={() => rest.adjust(-15)} aria-label={`−15 ${t.seconds}`}>−15</button>
            <button onClick={() => rest.adjust(15)} aria-label={`+15 ${t.seconds}`}>+15</button>
            <button onClick={rest.stop}>{t.skip}</button>
          </div>
        </>
      )}

      {panel && panelExercise && !panelSet && (
        <Panel title={panelName} onClose={closePanel}>
          <div className="options">
            <div>
              <Segmented<Tempo | ''>
                label={t.tempo}
                value={panelExercise.tempo ?? ''}
                onChange={(tempo) => updateExercise(panelIndex, { tempo: tempo || null })}
                options={[{ value: '', label: t.tempoNone }, ...TEMPOS.map((x) => ({ value: x, label: t[`tempo_${x}`] }))]}
              />
              <p className="muted small">{t.tempoHint}</p>
            </div>
            <div>
              <Segmented
                label={t.superset}
                value={String(panelExercise.superset ?? '')}
                onChange={(n) => updateExercise(panelIndex, { superset: n ? Number(n) : null })}
                options={[{ value: '', label: t.no }, ...['1', '2', '3', '4'].map((n) => ({ value: n, label: n }))]}
              />
              <p className="muted small">{t.supersetHelp}</p>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); applyNotation(panelIndex, e.currentTarget) }}>
              <label htmlFor="notation">{t.notation}</label>
              <div className="notation">
                <input id="notation" name="notation" autoComplete="off" placeholder={format(setsToNotation(panelExercise.sets)) || t.notationExample} />
                <button type="submit" className="secondary">{t.apply}</button>
              </div>
              {message && <p role="alert" className="error">{t[message]}</p>}
              <p className="muted small">{t.notationHint}</p>
            </form>
            <button type="button" className="primary wide" onClick={closePanel}>{t.ready}</button>
            <button type="button" className="danger wide" onClick={() => removeExercise(panelIndex)}>{t.removeExercise}</button>
          </div>
        </Panel>
      )}

      {panel?.set !== undefined && panelSet && (
        <Panel title={`${t.setNumber} ${panel.set + 1}`} onClose={closePanel}>
          <div className="options">
            <fieldset className="choices">
              <legend>{t.defaultSetType}</legend>
              {SET_TYPES.map((type) => (
                <label key={type}>
                  <input type="radio" name="set-type" checked={(panelSet.set_type ?? 'normal') === type} onChange={() => updatePanelSet({ set_type: type })} />
                  <span>
                    <strong>{t[`setType_${type}`]}</strong>
                    <span className="muted small">{t[`setHelp_${type}`]}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <label className="field">
              {t.note}
              <input autoComplete="off" value={panelSet.notes ?? ''} onChange={(e) => updatePanelSet({ notes: e.target.value })} />
            </label>
            <button type="button" className="primary wide" onClick={closePanel}>{t.ready}</button>
            <button type="button" className="danger wide" onClick={() => removeSet(panelIndex, panel.set!)}>{t.removeSet}</button>
          </div>
        </Panel>
      )}
      {finishing && (
        <Panel title={draft.editing ? t.saveChanges : t.finishWorkout} onClose={closePanel}>
          <div className="options">
            <dl className="summary">
              <div><dt>{t.setsDone}</dt><dd className="num">{counts.done} {t.of} {counts.total}</dd></div>
              <div><dt>{t.records}</dt><dd className="num">{draft.exercises.flatMap(recordFlags).filter(Boolean).length}</dd></div>
            </dl>
            {counts.done < counts.total && <p className="muted small">{t.undoneNotSaved}</p>}
            <label className="field">
              {t.date}
              <input type="date" value={draft.date} onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))} />
            </label>
            {message && <p role="alert" className="error">{t[message]}</p>}
            <button type="button" className="primary wide" onClick={save} disabled={saving}>{saving ? t.saving : t.saveWorkout}</button>
            <button type="button" className="danger wide" onClick={() => leave({ discarded: draft })} disabled={saving}>
              {draft.editing ? t.cancelEdit : t.discardWorkout}
            </button>
          </div>
        </Panel>
      )}
      <Toast toast={toast} onDone={() => setToast(null)} />
    </main>
  )
}
