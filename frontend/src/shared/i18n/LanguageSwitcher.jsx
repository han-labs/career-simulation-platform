import { useI18n } from './useI18n.js'

export default function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n()
  const showVietnam = locale === 'en'
  const label = t(showVietnam ? 'Switch to Vietnamese' : 'Switch to English')
  return (
    <button type="button" className="language-switcher" aria-label={label} title={label}
      onClick={() => setLocale(showVietnam ? 'vi' : 'en')}>
      <svg aria-hidden="true" viewBox="0 0 30 20" width="23" height="15">
        {showVietnam ? <>
          <path fill="#d51e28" d="M0 0h30v20H0z" />
          <path fill="#ffdb45" d="m15 4 1.5 4.5h4.7l-3.8 2.8 1.5 4.5-3.9-2.8-3.9 2.8 1.5-4.5-3.8-2.8h4.7z" />
        </> : <>
          <path fill="#173356" d="M0 0h30v20H0z" />
          <path d="M0 0l30 20M30 0 0 20" stroke="white" strokeWidth="4" />
          <path d="M0 0l30 20M30 0 0 20" stroke="#c52335" strokeWidth="1.5" />
          <path d="M15 0v20M0 10h30" stroke="white" strokeWidth="7" />
          <path d="M15 0v20M0 10h30" stroke="#c52335" strokeWidth="4" />
        </>}
      </svg>
    </button>
  )
}
