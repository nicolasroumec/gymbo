import { describe, expect, it } from 'vitest'
import { metricPoints, monthlyFrequency, periodStart, sessionStats, weeklyByGroup, weekStart, type GroupSet, type StatSet } from './stats'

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

describe('weekStart', () => {
  it('la semana va de lunes a domingo', () => {
    expect(weekStart('2026-01-05')).toBe('2026-01-05') // lunes
    expect(weekStart('2026-01-11')).toBe('2026-01-05') // domingo
    expect(weekStart('2026-01-12')).toBe('2026-01-12')
  })
  it('cruza el año', () => {
    expect(weekStart('2026-01-01')).toBe('2025-12-29')
  })
})

describe('weeklyByGroup', () => {
  const gs = (date: string, group: string, weight_kg: number | null, reps: number | null, set_type = 'normal'): GroupSet => ({
    date, group, weight_kg, reps, set_type,
  })
  const plain = (sets: GroupSet[], today: string) =>
    weeklyByGroup(sets, today).map((w) => [w.week, Object.fromEntries(w.groups)])

  it('suma series y volumen por grupo, con las semanas vacías hasta hoy', () => {
    const sets = [gs('2026-01-20', 'pecho', 20, 10), gs('2026-01-05', 'pecho', 20, 10), gs('2026-01-11', 'pecho', 30, 5), gs('2026-01-06', 'espalda', 40, 10)]
    expect(plain(sets, '2026-01-28')).toEqual([
      ['2026-01-05', { pecho: { sets: 2, volume: 350 }, espalda: { sets: 1, volume: 400 } }],
      ['2026-01-12', {}],
      ['2026-01-19', { pecho: { sets: 1, volume: 200 } }],
      ['2026-01-26', {}],
    ])
  })
  it('ignora el calentamiento; sin peso o por tiempo cuenta la serie sin volumen', () => {
    const sets = [gs('2026-01-05', 'core', 10, 10, 'warmup'), gs('2026-01-05', 'core', null, 15), gs('2026-01-05', 'core', 10, null)]
    expect(plain(sets, '2026-01-05')).toEqual([['2026-01-05', { core: { sets: 2, volume: 0 } }]])
  })
  it('sin series no hay semanas', () => {
    expect(weeklyByGroup([], '2026-01-05')).toEqual([])
  })
})

describe('monthlyFrequency', () => {
  it('cuenta por mes y tipo, con los meses vacíos y cruzando el año', () => {
    const entries = [
      { date: '2026-02-01', type: 'gym' }, { date: '2025-12-31', type: 'gym' }, { date: '2025-12-01', type: 'gym' }, { date: '2025-12-15', type: 'soga' },
    ]
    expect(monthlyFrequency(entries, '2026-02-10').map((m) => [m.month, Object.fromEntries(m.counts)])).toEqual([
      ['2025-12', { gym: 2, soga: 1 }],
      ['2026-01', {}],
      ['2026-02', { gym: 1 }],
    ])
  })
  it('una fecha futura no rompe; sin datos no hay meses', () => {
    expect(monthlyFrequency([{ date: '2026-03-01', type: 'gym' }], '2026-02-10').map((m) => m.month)).toEqual(['2026-02', '2026-03'])
    expect(monthlyFrequency([], '2026-02-10')).toEqual([])
  })
})

describe('periodStart', () => {
  it('resta meses, también cruzando el año; null = todo', () => {
    expect(periodStart('2026-02-10', 3)).toBe('2025-11-10')
    expect(periodStart('2026-02-10', 12)).toBe('2025-02-10')
    expect(periodStart('2026-02-10', null)).toBeNull()
  })
})

describe('metricPoints', () => {
  const stats = sessionStats([set(1, 20, 8), set(2, 25, 10), set(3, null, 12)])

  it('saltea las sesiones donde la métrica no aplica y redondea el 1RM', () => {
    expect(metricPoints(stats, 'oneRepMax', null)).toEqual([
      { date: '2026-01-01', value: 25.3 }, // 25,333
      { date: '2026-01-02', value: 33.3 },
    ])
  })

  it('recorta desde la fecha, incluyéndola', () => {
    expect(metricPoints(stats, 'reps', '2026-01-02').map((p) => p.value)).toEqual([10, 12])
  })
})
