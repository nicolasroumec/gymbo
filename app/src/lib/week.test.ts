import { describe, expect, it } from 'vitest'
import { weekDays } from './week'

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
