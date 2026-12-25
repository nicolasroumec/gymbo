import { describe, expect, it } from 'vitest'
import { addMonths } from './stats'
import { monthDays, weekDays } from './week'

const dates = (today: string) => weekDays(today, [], []).map((d) => d.date)

describe('weekDays', () => {
  it('va de lunes a domingo, sea cual sea el día', () => {
    const week = ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-10', '2026-01-11']
    expect(dates('2026-01-05')).toEqual(week)
    expect(dates('2026-01-08')).toEqual(week)
    expect(dates('2026-01-11')).toEqual(week)
  })

  it('cruza el cambio de mes y de año', () => {
    expect(dates('2026-03-01')).toEqual(['2026-02-23', '2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01'])
    expect(dates('2026-01-01')).toEqual(['2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04'])
  })

  it('junta varios registros en un día e ignora los de otras semanas', () => {
    const push = { id: 'push', date: '2026-01-07' }
    const free = { id: 'free', date: '2026-01-07' }
    const rope = { id: 'rope', date: '2026-01-07' }
    const days = weekDays('2026-01-08', [push, { id: 'old', date: '2026-01-04' }, free], [rope, { id: 'next', date: '2026-01-12' }])
    expect(days[2]).toEqual({ date: '2026-01-07', workouts: [push, free], activities: [rope] })
    expect(days.filter((d) => d.workouts.length || d.activities.length)).toHaveLength(1)
  })
})

describe('monthDays', () => {
  const summary = (month: string) => {
    const days = monthDays(month, [], [])
    return [days.filter((d) => d === null).length, days.find((d) => d)?.date, days.at(-1)?.date]
  }

  it('deja los huecos para que el día 1 caiga en su día de la semana', () => {
    expect(summary('2026-06')).toEqual([0, '2026-06-01', '2026-06-30']) // empieza un lunes
    expect(summary('2026-02')).toEqual([6, '2026-02-01', '2026-02-28']) // empieza un domingo
  })

  it('termina en el último día: bisiesto y diciembre', () => {
    expect(summary('2028-02')).toEqual([1, '2028-02-01', '2028-02-29'])
    expect(summary('2026-12')).toEqual([1, '2026-12-01', '2026-12-31'])
  })

  it('pone cada registro en su día e ignora los de otros meses', () => {
    const push = { id: 'push', date: '2026-06-30' }
    const rope = { id: 'rope', date: '2026-06-30' }
    const days = monthDays('2026-06', [push, { id: 'next', date: '2026-07-01' }], [rope])
    expect(days.at(-1)).toEqual({ date: '2026-06-30', workouts: [push], activities: [rope] })
    expect(days.filter((d) => d && d.workouts.length + d.activities.length > 0)).toHaveLength(1)
  })
})

describe('addMonths', () => {
  it('avanza y retrocede cruzando el año', () => {
    expect(addMonths('2026-12')).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
  })
})
