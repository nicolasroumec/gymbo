import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, type Texts } from '../lib/i18n'
import DeletedToast from '../components/DeletedToast'
import Disc from '../components/Disc'
import Icon from '../components/Icon'
import { moveItem, positionChanges } from '../lib/routines'

// La consulta va aparte para que el tipo de cada fila salga de ella.
const fetchRoutines = () =>
  supabase.from('routines').select('id, name, color, position, active, routine_exercises(count)').order('position').order('created_at')
type Routine = NonNullable<Awaited<ReturnType<typeof fetchRoutines>>['data']>[number]

export default function RoutinesPage() {
  const { t } = useI18n()
  const [routines, setRoutines] = useState<Routine[] | null>(null) // null = cargando
  const [error, setError] = useState<keyof Texts | null>(null)

  async function load() {
    const { data, error } = await fetchRoutines()
    if (error) setError('loadError')
    else setRoutines(data)
  }

  useEffect(() => {
    load()
  }, [])

  const active = routines?.filter((r) => r.active) ?? []
  const archived = routines?.filter((r) => !r.active) ?? []

  // Reordenar: se mueve entre las activas y se guardan solo las filas que cambiaron de lugar.
  async function move(index: number, delta: -1 | 1) {
    const changes = positionChanges([...moveItem(active, index, delta), ...archived])
    const results = await Promise.all(changes.map((c) => supabase.from('routines').update({ position: c.position }).eq('id', c.id)))
    setError(results.some((r) => r.error) ? 'saveError' : null)
    await load()
  }

  const link = (r: Routine) => (
    <Link to={`/plan/rutinas/${r.id}`}>
      <Disc color={r.color} />
      <span>
        <strong>{r.name}</strong>
        <span className="muted">{t.exercises}: {r.routine_exercises[0]?.count ?? 0}</span>
      </span>
    </Link>
  )

  return (
    <>
      {error && <p role="alert" className="error">{t[error]}</p>}
      {routines && <p className="muted">{active.length ? t.routinesHint : t.noRoutinesYet}</p>}
      <ul className="plan-list">
        {active.map((r, i) => (
          <li key={r.id}>
            {link(r)}
            <button type="button" className="icon-button" aria-label={`${t.moveUp}: ${r.name}`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" /></button>
            <button type="button" className="icon-button" aria-label={`${t.moveDown}: ${r.name}`} disabled={i === active.length - 1} onClick={() => move(i, 1)}><Icon name="down" /></button>
          </li>
        ))}
      </ul>
      <Link to="/plan/rutinas/nueva" className="button wide">{t.newRoutine}</Link>
      {archived.length > 0 && (
        <details>
          <summary>{t.archivedRoutines}</summary>
          <ul className="plan-list">{archived.map((r) => <li key={r.id}>{link(r)}</li>)}</ul>
        </details>
      )}
      <DeletedToast onRestored={load} />
    </>
  )
}
