import { describe, expect, it } from 'vitest'
import { sessionStats, type StatSet } from './stats'

// Datos inventados.
const set = (day: number, weight_kg: number | null, reps: number | null, extra: Partial<StatSet> = {}): StatSet => ({
  workout_id: `w${day}`,
  date: `2026-01-0${day}`,
  workout_created_at: `2026-01-0${day}T10:00:00Z`,
  weight_kg,
  reps,
  set_type: 'normal',
  ...extra,
})

describe('sessionStats', () => {
  it('peso máximo, 1RM, volumen y reps de cada sesión', () => {
    // 1RM: 30 × (1 + 10/30) = 40 supera a 35 × (1 + 3/30) = 38,5
    expect(sessionStats([set(1, 30, 10), set(1, 35, 3)])).toEqual([
      { workout_id: 'w1', date: '2026-01-01', weight: 35, oneRepMax: 40, volume: 405, reps: 10 },
    ])
  })

  it('ordena de la más vieja a la más nueva, también dentro del mismo día', () => {
    const late = { workout_id: 'tarde', workout_created_at: '2026-01-01T20:00:00Z' }
    expect(sessionStats([set(2, 20, 8), set(1, 20, 8, late), set(1, 20, 8)]).map((s) => s.workout_id)).toEqual(['w1', 'tarde', 'w2'])
  })

  it('ignora el calentamiento y cuenta drop, rest-pause y fallo', () => {
    const [s] = sessionStats([
      set(1, 100, 12, { set_type: 'warmup' }),
      set(1, 20, 10),
      set(1, 10, 10, { set_type: 'drop' }),
      set(1, 20, 5, { set_type: 'rest_pause' }),
      set(1, 20, 5, { set_type: 'failure' }),
    ])
    expect(s).toMatchObject({ weight: 20, volume: 500 })
  })

  it('más de 12 reps no estima 1RM, pero suma al resto', () => {
    expect(sessionStats([set(1, 20, 15)])[0]).toMatchObject({ weight: 20, oneRepMax: null, volume: 300, reps: 15 })
  })

  it('sin peso (vacío o 0) solo tiene reps', () => {
    expect(sessionStats([set(1, null, 8), set(1, 0, 10)])[0]).toMatchObject({ weight: null, oneRepMax: null, volume: null, reps: 10 })
  })

  it('por tiempo con peso solo tiene peso; por tiempo sin peso no aparece', () => {
    expect(sessionStats([set(1, 24, null), set(2, null, null)])).toEqual([
      { workout_id: 'w1', date: '2026-01-01', weight: 24, oneRepMax: null, volume: null, reps: null },
    ])
  })

  it('sin series no hay puntos', () => {
    expect(sessionStats([])).toEqual([])
  })
})
