import { useI18n } from '../../shared/i18n/useI18n.js'

export default function ProfileStatus({ value }) {
  const { t } = useI18n()
  const translated = t(value)
  const label = translated === value && typeof value === 'string'
    ? value.charAt(0) + value.slice(1).toLowerCase().replaceAll('_', ' ')
    : translated
  return <span className="profile-status" data-state={value}>{label}</span>
}
