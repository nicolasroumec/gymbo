import { describe, expect, it } from 'vitest'
import {
  draftFromRecipe, draftToRows, groupSupersets, isComplete, isStarted, newDraft, nextOpen, openTogether, repeatDraft, repTarget, workoutToDraft, nextSetType, parseDraft, setsFromNotation, setsToNotation, toggleDone, type Draft, type DraftExercise, type DraftSet,
} from './draft'
import { format, parse } from './sets'
import type { PastSet } from './previous'

// Datos inventados.
const past = (extra: Partial<PastSet>): PastSet => ({
  workout_id: 'w0', date: '2026-01-01', workout_created_at: '2026-01-01T10:00:00+00:00', routine_id: null,
  exercise_id: 'press', set_number: 1, reps: 8, seconds: null, weight_kg: 22.5, set_type: 'normal', ...extra,
})
const set = (kg: string, reps: string, done = true): DraftSet => ({ kg, reps, done })
const draft = (...exercises: DraftSet[][]): Draft => ({
  workout_id: 'w1', date: '2026-01-08',
  exercises: exercises.map((sets, i) => ({ exercise_id: `e${i}`, sets })),
})

describe('parseDraft', () => {
  it('recupera un borrador guardado', () => {
    const d = draft([set('20', '8')])
    expect(parseDraft(JSON.stringify(d))).toEqual(d)
  })

  it('descarta lo que no es un borrador', () => {
    for (const bad of [null, '', '{roto', '"texto"', '{"date":"2026-01-01"}']) {
      expect(parseDraft(bad), String(bad)).toBeNull()
    }
  })
})

describe('toggleDone', () => {
  it('al tildar copia lo anterior solo en los campos vacíos', () => {
    expect(toggleDone(set('', '', false), past({}))).toEqual(set('22,5', '8'))
    expect(toggleDone(set('25', '', false), past({}))).toEqual(set('25', '8'))
    expect(toggleDone(set('', '', false), past({ reps: null, seconds: 40, weight_kg: null }))).toEqual(set('', '40s'))
    expect(toggleDone(set('', '', false), undefined)).toEqual(set('', ''))
  })

  it('conserva el tipo de serie', () => {
    expect(toggleDone({ ...set('', '', false), set_type: 'warmup' }, past({})).set_type).toBe('warmup')
  })

  it('al destildar deja los valores', () => {
    expect(toggleDone(set('20', '8'), past({}))).toEqual(set('20', '8', false))
  })
})

describe('draftToRows', () => {
  it('guarda solo las tildadas, numeradas desde 1 por ejercicio', () => {
    const result = draftToRows(draft([set('20', '8'), set('20', '6', false), set('2,5', '6')], [set('', '35s')]))
    expect(result).toEqual({
      rows: [
        { workout_id: 'w1', exercise_id: 'e0', position: 0, set_number: 1, reps: 8, seconds: null, weight_kg: 20, set_type: 'normal', tempo: null, superset_group: null, notes: null },
        { workout_id: 'w1', exercise_id: 'e0', position: 0, set_number: 2, reps: 6, seconds: null, weight_kg: 2.5, set_type: 'normal', tempo: null, superset_group: null, notes: null },
        { workout_id: 'w1', exercise_id: 'e1', position: 1, set_number: 1, reps: null, seconds: 35, weight_kg: null, set_type: 'normal', tempo: null, superset_group: null, notes: null },
      ],
    })
  })

  it('sin series tildadas no hay nada que guardar', () => {
    expect(draftToRows(draft([set('20', '8', false)]))).toEqual({ error: 'noSetsDone' })
    expect(draftToRows(draft())).toEqual({ error: 'noSetsDone' })
  })

  it('una serie tildada con datos inválidos frena el guardado', () => {
    for (const bad of [set('20', ''), set('20', '8,5'), set('abc', '8'), set('-5', '8')]) {
      expect(draftToRows(draft([bad])), JSON.stringify(bad)).toEqual({ error: 'invalidSet' })
    }
  })
})

describe('draftToRows con tipo, tempo y superserie', () => {
  it('el tipo va por serie; tempo y superserie salen del ejercicio', () => {
    const d: Draft = {
      workout_id: 'w1', date: '2026-01-08',
      exercises: [{ exercise_id: 'e0', tempo: 'slow', superset: 2, sets: [{ ...set('10', '12'), set_type: 'warmup' }, set('20', '8')] }],
    }
    const result = draftToRows(d)
    expect('rows' in result && result.rows.map((r) => [r.set_type, r.tempo, r.superset_group])).toEqual([
      ['warmup', 'slow', 2],
      ['normal', 'slow', 2],
    ])
  })
})

