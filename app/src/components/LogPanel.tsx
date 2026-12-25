import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, type Texts } from '../lib/i18n'
import Panel from './Panel'
import Toast, { type ToastData } from './Toast'
import { filledFields, readActivity, ropeTimes, type ActivityField } from '../lib/activities'
import { formatDate } from '../lib/history'
import { parseDecimal, parseWholeNumber } from '../lib/numbers'
import { formatTimestamp } from '../lib/video'
import type { Tables } from '../lib/database.types'

type Table = 'activities' | 'body_weights' | 'daily_steps'
export type LogKind = 'activity' | 'bodyWeight' | 'steps'
type Entry = { id: string; title: string; detail: string }

const TABLES: Record<LogKind, Table> = { activity: 'activities', bodyWeight: 'body_weights', steps: 'daily_steps' }
const DECIMAL: readonly string[] = ['minutes', 'km']

type Props = {
  kind: LogKind
  toast: ToastData | null
  onToast: (toast: ToastData | null) => void
  onChange: () => void // se guardó, borró o recuperó algo
  onClose: () => void
}

// Carga rápida de actividad, peso o pasos, con los últimos registros para borrar. Guardar cierra el panel.
// El aviso vive en Inicio: así Deshacer sigue a mano aunque se cierre el panel.
export default function LogPanel({ kind, toast, onToast, onChange, onClose }: Props) {
  const { t, lang } = useI18n()
  const table = TABLES[kind]
  const [date, setDate] = useState(() => new Date().toLocaleDateString('sv'))
  const [recent, setRecent] = useState<Entry[]>([])
  const [error, setError] = useState<keyof Texts | null>(null)
  const [saving, setSaving] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState('') // peso o pasos
  // Actividad: tipo, un texto por campo y nota.
  const [types, setTypes] = useState<Tables<'activity_types'>[] | null>(null) // null = cargando
  const [typeId, setTypeId] = useState('')
  const [form, setForm] = useState<Partial<Record<ActivityField, string>>>({})
  const [notes, setNotes] = useState('')

  const type = types?.find((x) => x.id === typeId)
  const read = type ? readActivity(type.fields, form) : null
  const rope = read && 'values' in read ? ropeTimes(read.values.rounds, read.values.work_s, read.values.rest_s) : null

  async function fetchRecent(): Promise<Entry[] | null> {
    const newest = { ascending: false }
    if (kind === 'activity') {
      const { data, error } = await supabase.from('activities').select('*, activity_types(name)').order('date', newest).order('created_at', newest).limit(5)
      return error ? null : data.map((a) => ({
        id: a.id,
        title: `${a.activity_types?.name ?? ''} · ${formatDate(a.date, lang)}`,
        detail: [...filledFields(a).map(([f, v]) => `${t[`field_${f}`]} ${v.toLocaleString(lang)}`), a.notes].filter(Boolean).join(' · '),
      }))
    }
    if (kind === 'bodyWeight') {
      const { data, error } = await supabase.from('body_weights').select().order('date', newest).order('created_at', newest).limit(5)
      return error ? null : data.map((w) => ({ id: w.id, title: `${w.kg.toLocaleString(lang)} kg`, detail: formatDate(w.date, lang) }))
    }
    const { data, error } = await supabase.from('daily_steps').select().order('date', newest).limit(5)
    return error ? null : data.map((s) => ({ id: s.id, title: s.steps.toLocaleString(lang), detail: formatDate(s.date, lang) }))
  }

  async function loadRecent() {
    const entries = await fetchRecent()
    if (entries) setRecent(entries)
    else setError('loadError')
  }

  useEffect(() => {
    input.current?.focus() // autoFocus no alcanza: al abrirse, el <dialog> enfoca su primer botón
    loadRecent()
    if (kind !== 'activity') return
    supabase.from('activity_types').select().eq('archived', false).order('name')
      .then(({ data, error }) => (error ? setError('loadError') : setTypes(data)))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: solo al abrir
  }, [])

  // La consulta que guarda lo escrito, o el error de validación.
  function insert(): PromiseLike<{ error: unknown }> | keyof Texts {
    if (!date) return 'invalidDate'
    if (kind === 'activity') {
      if (!type || !read) return 'chooseActivity'
      if ('error' in read) return read.error
      return supabase.from('activities').insert({ ...read.values, activity_type_id: type.id, date, notes: notes.trim() || null })
    }
    if (kind === 'bodyWeight') {
      const kg = parseDecimal(value)
      return kg ? supabase.from('body_weights').insert({ date, kg }) : 'invalidWeight' // también rechaza 0
    }
    const steps = parseWholeNumber(value)
    // Un registro por día: si ya había pasos para esa fecha, se reemplazan.
    return steps === null ? 'invalidSteps' : supabase.from('daily_steps').upsert({ date, steps }, { onConflict: 'user_id,date' })
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const query = insert()
    if (typeof query === 'string') return setError(query)
    setSaving(true)
    setError(null)
    const { error } = await query
    setSaving(false)
    // Con error el panel queda abierto y con lo escrito, para reintentar.
    if (error) return setError('saveError')
    onToast({ text: t.saved })
    onChange()
    onClose()
  }

  async function remove(id: string) {
    // La base devuelve la fila borrada: Deshacer la vuelve a insertar igual, con su mismo id.
    const { data, error } = await supabase.from(table).delete().eq('id', id).select().single()
    if (error) return setError('saveError')
    setError(null)
    const refresh = () => {
      loadRecent()
      onChange()
    }
    refresh()
    const undo = async () => {
      // never: la fila sale de esa misma tabla, pero TypeScript no puede relacionar una con otra.
      const { error } = await supabase.from(table).insert(data as never)
      // Si falló, el aviso lo dice y deja reintentar, aunque el panel ya esté cerrado.
      onToast(error ? { text: t.saveError, onUndo: undo } : null)
      if (!error) refresh()
    }
    onToast({ text: t.deleted, onUndo: undo })
  }

  return (
    <Panel title={t[kind]} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        {kind === 'activity' ? (
          <>
            {types?.length === 0 && <p><Link to="/ajustes/actividades">{t.noActivityTypes}</Link></p>}
            <div className="chips" role="group" aria-label={t.chooseActivity}>
              {types?.map((x) => (
                <button key={x.id} type="button" className="secondary" aria-pressed={x.id === typeId} onClick={() => setTypeId(x.id)}>{x.name}</button>
              ))}
            </div>
            {type && type.fields.length > 0 && (
              <div className="pair">
                {(type.fields as ActivityField[]).map((f) => (
                  <label key={f} className="field">
                    {t[`field_${f}`]}
                    <input inputMode={DECIMAL.includes(f) ? 'decimal' : 'numeric'} autoComplete="off" value={form[f] ?? ''}
                      onChange={(e) => setForm((prev) => ({ ...prev, [f]: e.target.value }))} />
                  </label>
                ))}
              </div>
            )}
            {rope && (
              <p className="muted">
                {t.jumpTime} {formatTimestamp(rope.jumpS)} · {t.totalTime} {formatTimestamp(rope.totalS)}
              </p>
            )}
            {type && <input placeholder={t.activityNotes} aria-label={t.activityNotes} value={notes} onChange={(e) => setNotes(e.target.value)} />}
          </>
        ) : (
          <input ref={input} inputMode={kind === 'steps' ? 'numeric' : 'decimal'} aria-label={t[kind]} autoComplete="off"
            value={value} onChange={(e) => setValue(e.target.value)} />
        )}
        <label className="field">
          {t.date}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {error && <p role="alert" className="error">{t[error]}</p>}
        <button type="submit" disabled={saving}>{saving ? t.saving : t.save}</button>
      </form>

      {recent.length > 0 && (
        <>
          <h3>{t.recent}</h3>
          <ul className="entries">
            {recent.map((r) => (
              <li key={r.id}>
                <div>
                  {r.title}
                  {r.detail && <div className="muted">{r.detail}</div>}
                </div>
                <button type="button" className="secondary" aria-label={`${t.delete}: ${r.title}`} onClick={() => remove(r.id)}>{t.delete}</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {/* Adentro del panel: un <dialog> modal tapa y bloquea todo lo que queda afuera */}
      <Toast toast={toast} onDone={() => onToast(null)} />
    </Panel>
  )
}
