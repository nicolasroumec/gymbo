import { Link } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import Icon from './Icon'

// Título de una pantalla interna, con la flecha para volver a la que la contiene.
export default function PageHead({ title, back }: { title: string; back: string }) {
  const { t } = useI18n()
  return (
    <header className="back-head">
      <Link to={back} className="icon-button" aria-label={t.back}><Icon name="back" /></Link>
      <h1>{title}</h1>
    </header>
  )
}