describe('nota de la serie', () => {
  it('se guarda sin espacios de más; vacía = null', () => {
    const result = draftToRows(draft([{ ...set('20', '8'), notes: ' molestia en el hombro ' }, { ...set('20', '6'), notes: '  ' }]))
    expect('rows' in result && result.rows.map((r) => r.notes)).toEqual(['molestia en el hombro', null])
  })

  it('el atajo de notación la conserva; repetir la sesión no la copia', () => {
    const noted = { ...set('20', '8'), notes: 'con cinturón' }
    expect(setsFromNotation([noted], parse('6 x 25')!)[0].notes).toBe('con cinturón')
    expect(repeatDraft(draft([noted]), 'nuevo', '2026-01-09').exercises[0].sets[0].notes).toBeUndefined()
  })
})

describe('nextSetType', () => {
  it('recorre los tipos y vuelve a normal', () => {
    expect(nextSetType(undefined)).toBe('warmup')
    expect(nextSetType('warmup')).toBe('drop')
    expect(nextSetType('rest_pause')).toBe('normal')
  })
})

describe('groupSupersets', () => {
  const ex = (id: string, superset: number | null = null): DraftExercise => ({ exercise_id: id, sets: [], superset })
  const ids = (list: DraftExercise[]) => list.map((e) => e.exercise_id)

  it('junta cada superserie donde aparece su primer ejercicio', () => {
    expect(ids(groupSupersets([ex('a', 1), ex('b'), ex('c', 1), ex('d', 2), ex('e'), ex('f', 2)]))).toEqual(['a', 'c', 'b', 'd', 'f', 'e'])
  })

  it('sin superseries no cambia el orden', () => {
    expect(ids(groupSupersets([ex('a'), ex('b'), ex('c')]))).toEqual(['a', 'b', 'c'])
  })
})

describe('atajo de notación', () => {
  it('rellena la grilla tildada y conserva el tipo de cada fila', () => {
    const current = [{ ...set('', '', false), set_type: 'warmup' as const }, set('', '', false)]
    expect(setsFromNotation(current, parse('12 x 10 8-6 x 22,5 40s')!)).toEqual([
      { kg: '10', reps: '12', done: true, set_type: 'warmup' },
      { kg: '22,5', reps: '8', done: true, set_type: 'normal' },
      { kg: '22,5', reps: '6', done: true, set_type: 'normal' },
      { kg: '', reps: '40s', done: true, set_type: 'normal' },
    ])
  })

  it('la grilla se ve como texto, salteando filas vacías o inválidas', () => {
    expect(format(setsToNotation([set('20', '8'), set('20', '6', false), set('', ''), set('abc', '5'), set('25', '4')]))).toBe('8-6 x 20 4 x 25')
  })
})

describe('workoutToDraft', () => {
  it('arma una tarjeta por ejercicio, en orden, con sus series tildadas', () => {
    const base = { reps: 8, seconds: null, weight_kg: 20, set_type: 'normal', tempo: null, superset_group: null, notes: null }
    const d = workoutToDraft('w9', '2026-01-08', [
      { ...base, exercise_id: 'remo', position: 1, set_number: 1 },
      { ...base, exercise_id: 'press', position: 0, set_number: 2, weight_kg: 22.5, tempo: 'slow', superset_group: 1 },
      { ...base, exercise_id: 'press', position: 0, set_number: 1, set_type: 'warmup', tempo: 'slow', superset_group: 1 },
    ])
    expect(d).toEqual({
      workout_id: 'w9', date: '2026-01-08', editing: true, routine_id: null,
      exercises: [
        { exercise_id: 'press', tempo: 'slow', superset: 1, sets: [
          { kg: '20', reps: '8', done: true, set_type: 'warmup' },
          { kg: '22,5', reps: '8', done: true, set_type: 'normal' },
        ] },
        { exercise_id: 'remo', tempo: null, superset: null, sets: [{ kg: '20', reps: '8', done: true, set_type: 'normal' }] },
      ],
    })
  })

  it('ida y vuelta: guardar el borrador da las mismas filas', () => {
    const rows = [
      { exercise_id: 'press', position: 0, set_number: 1, reps: null, seconds: 40, weight_kg: null, set_type: 'normal' as const, tempo: 'pause' as const, superset_group: null, notes: 'agarre ancho' },
    ]
    expect(draftToRows(workoutToDraft('w9', '2026-01-08', rows))).toEqual({ rows: [{ ...rows[0], workout_id: 'w9' }] })
  })
})

describe('repeatDraft', () => {
  it('copia ejercicios, tipos, tempo y superserie, con las series vacías y sin marcar como edición', () => {
    const source: Draft = {
      workout_id: 'viejo', date: '2026-01-01', editing: true,
      exercises: [{ exercise_id: 'press', tempo: 'slow', superset: 1, sets: [{ ...set('10', '12'), set_type: 'warmup' }, set('20', '8')] }],
    }
    expect(repeatDraft(source, 'nuevo', '2026-01-08')).toEqual({
      workout_id: 'nuevo', date: '2026-01-08', routine_id: null,
      exercises: [{ exercise_id: 'press', tempo: 'slow', superset: 1, sets: [
        { kg: '', reps: '', done: false, set_type: 'warmup' },
        { kg: '', reps: '', done: false, set_type: 'normal' },
      ] }],
    })
  })
})

