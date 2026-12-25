import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import DeletedToast from '../components/DeletedToast'
import { filterExercises } from '../lib/exercises'
import type { Tables } from '../lib/database.types'

export default function ExercisesPage() {
  const { t } = useI18n()
  const [exercises, setExercises] = useState<Tables<'exercises'>[] | null>(null) // null = cargando
  const [groups, setGroups] = useState<Tables<'muscle_groups'>[]>([])
  const [error, setError] = useState(false)
  const [query, setQuery] = useState('')
  const [groupId, setGroupId] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  async function load() {
    // Las dos consultas en paralelo, como Task.WhenAll.
    const [ex, gr] = await Promise.all([
      supabase.from('exercises').select(),
      supabase.from('muscle_groups').select().order('name'),
    ])
    if (ex.error || gr.error) return setError(true)
    setError(false)
    setExercises(ex.data)
    setGroups(gr.data)
  }

  useEffect(() => {
    load()
  }, [])

  const groupName = new Map(groups.map((g) => [g.id, g.name]))
  const visible = filterExercises(exercises ?? [], query, groupId, showArchived)

  return (
    <>
      {error && <p role="alert" className="error">{t.loadError}</p>}
      {exercises && exercises.length > 0 && (
        <div className="filters">
          <input type="search" placeholder={t.searchExercise} aria-label={t.searchExercise} value={query} onChange={(e) => setQuery(e.target.value)} />
          <select value={groupId ?? ''} aria-label={t.muscleGroup} onChange={(e) => setGroupId(e.target.value || null)}>
            <option value="">{t.allGroups}</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
      )}
      <Link to="/plan/ejercicios/nuevo" className="button wide">{t.newExercise}</Link>

      {exercises && visible.length === 0 && <p className="muted">{exercises.length ? t.noMatches : t.noExercises}</p>}
      <ul className="plan-list">
        {visible.map((e) => (
          <li key={e.id} className={e.archived ? 'archived' : undefined}>
            <Link to={`/plan/ejercicios/${e.id}`}>
              <span>
                <strong>{e.name}</strong>
                <span className="muted">{groupName.get(e.muscle_group_id)}{e.archived && ` · ${t.archived}`}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {exercises?.some((e) => e.archived) && (
        <label className="check">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          {t.showArchived}
        </label>
      )}
      <p><Link to="/plan/grupos">{t.editGroups}</Link></p>
      <DeletedToast onRestored={load} />
    </>
  )
}
