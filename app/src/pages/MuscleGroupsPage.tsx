import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n, type Texts } from '../lib/i18n'
import PageHead from '../components/PageHead'
import Panel from '../components/Panel'
import Toast, { type ToastData } from '../components/Toast'
import { BLOCKS, suggestedGroups, type Block } from '../lib/muscleGroups'
import { dbErrorKey } from '../lib/dbErrors'
import type { Tables } from '../lib/database.types'

type Group = Tables<'muscle_groups'>
type Form = { id?: string; name: string; block: Block; archived: boolean } // sin id = alta

export default function MuscleGroupsPage() {
  const { t, lang } = useI18n()
  const [groups, setGroups] = useState<Group[] | null>(null) // null = cargando
  const [form, setForm] = useState<Form | null>(null) // panel abierto
  const [toast, setToast] = useState<ToastData | null>(null)
  const [error, setError] = useState<keyof Texts | null>(null)

  async function load() {
    const { data, error } = await supabase.from('muscle_groups').select().order('name')
    if (error) setError('loadError')
    else setGroups(data)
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
    const row = { name: form.name.trim(), block: form.block }
    run(form.id ? supabase.from('muscle_groups').update(row).eq('id', form.id) : supabase.from('muscle_groups').insert(row))
  }

  async function remove(id: string) {
    const { data, error } = await supabase.from('muscle_groups').delete().eq('id', id).select().single()
    if (error) return setError(dbErrorKey(error))
    open(null)
    load()
    const undo = async () => {
      const { error } = await supabase.from('muscle_groups').insert(data)
      setToast(error ? { text: t.saveError, onUndo: undo } : null)
      if (!error) load()
    }
    setToast({ text: t.deleted, onUndo: undo })
  }

  return (
    <>
      <PageHead title={t.muscleGroups} back="/plan/ejercicios" />
      {error && !form && <p role="alert" className="error">{t[error]}</p>}
      <p className="muted">{t.muscleGroupsHint}</p>
      {groups?.length === 0 && (
        <button type="button" className="primary wide" onClick={() => run(supabase.from('muscle_groups').insert(suggestedGroups(lang)))}>{t.loadSuggested}</button>
      )}

      <ul className="plan-list">
        {groups?.map((g) => (
          <li key={g.id} className={g.archived ? 'archived' : undefined}>
            <button type="button" onClick={() => open({ ...g, block: g.block as Block })}>
              <span>
                <strong>{g.name}</strong>
                <span className="muted">{t[`block_${g.block as Block}`]}{g.archived && ` · ${t.archived}`}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="secondary wide" onClick={() => open({ name: '', block: 'other', archived: false })}>{t.newGroup}</button>

      {form && (
        <Panel title={form.id ? t.editGroup : t.newGroup} onClose={() => open(null)}>
          <form className="options" onSubmit={save}>
            <label className="field">
              {t.name}
              <input autoComplete="off" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="field">
              {t.block}
              <select value={form.block} onChange={(e) => setForm({ ...form, block: e.target.value as Block })}>
                {BLOCKS.map((b) => <option key={b} value={b}>{t[`block_${b}`]}</option>)}
              </select>
              <span className="muted small">{t.blockHint}</span>
            </label>
            {error && <p role="alert" className="error">{t[error]}</p>}
            <button type="submit" className="primary wide">{t.save}</button>
            {form.id && (
              <>
                <button type="button" className="secondary wide" onClick={() => run(supabase.from('muscle_groups').update({ archived: !form.archived }).eq('id', form.id!))}>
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
