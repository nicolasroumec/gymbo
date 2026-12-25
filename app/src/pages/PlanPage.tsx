import { NavLink, Outlet } from 'react-router-dom'
import { useI18n } from '../lib/i18n'

// Marco de las dos secciones del plan: cada una es una ruta, así el botón atrás y recargar funcionan.
export default function PlanPage() {
  const { t } = useI18n()
  return (
    <>
      <h1>{t.plan}</h1>
      <nav className="switch" aria-label={t.plan}>
        <NavLink to="/plan" end>{t.routines}</NavLink>
        <NavLink to="/plan/ejercicios">{t.exercises}</NavLink>
      </nav>
      <Outlet />
    </>
  )
}
