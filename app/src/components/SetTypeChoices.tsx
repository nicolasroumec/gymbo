import { useId } from 'react'
import { useI18n } from '../lib/i18n'
import { SET_TYPES, type SetType } from '../lib/draft'

// Tipo de serie: una opción por fila, con su explicación.
export default function SetTypeChoices({ value, onChange }: { value: SetType; onChange: (type: SetType) => void }) {
  const { t } = useI18n()
  const name = useId()
  return (
    <fieldset className="choices">
      <legend>{t.defaultSetType}</legend>
      {SET_TYPES.map((type) => (
        <label key={type}>
          <input type="radio" name={name} checked={value === type} onChange={() => onChange(type)} />
          <span>
            <strong>{t[`setType_${type}`]}</strong>
            <span className="muted small">{t[`setHelp_${type}`]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
