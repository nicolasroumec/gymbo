import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { isStarted, loadDraft } from '../lib/draft'
import { useI18n } from '../lib/i18n'
import { useRest } from '../lib/rest'
import { formatTimestamp } from '../lib/video'
import Icon from './Icon'

// name es a la vez el ícono y la clave del texto.
const tabs = [
  { to: '/', name: 'home' },
  { to: '/historial', name: 'history' },
  { to: '/progreso', name: 'progress' },
  { to: '/plan', name: 'plan' },
] as const

export default function Layout() {
  const { t } = useI18n()
  const rest = useRest()
  // La sesión se carga en otra pantalla, sin este Layout: al volver se monta de nuevo y lee el borrador al día.
  const [draft] = useState(loadDraft)
  // Inicio ya tiene su botón para seguir: ahí la barra aparece solo si hay un descanso que mostrar.
  const { pathname } = useLocation()
  const showResume = isStarted(draft) && (pathname !== '/' || rest.left !== null)
  return (
    <>
      <main>
        <Outlet />
      </main>
      {showResume && (
        <Link to="/sesion" className="resume">
          <span>{draft?.editing ? t.editingWorkout : t.workoutInProgress}</span>
          <strong className="num">{rest.left === null ? t.resume : `${t.rest} ${formatTimestamp(rest.left)}`}</strong>
        </Link>
      )}
      <nav className="tabs" aria-label={t.sections}>
        <span className="brand">Gymbo</span>
        {tabs.map((tab) => (
          // end solo en "/": si no, Inicio quedaría activa en todas las rutas; Plan sigue activa en /plan/grupos
          <NavLink key={tab.to} to={tab.to} end={tab.to === '/'}>
            <Icon name={tab.name} />
            {t[tab.name]}
          </NavLink>
        ))}
      </nav>
    </>
  )
}
