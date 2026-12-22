import { describe, expect, it } from 'vitest'
import type { PastSet } from './previous'
import { acceptTargets, progressionTargets, weightStep } from './progression'

type Row = [weight: number | null, reps: number | null, type?: string]

// Sesión inventada del ejercicio "press"; el día ordena las sesiones.
const session = (day: number, rows: Row[], routine_id: string | null = 'A'): PastSet[] =>
  rows.map(([weight_kg, reps, set_type = 'normal'], i) => ({
    workout_id: `w${day}`,
    date: `2026-01-0${day}`,
    workout_created_at: `2026-01-0${day}T10:00:00Z`,
    routine_id,
    exercise_id: 'press',
    set_number: i + 1,
    reps,
    seconds: reps == null ? 30 : null,
    weight_kg,
    set_type,
  }))

const range = { rep_min: 8, rep_max: 12 }
const targets = (history: PastSet[], step = 2.5, r: Parameters<typeof progressionTargets>[3] = range) =>
  progressionTargets(history, 'press', 'A', r, step)?.map((t) => [t.weight_kg, t.reps]) ?? null

describe('weightStep', () => {
  it('usa el del ejercicio y si no el del equipo', () => {
    expect(weightStep({ equipment: 'machine', weight_step: 1.25 })).toBe(1.25)
    expect(weightStep({ equipment: 'machine', weight_step: null })).toBe(5)
    for (const equipment of ['barbell', 'dumbbell', 'cable', 'other', null]) {
      expect(weightStep({ equipment, weight_step: null })).toBe(2.5)
    }
  })
})

describe('regla 1: todas en el tope', () => {
  it('sube un salto y vuelve a rep_min', () => {
    expect(targets(session(1, [[20, 12], [20, 13]]))).toEqual([[22.5, 8], [22.5, 8]])
  })
  it('en pirámide cada serie sube desde su propio peso', () => {
    expect(targets(session(1, [[20, 12], [30, 12]]), 5)).toEqual([[25, 8], [35, 8]])
  })
})

describe('regla 2: bajo el mínimo dos sesiones seguidas', () => {
  it('baja 10% redondeado al salto', () => {
    expect(targets([...session(1, [[50, 7]]), ...session(2, [[50, 9], [50, 6]])])).toEqual([[45, 9], [45, 8]])
  })
  it('una sola sesión no alcanza', () => {
    expect(targets(session(1, [[50, 7]]))).toEqual([[50, 8]])
    expect(targets([...session(1, [[50, 7]]), ...session(2, [[50, 8]]), ...session(3, [[50, 7]])])).toEqual([[50, 8]])
  })
  it('no mezcla sesiones de otra rutina', () => {
    expect(targets([...session(1, [[50, 7]], 'B'), ...session(2, [[50, 7]])])).toEqual([[50, 8]])
  })
  it('siempre queda por debajo, y si no hay peso menor lo mantiene', () => {
    const twice = (kg: number) => [...session(1, [[kg, 5]]), ...session(2, [[kg, 5]])]
    expect(targets(twice(10))).toEqual([[7.5, 8]]) // 9 redondea a 10: baja un salto más
    expect(targets(twice(5), 5)).toEqual([[5, 8]])
  })
})

describe('regla 3: mismo peso, una rep más', () => {
  it('en la primera serie que no llegó al tope', () => {
    expect(targets(session(1, [[20, 12], [20, 10], [20, 9]]))).toEqual([[20, 12], [20, 11], [20, 9]])
  })
  it('sin peso solo suma reps, también en el tope o bajo el mínimo', () => {
    expect(targets(session(1, [[null, 13], [null, 12]]))).toEqual([[null, 13], [null, 13]])
    expect(targets([...session(1, [[0, 5]]), ...session(2, [[0, 5]])])).toEqual([[null, 6]])
  })
})

describe('qué se tiene en cuenta', () => {
  it('ignora calentamiento, drop, rest-pause y tiempo', () => {
    const history = session(1, [[10, 5, 'warmup'], [20, 12], [20, 12, 'failure'], [15, 4, 'drop'], [20, 3, 'rest_pause'], [null, null]])
    expect(progressionTargets(history, 'press', 'A', range, 2.5)).toEqual([
      { reps: 8, seconds: null, weight_kg: 22.5 },
      { reps: 8, seconds: null, weight_kg: 22.5 },
    ])
  })
  it('prefiere la última sesión de la rutina, como Anterior', () => {
    expect(targets([...session(1, [[20, 9]]), ...session(2, [[40, 9]], 'B')])).toEqual([[20, 10]])
  })
  it('con un solo extremo del rango, ese es el objetivo', () => {
    expect(targets(session(1, [[20, 10]]), 2.5, { rep_min: 10 })).toEqual([[22.5, 10]])
  })
  it('sin rango, sin historial o sin series que cuenten no sugiere nada', () => {
    expect(targets(session(1, [[20, 10]]), 2.5, {})).toBeNull()
    expect(targets([])).toBeNull()
    expect(targets(session(1, [[10, 10, 'warmup']]))).toBeNull()
  })
})

describe('acceptTargets', () => {
  const target = (weight_kg: number | null, reps: number) => ({ reps, seconds: null, weight_kg })

  it('completa las series sin tildar por orden, salteando el calentamiento, y no las tilda', () => {
    const sets = [
      { kg: '10', reps: '5', done: false, set_type: 'warmup' as const },
      { kg: '20', reps: '9', done: true },
      { kg: '', reps: '', done: false, notes: 'lento' },
      { kg: '', reps: '', done: false },
    ]
    expect(acceptTargets(sets, [target(22.5, 8), target(22.5, 9)])).toEqual([
      sets[0], sets[1], { kg: '22,5', reps: '9', done: false, notes: 'lento' }, sets[3],
    ])
  })
  it('sin peso deja kg vacío', () => {
    expect(acceptTargets([{ kg: '', reps: '', done: false }], [target(null, 10)])).toEqual([{ kg: '', reps: '10', done: false }])
  })
})
