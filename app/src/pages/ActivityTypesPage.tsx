import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n, type Texts } from '../lib/i18n'
import PageHead from '../components/PageHead'
import Panel from '../components/Panel'
import Toast, { type ToastData } from '../components/Toast'
import { ACTIVITY_FIELDS, suggestedActivityTypes, toggleField, type ActivityField } from '../lib/activities'
import { dbErrorKey } from '../lib/dbErrors'
import type { Tables } from '../lib/database.types'

type ActivityType = Tables<'activity_types'>
type Form = { id?: string; name: string; fields: string[]; archived: boolean } // sin id = alta

export default function ActivityTypesPage() {
  const { t, lang } = useI18n()
  const [types, setTypes] = useState<ActivityType[] | null>(null) // null = cargando
  const [form, setForm] = useState<Form | null>(null) // panel abierto
  const [toast, setToast] = useState<ToastData | null>(null)
  const [error, setError] = useState<keyof Texts | null>(null)

  async function load() {
    const { data, error } = await supabase.from('activity_types').select().order('name')
    if (error) setError('loadError')
    else setTypes(data)
  }

  useEffect(() => {
    load()
  }, [])

  // Toda escritura pasa por acá: con error, el panel sigue abierto con lo escrito; si no, se cierra y recarga.
  async function run(query: PromiseLike<{ error: { code?: string } | null }>) {
    const { error } = await query
    setError(dbErrorKey(error))
    if (error) return
    setForm(null)
    await load()
  }

  function open(next: Form | null) {
    setError(null)
    setForm(next)
  }

  function save(e: FormEvent) {
    e.preventDefault()
    if (!form?.name.trim()) return setError('requiredName')
    const row = { name: form.name.trim(), fields: form.fields }
    run(form.id ? supabase.from('activity_types').update(row).eq('id', form.id) : supabase.from('activity_types').insert(row))
  }

  async function remove(id: string) {
    const { data, error } = await supabase.from('activity_types').delete().eq('id', id).select().single()
    if (error) return setError(dbErrorKey(error))
    open(null)
    load()
    const undo = async () => {
      const { error } = await supabase.from('activity_types').insert(data)
      setToast(error ? { text: t.saveError, onUndo: undo } : null)
      if (!error) load()
    }
    setToast({ text: t.deleted, onUndo: undo })
  }

  return (
    <>
      <PageHead title={t.activityTypes} back="/ajustes" />
      {error && !form && <p role="alert" className="error">{t[error]}</p>}
      <p className="muted">{t.activityTypesHint}</p>
      {types?.length === 0 && (
        <button type="button" className="primary wide" onClick={() => run(supabase.from('activity_types').insert(suggestedActivityTypes(lang)))}>
          {t.loadSuggestedActivities}
        </button>
      )}

      <ul className="plan-list">
        {types?.map((type) => (
          <li key={type.id} className={type.archived ? 'archived' : undefined}>
            <button type="button" onClick={() => open(type)}>
              <span>
                <strong>{type.name}</strong>
                <span className="muted">
                  {[...(type.fields as ActivityField[]).map((f) => t[`field_${f}`]), type.archived && t.archived].filter(Boolean).join(' · ')}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="secondary wide" onClick={() => open({ name: '', fields: ['minutes'], archived: false })}>{t.newActivityType}</button>

      {form && (
        <Panel title={form.id ? t.editActivityType : t.newActivityType} onClose={() => open(null)}>
          <form className="options" onSubmit={save}>
            <label className="field">
              {t.name}
              <input autoComplete="off" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <fieldset className="choices">
              <legend>{t.activityFields}</legend>
              {ACTIVITY_FIELDS.map((f) => (
                <label key={f}>
                  <input type="checkbox" checked={form.fields.includes(f)} onChange={() => setForm({ ...form, fields: toggleField(form.fields, f) })} />
                  {t[`field_${f}`]}
                </label>
              ))}
            </fieldset>
            {error && <p role="alert" className="error">{t[error]}</p>}
            <button type="submit" className="primary wide">{t.save}</button>
            {form.id && (
              <>
                <button type="button" className="secondary wide" onClick={() => run(supabase.from('activity_types').update({ archived: !form.archived }).eq('id', form.id!))}>
                  {form.archived ? t.unarchive : t.archive}
                </button>
                <button type="button" className="danger wide" onClick={() => remove(form.id!)}>{t.delete}</button>
              </>
            )}
          </form>
        </Panel>
      )}
      <Toast toast={toast} onDone={() => setToast(null)} />
    </>
  )
}
