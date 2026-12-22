import { describe, expect, it } from 'vitest'
import { fetchBackup, TABLES, toCsv, toJson, type Backup, type Row } from './export'

const backupWith = (tables: Partial<Backup>): Backup =>
  ({ ...Object.fromEntries(TABLES.map((t) => [t, []])), ...tables }) as Backup

const lines = (csv: string) => csv.replace('\uFEFF', '').trimEnd().split('\r\n')

describe('fetchBackup', () => {
  const steps: Row[] = Array.from({ length: 2300 }, (_, i) => ({ id: i, user_id: 'u', steps: i }))

  it('junta todas las páginas y saca user_id', async () => {
    const backup = await fetchBackup(async (t, from, to) => (t === 'daily_steps' ? steps.slice(from, to + 1) : []))
    expect(backup?.daily_steps).toHaveLength(2300)
    expect(backup?.daily_steps[2299]).toEqual({ id: 2299, steps: 2299 })
    expect(backup?.workouts).toEqual([])
  })

  it('no pierde filas si el servidor devuelve páginas más chicas que las pedidas', async () => {
    const backup = await fetchBackup(async (t, from) => (t === 'daily_steps' ? steps.slice(from, from + 400) : []))
    expect(backup?.daily_steps).toEqual(steps.map(({ id, steps }) => ({ id, steps })))
  })

  it('si falla una página, no hay respaldo', async () => {
    expect(await fetchBackup(async (t, from) => (t !== 'daily_steps' ? [] : from === 0 ? steps.slice(0, 1000) : null))).toBeNull()
  })
})

it('toJson incluye todas las tablas', () => {
  const json = JSON.parse(toJson(backupWith({ body_weights: [{ id: 'a', kg: 70.5 }] }), '2030-01-02'))
  expect(json.exported_at).toBe('2030-01-02')
  expect(Object.keys(json.tables)).toEqual(TABLES)
  expect(json.tables.body_weights).toEqual([{ id: 'a', kg: 70.5 }])
})

describe('toCsv', () => {
  it('series: suma fecha y ejercicio, y ordena por sesión, posición y número', () => {
    const set = (workout_id: string, position: number, set_number: number, weight_kg: number | null) =>
      ({ workout_id, exercise_id: 'e1', position, set_number, weight_kg })
    const csv = toCsv(
      backupWith({
        workouts: [{ id: 'w1', date: '2030-01-05' }, { id: 'w2', date: '2030-01-01' }],
        exercises: [{ id: 'e1', name: 'Remo' }],
        workout_sets: [set('w1', 0, 10, 20), set('w1', 0, 2, 22.5), set('w2', 1, 1, null)],
      }),
      'workout_sets',
    )
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(lines(csv)).toEqual([
      'date;exercise;workout_id;exercise_id;position;set_number;weight_kg',
      '2030-01-01;Remo;w2;e1;1;1;',
      '2030-01-05;Remo;w1;e1;0;2;22,5',
      '2030-01-05;Remo;w1;e1;0;10;20',
    ])
  })

  it('escapa separador, comillas y saltos de línea; une listas', () => {
    const csv = toCsv(backupWith({ activity_types: [{ name: 'A;"B"\nC', fields: ['km', 'minutes'], archived: false }] }), 'activity_types')
    expect(csv).toBe('\uFEFFname;fields;archived\r\n"A;""B""\nC";km, minutes;false\r\n')
  })

  it('sesión libre: rutina vacía. Tabla vacía: texto vacío', () => {
    expect(lines(toCsv(backupWith({ workouts: [{ id: 'w', date: '2030-01-01', routine_id: null }] }), 'workouts'))[1]).toBe(';w;2030-01-01;')
    expect(toCsv(backupWith({}), 'workouts')).toBe('')
  })
})
