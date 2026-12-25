import { describe, expect, it } from 'vitest'
import { localDate, readDay } from './history'

describe('localDate', () => {
  it('toma la fecha en hora local, no en UTC', () => {
    const d = localDate('2026-01-08')
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 0, 8, 0])
  })
})

describe('readDay', () => {
  const today = '2026-03-05'
  it('lee un día o un mes', () => {
    expect(readDay('2026-01-08', today)).toEqual({ month: '2026-01', date: '2026-01-08' })
    expect(readDay('2026-01', today)).toEqual({ month: '2026-01', date: null })
  })
  it('sin fecha o con una que no existe, va a hoy', () => {
    for (const param of [undefined, '', 'hola', '2026-13', '2026-02-30']) {
      expect(readDay(param, today)).toEqual({ month: '2026-03', date: today })
    }
  })
})
