import { useState } from 'react'
import { version } from '../../package.json'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n, type Lang } from '../lib/i18n'
import PageHead from '../components/PageHead'
import Segmented from '../components/Segmented'
import { applyTheme, loadTheme, type Theme } from '../lib/theme'

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n()
  const [theme, setTheme] = useState(loadTheme)
  const [error, setError] = useState(false)

  function changeTheme(next: Theme) {
    setTheme(next)
    applyTheme(next)
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    setError(Boolean(error))
  }

  return (
    <>
      <PageHead title={t.settings} back="/" />
      <div className="settings">
        <Segmented<Lang>
          label={t.language}
          value={lang}
          onChange={setLang}
          options={[{ value: 'es', label: 'Español' }, { value: 'en', label: 'English' }]}
        />
        <Segmented<Theme>
          label={t.theme}
          value={theme}
          onChange={changeTheme}
          options={[
            { value: 'system', label: t.themeSystem },
            { value: 'light', label: t.themeLight },
            { value: 'dark', label: t.themeDark },
          ]}
        />
      </div>
      <ul className="plan-list settings-links">
        <li><Link to="/ajustes/actividades"><span><strong>{t.activityTypes}</strong><span className="muted">{t.activityTypesHint}</span></span></Link></li>
        <li><Link to="/ajustes/exportar"><span><strong>{t.export}</strong><span className="muted">{t.exportHint}</span></span></Link></li>
      </ul>
      {error && <p role="alert" className="error">{t.signOutError}</p>}
      <button type="button" className="secondary wide" onClick={signOut}>{t.signOut}</button>
      <p className="muted small">Gymbo {version}</p>
    </>
  )
}
