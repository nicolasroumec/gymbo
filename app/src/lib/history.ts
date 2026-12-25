import type { Lang } from './i18n'

// "2026-01-08" como fecha local. new Date("2026-01-08") la toma en UTC y en Argentina mostraría el 7.
export function localDate(date: string): Date {
  return new Date(`${date}T00:00`)
}

export function formatDate(date: string, lang: Lang): string {
  return localDate(date).toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

// Sin día de la semana, para donde hay poco lugar (ejes de los gráficos).
export function formatShortDate(date: string, lang: Lang): string {
  return localDate(date).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' })
}

// Lo que muestra el historial según su dirección: un día (2026-01-08) o un mes sin día elegido (2026-01). Si no se entiende, hoy.
export function readDay(param: string | undefined, today: string): { month: string; date: string | null } {
  const isMonth = /^\d{4}-\d{2}$/.test(param ?? '')
  const date = isMonth ? `${param}-01` : (param ?? '')
  // Ida y vuelta: descarta también fechas que no existen, como el 30 de febrero.
  if (localDate(date).toLocaleDateString('sv') !== date) return { month: today.slice(0, 7), date: today }
  return { month: date.slice(0, 7), date: isMonth ? null : date }
}
