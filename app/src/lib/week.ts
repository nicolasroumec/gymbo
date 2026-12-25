import { localDate } from './history'
import { addMonths, weekStart } from './stats'

type Dated = { date: string }

export type Day<W, A> = { date: string; workouts: W[]; activities: A[] }

// count días seguidos desde from, con lo hecho en cada uno. Lo de otras fechas se ignora.
function daysFrom<W extends Dated, A extends Dated>(from: string, count: number, workouts: readonly W[], activities: readonly A[]): Day<W, A>[] {
  return Array.from({ length: count }, (_, i) => {
    const d = localDate(from)
    d.setDate(d.getDate() + i) // pasa solo al mes o año siguiente
    const date = d.toLocaleDateString('sv')
    return {
      date,
      workouts: workouts.filter((w) => w.date === date),
      activities: activities.filter((a) => a.date === date),
    }
  })
}

// Los siete días de la semana de today, de lunes a domingo.
export function weekDays<W extends Dated, A extends Dated>(today: string, workouts: readonly W[], activities: readonly A[]): Day<W, A>[] {
  return daysFrom(weekStart(today), 7, workouts, activities)
}

// Los días de un mes (YYYY-MM) para un calendario de lunes a domingo. null = hueco antes del día 1.
export function monthDays<W extends Dated, A extends Dated>(month: string, workouts: readonly W[], activities: readonly A[]): (Day<W, A> | null)[] {
  const last = localDate(`${addMonths(month)}-01`)
  last.setDate(0) // el día 0 de un mes es el último del anterior
  const blanks = (localDate(`${month}-01`).getDay() + 6) % 7 // getDay: 0 = domingo
  return [...Array<null>(blanks).fill(null), ...daysFrom(`${month}-01`, last.getDate(), workouts, activities)]
}
