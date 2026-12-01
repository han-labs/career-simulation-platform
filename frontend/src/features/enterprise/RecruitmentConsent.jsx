import { useRef, useState } from 'react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import '../../shared/ui/ui.css'

const purposes = [
  { code: 'COMPLETION_SHARE', field: 'completionShare', label: 'Share completion evidence' },
  { code: 'RECRUITMENT_CONTACT', field: 'recruitmentContact', label: 'Allow recruitment invitations' },
  { code: 'PROFILE_SHARE', field: 'profileShare', label: 'Share your display name' },
  { code: 'SUBMISSION_SHARE', field: 'submissionShare', label: 'Share final submissions and attached CVs' },
]

export default function RecruitmentConsent({ completionId }) {
  const { t } = useI18n()
  const [settings, setSettings] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const path = '/v2/completions/' + completionId + '/recruitment-consent'
  async function update(thisPermission, enabled) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      setSettings(thisPermission ? await command(path, { purpose: thisPermission, enabled }, undefined, 'PUT') : await apiRequest(path))
    } catch (failure) {
      setError(failure.message)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return <section className="cs-ui cs-surface cs-stack">
    <h2>{t('Sharing with this enterprise')}</h2>
    {error && <p role="alert">{t(error)}</p>}
    {settings ? <>
      <p><strong>{settings.enterprise}</strong></p>
      <p>{t('Invitations require completion sharing and contact permission. You can separately share your name and submitted work with this company.')}</p>
      {purposes.map(item => <div className="cs-actions" key={item.code}>
        <Button busy={busy} onClick={() => update(item.code, !settings[item.field])}>
          {settings[item.field] ? t('Revoke permission') : t('Grant permission')} · {t(item.label)}
        </Button>
        <span>{settings[item.field] ? t('Sharing permission granted') : t('Permission not granted')}</span>
      </div>)}
    </> : <div><Button busy={busy} onClick={() => update()}>{t('Manage enterprise sharing')}</Button></div>}
  </section>
}
