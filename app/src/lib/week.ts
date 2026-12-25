import { localDate } from './history'
import { weekStart } from './stats'

type Dated = { date: string }

export type WeekDay<W, A> = { date: string; workouts: W[]; activities: A[] }

// Los siete días de la semana de today, de lunes a domingo, con lo hecho en cada uno. Lo de otras semanas se ignora.
export function weekDays<W extends Dated, A extends Dated>(today: string, workouts: readonly W[], activities: readonly A[]): WeekDay<W, A>[] {
  const monday = weekStart(today)
  return Array.from({ length: 7 }, (_, i) => {
    const d = localDate(monday)
    d.setDate(d.getDate() + i) // pasa solo al mes o año siguiente
    const date = d.toLocaleDateString('sv')
    return {
      date,
      workouts: workouts.filter((w) => w.date === date),
      activities: activities.filter((a) => a.date === date),
    }
  })
}
