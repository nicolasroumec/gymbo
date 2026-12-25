import { NavLink, Outlet } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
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
  return (
    <>
      <main>
        <Outlet />
      </main>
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