describe('draftFromRecipe', () => {
  it('arma la sesión en el orden de la receta, con las series objetivo y su tipo', () => {
    const base: Draft = { workout_id: 'w1', date: '2026-01-08', exercises: [] }
    const recipe = [
      { exercise_id: 'remo', position: 1, target_sets: null, rep_min: null, rep_max: null, default_set_type: 'normal', rest_s: null, superset_group: null },
      { exercise_id: 'press', position: 0, target_sets: 2, rep_min: 8, rep_max: 12, default_set_type: 'warmup', rest_s: 120, superset_group: 1 },
    ]
    expect(draftFromRecipe(base, 'empuje', recipe)).toEqual({
      workout_id: 'w1', date: '2026-01-08', routine_id: 'empuje',
      exercises: [
        { exercise_id: 'press', superset: 1, rest_s: 120, rep_min: 8, rep_max: 12, sets: [
          { kg: '', reps: '', done: false, set_type: 'warmup' },
          { kg: '', reps: '', done: false, set_type: 'warmup' },
        ] },
        { exercise_id: 'remo', superset: null, rest_s: null, rep_min: null, rep_max: null, sets: [
          { kg: '', reps: '', done: false, set_type: 'normal' },
        ] },
      ],
    })
  })
})

describe('repTarget', () => {
  const ex = (rep_min: number | null, rep_max: number | null): DraftExercise => ({ exercise_id: 'e', sets: [], rep_min, rep_max })

  it('muestra el rango, un solo número o nada', () => {
    expect(repTarget(ex(8, 12))).toBe('8–12')
    expect(repTarget(ex(10, 10))).toBe('10')
    expect(repTarget(ex(null, 12))).toBe('12')
    expect(repTarget(ex(null, null))).toBeNull()
  })
})

describe('rutina de la sesión', () => {
  it('editar y repetir conservan la rutina', () => {
    const saved = workoutToDraft('w9', '2026-01-08', [], 'empuje')
    expect(saved.routine_id).toBe('empuje')
    expect(repeatDraft(saved, 'nuevo', '2026-01-09').routine_id).toBe('empuje')
  })
})

describe('isStarted', () => {
  it('cuenta si tiene ejercicios o si es una edición; un borrador vacío no', () => {
    expect(isStarted(null)).toBe(false)
    expect(isStarted(newDraft())).toBe(false)
    expect(isStarted({ ...newDraft(), exercises: [{ exercise_id: 'press', sets: [] }] })).toBe(true)
    expect(isStarted({ ...newDraft(), editing: true })).toBe(true)
  })
})

describe('ejercicio abierto', () => {
  const ex = (exercise_id: string, done: boolean[], superset: number | null = null): DraftExercise => ({
    exercise_id, superset, sets: done.map((d) => ({ kg: '', reps: '8', done: d })),
  })

  it('está completo con todas las series tildadas; sin series, no', () => {
    expect(isComplete(ex('a', [true, true]))).toBe(true)
    expect(isComplete(ex('a', [true, false]))).toBe(false)
    expect(isComplete(ex('a', []))).toBe(false)
  })

  it('sigue abierto mientras le falten series y después pasa al siguiente sin terminar', () => {
    expect(nextOpen([ex('a', [true, false]), ex('b', [false])], 'a')).toBe('a')
    expect(nextOpen([ex('a', [true]), ex('b', [true]), ex('c', [false])], 'a')).toBe('c')
  })

  it('vuelve a los salteados y da null cuando no queda ninguno', () => {
    expect(nextOpen([ex('a', [false]), ex('b', [true])], 'b')).toBe('a')
    expect(nextOpen([ex('a', [true]), ex('b', [true])], 'b')).toBe(null)
    expect(nextOpen([], null)).toBe(null)
  })

  it('al entrar abre el primero sin terminar', () => {
    expect(nextOpen([ex('a', [true]), ex('b', [false]), ex('c', [false])], null)).toBe('b')
  })

  it('los de una superserie se abren juntos y se pasa al siguiente cuando terminan todos', () => {
    const half = [ex('a', [true], 1), ex('b', [false], 1), ex('c', [false])]
    expect(openTogether(half, 'b').map((e) => e.exercise_id)).toEqual(['a', 'b'])
    expect(openTogether(half, 'c').map((e) => e.exercise_id)).toEqual(['c'])
    expect(nextOpen(half, 'a')).toBe('a')
    expect(nextOpen([ex('a', [true], 1), ex('b', [true], 1), ex('c', [false])], 'a')).toBe('c')
  })
})
