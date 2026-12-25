import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, type Texts } from '../lib/i18n'
import type { Deleted } from '../components/DeletedToast'
import Disc from '../components/Disc'
import Icon from '../components/Icon'
import PageHead from '../components/PageHead'
import Panel from '../components/Panel'
import Segmented from '../components/Segmented'
import SetTypeChoices from '../components/SetTypeChoices'
import Toast, { type ToastData } from '../components/Toast'
import { dbErrorKey } from '../lib/dbErrors'
import { filterExercises } from '../lib/exercises'
import { moveItem, nextColor, recipeToItems, ROUTINE_COLORS, toRecipeRows, type RecipeItem, type RoutineColor } from '../lib/routines'
import type { Tables } from '../lib/database.types'

const newItem = (exercise_id: string): RecipeItem => ({
  exercise_id, target_sets: '3', rep_min: '', rep_max: '', default_set_type: 'normal', rest_s: '', superset: '',
})

// Los números de cada ejercicio, a la vista. El resto va en su panel de opciones.
const NUMBER_FIELDS = ['target_sets', 'rep_min', 'rep_max', 'rest_s'] as const

// Alta y edición de una rutina: nombre, color y ejercicios. La ruta /plan/rutinas/nueva es el alta.
export default function RoutineFormPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { id } = useParams()
  const isNew = id === 'nueva'
  // El id de una rutina nueva se decide acá: si guardar se corta a la mitad, reintentar pisa la misma.
  const [routineId] = useState(() => (isNew ? crypto.randomUUID() : id!))
  const [routine, setRoutine] = useState<Pick<Tables<'routines'>, 'name' | 'color' | 'position' | 'active'> | null>(null) // null = cargando
  const [sessions, setSessions] = useState(0)
  const [items, setItems] = useState<RecipeItem[]>([])
  const [catalog, setCatalog] = useState<Tables<'exercises'>[]>([])
  const [query, setQuery] = useState('')
  const [optionsId, setOptionsId] = useState<string | null>(null) // ejercicio con el panel de opciones abierto
  const [toast, setToast] = useState<ToastData | null>(null)
  const [error, setError] = useState<keyof Texts | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    Promise.all([
      supabase.from('routines').select('id, name, color, position, active'),
      supabase.from('routine_exercises').select().eq('routine_id', routineId),
      supabase.from('exercises').select(),
      supabase.from('workouts').select('id', { count: 'exact', head: true }).eq('routine_id', routineId),
    ]).then(([routines, recipe, exercises, workouts]) => {
      const saved = routines.data?.find((r) => r.id === routineId)
      if (routines.error || recipe.error || exercises.error || workouts.error || (!saved && !isNew)) return setError('loadError')
      setRoutine(saved ?? {
        name: '',
        color: nextColor(routines.data.map((r) => r.color)),
        position: Math.max(-1, ...routines.data.map((r) => r.position)) + 1, // al final
        active: true,
      })
      setSessions(workouts.count ?? 0)
      setItems(recipeToItems(recipe.data))
      setCatalog(exercises.data)
    })
  }, [routineId, isNew])

  const names = new Map(catalog.map((e) => [e.id, e.name]))
  const added = new Set(items.map((i) => i.exercise_id))
  const matches = filterExercises(catalog.filter((c) => !added.has(c.id)), query, null, false)
  const optionsIndex = items.findIndex((i) => i.exercise_id === optionsId)
  const options = items[optionsIndex] as RecipeItem | undefined

  function update(index: number, patch: Partial<RecipeItem>) {
    setItems((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  function removeItem(index: number) {
    const item = items[index]
    setOptionsId(null)
    setItems(items.toSpliced(index, 1))
    setToast({
      text: t.exerciseRemoved,
      onUndo: () => {
        setItems((list) => (list.some((x) => x.exercise_id === item.exercise_id) ? list : list.toSpliced(index, 0, item)))
        setToast(null)
      },
    })
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!routine) return
    const name = routine.name.trim()
    if (!name) return setError('requiredName')
    const result = toRecipeRows(routineId, items)
    if ('error' in result) return setError(result.error)
    setSaving(true)
    const saved = await supabase.from('routines').upsert({ ...routine, id: routineId, name })
    // Reemplaza los ejercicios de la rutina. Si algo falla, el formulario sigue en pantalla para reintentar.
    const cleared = saved.error ? saved : await supabase.from('routine_exercises').delete().eq('routine_id', routineId)
    const inserted = cleared.error || result.rows.length === 0 ? cleared : await supabase.from('routine_exercises').insert(result.rows)
    setSaving(false)
    if (inserted.error) return setError(dbErrorKey(inserted.error))
    navigate('/plan')
  }

  async function toggleActive() {
    const { error } = await supabase.from('routines').update({ active: !routine!.active }).eq('id', routineId)
    if (error) return setError('saveError')
    navigate('/plan')
  }

  // Los ejercicios de la rutina se borran solos (on delete cascade): se piden antes, para poder deshacer.
  async function remove() {
    const recipe = await supabase.from('routine_exercises').select().eq('routine_id', routineId)
    if (recipe.error) return setError('saveError')
    const { data, error } = await supabase.from('routines').delete().eq('id', routineId).select()
    if (error) return setError('saveError')
    const deleted: Deleted = [{ table: 'routines', rows: data }, { table: 'routine_exercises', rows: recipe.data }]
    navigate('/plan', { state: { deleted } })
  }

  return (
    <>
      <PageHead title={isNew ? t.newRoutine : t.editRoutine} back="/plan" />
      {error && <p role="alert" className="error">{t[error]}</p>}

      {routine && (
        <>
          {/* Los campos y botones de afuera se asocian con form="routine": así Enter en el buscador no guarda */}
          <form id="routine" onSubmit={save}>
            <label className="field">
              {t.name}
              <input autoComplete="off" placeholder={t.routineNameExample} value={routine.name} onChange={(e) => setRoutine({ ...routine, name: e.target.value })} />
            </label>
          </form>
          <div className="colors" role="group" aria-label={t.color}>
            <span>{t.color}: {t[`color_${routine.color as RoutineColor}`]}</span>
            {ROUTINE_COLORS.map((c) => (
              <button key={c} type="button" className="icon-button" aria-label={t[`color_${c}`]} aria-pressed={c === routine.color} onClick={() => setRoutine({ ...routine, color: c })}>
                <Disc color={c} />
              </button>
            ))}
          </div>

          <h2>{t.routineExercises}</h2>
          {items.length === 0 && <p className="muted">{t.routineExercisesHint}</p>}
          {items.map((item, i) => {
            const name = names.get(item.exercise_id) ?? ''
            const details = [
              item.superset && `${t.superset} ${item.superset}`,
              item.default_set_type !== 'normal' && t[`setType_${item.default_set_type}`],
            ].filter(Boolean)
            return (
              <section key={item.exercise_id} className="recipe-item" aria-label={name}>
                <header>
                  <h3>
                    {name}
                    {details.length > 0 && <span className="muted small">{details.join(' · ')}</span>}
                  </h3>
                  <button type="button" className="icon-button" aria-label={`${t.moveUp}: ${name}`} disabled={i === 0} onClick={() => setItems((list) => moveItem(list, i, -1))}><Icon name="up" /></button>
                  <button type="button" className="icon-button" aria-label={`${t.moveDown}: ${name}`} disabled={i === items.length - 1} onClick={() => setItems((list) => moveItem(list, i, 1))}><Icon name="down" /></button>
                  <button type="button" className="icon-button dots" aria-label={`${t.options}: ${name}`} onClick={() => setOptionsId(item.exercise_id)}><Icon name="dots" /></button>
                </header>
                <div className="numbers">
                  {NUMBER_FIELDS.map((f) => (
                    <label key={f}>
                      {t[`recipe_${f}`]}
                      <input inputMode="numeric" autoComplete="off" value={item[f]} onChange={(e) => update(i, { [f]: e.target.value })} />
                    </label>
                  ))}
                </div>
              </section>
            )
          })}

          {catalog.length === 0 ? (
            <p><Link to="/plan/ejercicios/nuevo">{t.createExerciseFirst}</Link></p>
          ) : (
            <label className="field add-exercise">
              {t.addExercise}
              <input type="search" placeholder={t.searchExercise} value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          )}
          {query && matches.length === 0 && <p className="muted">{t.noMatches}</p>}
          {query && (
            <ul className="list">
              {matches.slice(0, 10).map((e) => (
                <li key={e.id}>
                  <button type="button" className="pick" onClick={() => { setItems((list) => [...list, newItem(e.id)]); setQuery('') }}>{e.name}</button>
                </li>
              ))}
            </ul>
          )}

          <div className="form-actions">
            <button type="submit" form="routine" className="primary wide" disabled={saving}>{saving ? t.saving : t.saveRoutine}</button>
            {!isNew && (
              <>
                <button type="button" className="secondary wide" disabled={saving} onClick={toggleActive}>{routine.active ? t.archive : t.unarchive}</button>
                {/* Con sesiones no se ofrece borrar: quedarían sin nombre ni color */}
                {sessions === 0
                  ? <button type="button" className="danger wide" disabled={saving} onClick={remove}>{t.delete}</button>
                  : <p className="muted small">{t.archiveRoutineHint}</p>}
              </>
            )}
          </div>
        </>
      )}

      {options && (
        <Panel title={names.get(options.exercise_id) ?? ''} onClose={() => setOptionsId(null)}>
          <div className="options">
            <SetTypeChoices value={options.default_set_type} onChange={(default_set_type) => update(optionsIndex, { default_set_type })} />
            <div>
              <Segmented label={t.superset} value={options.superset} onChange={(superset) => update(optionsIndex, { superset })}
                options={[{ value: '', label: t.no }, ...['1', '2', '3', '4'].map((n) => ({ value: n, label: n }))]} />
              <p className="muted small">{t.supersetHelp}</p>
            </div>
            <button type="button" className="primary wide" onClick={() => setOptionsId(null)}>{t.ready}</button>
            <button type="button" className="danger wide" onClick={() => removeItem(optionsIndex)}>{t.removeExercise}</button>
          </div>
        </Panel>
      )}
      <Toast toast={toast} onDone={() => setToast(null)} />
    </>
  )
}
