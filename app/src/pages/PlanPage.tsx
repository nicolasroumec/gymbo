import { Link } from 'react-router-dom'
import { useI18n } from '../lib/i18n'

// Menú de las pantallas del plan. El diseño definitivo llega con el incremento 13.
export default function PlanPage() {
  const { t } = useI18n()
  return (
    <>
      <h1>{t.plan}</h1>
      <nav className="menu" aria-label={t.plan}>
        <Link to="/plan/rutinas">{t.routines}</Link>
        <Link to="/plan/ejercicios">{t.exercises}</Link>
        <Link to="/plan/grupos">{t.muscleGroups}</Link>
      </nav>
    </>
  )
}
