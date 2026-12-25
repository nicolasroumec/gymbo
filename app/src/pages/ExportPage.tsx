import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useI18n, type Texts } from '../lib/i18n'
import PageHead from '../components/PageHead'
import { fetchBackup, TABLES, toCsv, toJson, type FetchPage, type TableName } from '../lib/export'

// Orden por id: estable entre páginas (en una fecha repetida, una fila podría saltearse).
const fetchPage: FetchPage = async (table, from, to) => {
  const { data, error } = await supabase.from(table).select().order('id').range(from, to)
  return error ? null : data
}

function download(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Con demora: algunos navegadores empiezan la descarga después del click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export default function ExportPage() {
  const { t } = useI18n()
  const [table, setTable] = useState<TableName>('workout_sets')
  const [message, setMessage] = useState<keyof Texts | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(format: 'json' | 'csv') {
    setBusy(true)
    setMessage(null)
    const backup = await fetchBackup(fetchPage).catch(() => null)
    setBusy(false)
    if (!backup) return setMessage('exportError')
    const now = new Date()
    const day = now.toLocaleDateString('sv')
    if (format === 'json') {
      download(`gymbo-${day}.export.json`, 'application/json', toJson(backup, now.toISOString()))
    } else {
      const csv = toCsv(backup, table)
      if (!csv) return setMessage('exportEmpty')
      download(`gymbo-${table}-${day}.export.csv`, 'text/csv;charset=utf-8', csv)
    }
    setMessage('exportDone')
  }

  return (
    <>
      <PageHead title={t.export} back="/ajustes" />
      {message &&
        (message === 'exportDone' ? (
          <p role="status" className="success">{t.exportDone}</p>
        ) : (
          <p role="alert" className="error">{t[message]}</p>
        ))}

      <h2>{t.fullBackup}</h2>
      <div className="stack">
        <p className="muted">{t.fullBackupHint}</p>
        <button type="button" className="primary wide" onClick={() => run('json')} disabled={busy}>{busy ? t.exporting : t.downloadJson}</button>
      </div>

      <h2>{t.spreadsheet}</h2>
      <div className="stack">
        <p className="muted">{t.spreadsheetHint}</p>
        <label className="field">
          {t.table}
          <select value={table} onChange={(e) => setTable(e.target.value as TableName)}>
            {TABLES.map((name) => <option key={name} value={name}>{t[`table_${name}`]}</option>)}
          </select>
        </label>
        <button type="button" className="secondary wide" onClick={() => run('csv')} disabled={busy}>{busy ? t.exporting : t.downloadCsv}</button>
      </div>
    </>
  )
}
