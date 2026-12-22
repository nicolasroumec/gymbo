import type { Database } from './database.types'

export type TableName = keyof Database['public']['Tables']
export type Row = Record<string, unknown>
export type Backup = Record<TableName, Row[]>

// Record obliga a que estén todas: si una migración suma una tabla, esto no compila hasta agregarla.
const ALL_TABLES: Record<TableName, true> = {
  workouts: true,
  workout_sets: true,
  activities: true,
  body_weights: true,
  daily_steps: true,
  exercises: true,
  muscle_groups: true,
  activity_types: true,
  routines: true,
  routine_exercises: true,
}
export const TABLES = Object.keys(ALL_TABLES) as TableName[]

const PAGE = 1000

// Lee una página de una tabla (from y to inclusive, en orden estable). null = error de red.
export type FetchPage = (table: TableName, from: number, to: number) => Promise<Row[] | null>

// Pide páginas hasta que venga una vacía: aunque el servidor devuelva menos filas que las pedidas, no se pierde ninguna.
async function fetchAll(table: TableName, fetchPage: FetchPage): Promise<Row[] | null> {
  const rows: Row[] = []
  for (;;) {
    const page = await fetchPage(table, rows.length, rows.length + PAGE - 1)
    if (!page) return null
    if (page.length === 0) return rows
    rows.push(...page)
  }
}

// Todas las tablas, sin user_id (es siempre el mismo). Si falla una, null: un respaldo a medias engaña.
export async function fetchBackup(fetchPage: FetchPage): Promise<Backup | null> {
  const results = await Promise.all(TABLES.map((t) => fetchAll(t, fetchPage)))
  const backup = {} as Backup
  for (const [i, rows] of results.entries()) {
    if (!rows) return null
    backup[TABLES[i]] = rows.map((row) => Object.fromEntries(Object.entries(row).filter(([column]) => column !== 'user_id')))
  }
  return backup
}

export function toJson(backup: Backup, exportedAt: string): string {
  return JSON.stringify({ app: 'gymbo', exported_at: exportedAt, tables: backup }, null, 2)
}

// Referencias que en el CSV se acompañan con un dato legible: columna → [tabla, campo, columna nueva].
const LABELS: Record<string, [TableName, string, string]> = {
  workout_id: ['workouts', 'date', 'date'],
  exercise_id: ['exercises', 'name', 'exercise'],
  routine_id: ['routines', 'name', 'routine'],
  activity_type_id: ['activity_types', 'name', 'activity_type'],
  muscle_group_id: ['muscle_groups', 'name', 'muscle_group'],
}

// Para Excel en español: decimales con coma. Comillas solo si hacen falta.
function cell(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'number') return String(value).replace('.', ',')
  const text = Array.isArray(value) ? value.join(', ') : String(value)
  return /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

const SORT_KEYS = ['date', 'workout_id', 'routine', 'position', 'set_number', 'name']

function compareRows(a: Row, b: Row): number {
  for (const key of SORT_KEYS) {
    const x = a[key]
    const y = b[key]
    const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''))
    if (order !== 0) return order
  }
  return 0
}

// Una tabla como CSV separado por ";", con los nombres adelante de los ids. Tabla vacía = ''.
export function toCsv(backup: Backup, table: TableName): string {
  const source = backup[table]
  if (source.length === 0) return ''
  const labels = Object.entries(LABELS)
    .filter(([column]) => column in source[0])
    .map(([column, [refTable, field, label]]) => ({
      column,
      label,
      values: new Map(backup[refTable].map((r) => [r.id, r[field]])),
    }))
  const rows = source
    .map((row): Row => ({ ...Object.fromEntries(labels.map((l) => [l.label, l.values.get(row[l.column])])), ...row }))
    .sort(compareRows)
  const columns = Object.keys(rows[0])
  const lines = [columns.join(';'), ...rows.map((row) => columns.map((c) => cell(row[c])).join(';'))]
  // BOM: sin esto Excel lee mal los acentos.
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}
