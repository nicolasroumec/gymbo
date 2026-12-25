import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, type Texts } from '../lib/i18n'
import { EQUIPMENT, toExerciseRow, type Equipment, type ExerciseForm } from '../lib/exercises'
import { formatTimestamp, parseTimestamp, videoLink } from '../lib/video'
import { dbErrorKey } from '../lib/dbErrors'
import type { Deleted } from '../components/DeletedToast'
import PageHead from '../components/PageHead'
import type { Tables } from '../lib/database.types'

const empty: ExerciseForm = {
  name: '',
  muscleGroupId: '',
  equipment: '',
  weightStep: '',
  videoUrl: '',
  videoStart: '',
  notes: '',
}

export default function ExerciseFormPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { id } = useParams() // sin id = alta
  const [form, setForm] = useState(empty)
  const [groups, setGroups] = useState<Tables<'muscle_groups'>[]>([])
  const [loaded, setLoaded] = useState(!id)
  const [error, setError] = useState<keyof Texts | null>(null)
  const [saving, setSaving] = useState(false)
  const [archived, setArchived] = useState(false)

  useEffect(() => {
    supabase
      .from('muscle_groups')
      .select()
      .order('name')
      .then(({ data, error }) => (error ? setError('loadError') : setGroups(data)))
    if (!id) return
    supabase
      .from('exercises')
      .select()
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) return setError('loadError')
        setForm({
          name: data.name,
          muscleGroupId: data.muscle_group_id,
          equipment: (data.equipment ?? '') as Equipment | '',
          weightStep: data.weight_step?.toString() ?? '',
          videoUrl: data.video_url ?? '',
          videoStart: data.video_start_s === null ? '' : formatTimestamp(data.video_start_s),
          notes: data.notes ?? '',
        })
        setArchived(data.archived)
        setLoaded(true)
      })
  }, [id])

  // Un solo handler para todos los campos: el name del input dice qué clave cambia.
  function set(e: { target: { name: string; value: string } }) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const result = toExerciseRow(form)
    if ('error' in result) return setError(result.error)
    setSaving(true)
    const query = id
      ? supabase.from('exercises').update(result.row).eq('id', id)
      : supabase.from('exercises').insert(result.row)
    const { error } = await query
    setSaving(false)
    // Si falla, el formulario queda como está para reintentar.
    if (error) return setError(dbErrorKey(error))
    navigate('/plan/ejercicios')
  }

  // En uso (con series o en una rutina) lo rechaza la base (on delete restrict) y dbErrorKey avisa que se archive.
  async function remove() {
    const { data, error } = await supabase.from('exercises').delete().eq('id', id!).select()
    if (error) return setError(dbErrorKey(error))
    const deleted: Deleted = [{ table: 'exercises', rows: data }]
    navigate('/plan/ejercicios', { state: { deleted } })
  }

  async function toggleArchived() {
    const { error } = await supabase.from('exercises').update({ archived: !archived }).eq('id', id!)
    if (error) return setError(dbErrorKey(error))
    navigate('/plan/ejercicios')
  }

  // Grupos activos, más el del ejercicio aunque esté archivado.
  const options = groups.filter((g) => !g.archived || g.id === form.muscleGroupId)
  const hasMore = Boolean(form.weightStep || form.videoUrl || form.videoStart || form.notes)
  // Link de prueba con el minuto, para comprobar que arranca donde querés.
  const link = videoLink(form.videoUrl, parseTimestamp(form.videoStart))

  return (
    <>
      <PageHead title={id ? t.editExercise : t.newExercise} back="/plan/ejercicios" />
      {error && <p role="alert" className="error">{t[error]}</p>}
      {loaded && (
        <form className="settings" noValidate onSubmit={save}>
          <label>
            {t.name}
            <input name="name" required value={form.name} onChange={set} />
          </label>
          <label>
            {t.muscleGroup}
            <select name="muscleGroupId" required value={form.muscleGroupId} onChange={set}>
              <option value="" disabled>—</option>
              {options.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </label>
          {groups.length === 0 && <Link to="/plan/grupos">{t.createGroupsFirst}</Link>}
          <label>
            {t.equipment}
            <select name="equipment" value={form.equipment} onChange={set}>
              <option value="">—</option>
              {EQUIPMENT.map((eq) => (
                <option key={eq} value={eq}>{t[`equipment_${eq}`]}</option>
              ))}
            </select>
          </label>
          <details open={hasMore}>
            <summary>{t.moreExerciseOptions}</summary>
            <div className="settings">
              <label>
                {t.weightStep}
                <input name="weightStep" inputMode="decimal" value={form.weightStep} onChange={set} />
                <span className="muted small">{t.weightStepHint}</span>
              </label>
              <label>
                {t.videoUrl}
                <input name="videoUrl" type="url" inputMode="url" value={form.videoUrl} onChange={set} />
              </label>
              <label>
                {t.videoStart}
                {/* sin inputMode numérico: ese teclado no tiene ":" en iPhone */}
                <input name="videoStart" placeholder="m:ss" value={form.videoStart} onChange={set} />
              </label>
              {link && (
                <a href={link} target="_blank" rel="noreferrer">
                  {t.watchVideo}
                </a>
              )}
              <label>
                {t.notes}
                <textarea name="notes" rows={2} value={form.notes} onChange={set} />
                <span className="muted small">{t.notesHint}</span>
              </label>
            </div>
          </details>
          <button type="submit" className="primary wide" disabled={saving}>{saving ? t.saving : t.save}</button>
          {id && (
            <>
              <button type="button" className="secondary wide" onClick={toggleArchived}>
                {archived ? t.unarchive : t.archive}
              </button>
              <button type="button" className="danger wide" onClick={remove}>{t.delete}</button>
            </>
          )}
        </form>
      )}
    </>
  )
}
