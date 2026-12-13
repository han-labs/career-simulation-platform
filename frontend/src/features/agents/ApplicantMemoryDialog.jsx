import { useEffect, useState } from 'react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import FeedbackPanel from '../../shared/ui/FeedbackPanel.jsx'
import FormField from '../../shared/ui/FormField.jsx'

const labels = [['goal', 'Career goal'], ['preferredRole', 'Preferred role'], ['preferredLocation', 'Preferred location']]
const memoryPath = agent => '/v2/agents/' + encodeURIComponent(agent.id) + '/memory'

export default function ApplicantMemoryDialog({ agentId = null, onClose }) {
  const { t } = useI18n()
  const [agent, setAgent] = useState(null)
  const [settings, setSettings] = useState(null)
  const [profileSignals, setProfileSignals] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [confirmForget, setConfirmForget] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const assignedPromise = agentId
          ? Promise.resolve({ id: agentId })
          : apiRequest('/v2/agents', { cache: 'no-store' }).then(rows => (Array.isArray(rows) ? rows[0] : null))
        const profilePromise = apiRequest('/v2/me/candidate-profile', { cache: 'no-store' }).catch(() => null)
        const [assigned, profile] = await Promise.all([assignedPromise, profilePromise])
        if (!active) return
        if (profile) {
          const skills = Array.isArray(profile.details?.skills) ? profile.details.skills.filter(Boolean) : []
          const major = typeof profile.education?.major === 'string' ? profile.education.major.trim() : ''
          const location = typeof profile.details?.location === 'string' ? profile.details.location.trim() : ''
          if (skills.length || major || location) {
            setProfileSignals({ skills, major, location })
          }
        }
        if (!assigned) {
          setStatus('unavailable')
          return
        }
        setAgent(assigned)
        const saved = await apiRequest(memoryPath(assigned), { cache: 'no-store' })
        if (active) { setSettings(saved); setStatus('ready') }
      } catch {
        if (active) setStatus('unavailable')
      }
    }
    void load()
    return () => { active = false }
  }, [agentId])

  async function save(forget = false) {
    if (!agent || !settings || status === 'saving') return
    setStatus('saving')
    setError('')
    try {
      await command(memoryPath(agent), forget ? { revision: settings.revision, enabled: false } : settings, undefined, 'PUT')
      onClose()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setStatus('ready')
    }
  }

  const saving = status === 'saving'
  return <Dialog title={t('Agent memory')} closeLabel={t('Close dialog')} busy={saving} onRequestClose={onClose}
    description={t('Choose what the Agent can remember when you ask for recommendations in another chat.')}
    footer={<>
      <Button disabled={saving} onClick={confirmForget ? () => setConfirmForget(false) : onClose}>{t('Cancel')}</Button>
      {confirmForget
        ? <Button variant="danger" busy={saving} onClick={() => save(true)}>{t('Forget preferences')}</Button>
        : settings && <Button variant="primary" disabled={!settings.enabled} busy={saving} onClick={() => save()}>{t('Save preferences')}</Button>}
    </>}>
    {status === 'loading' && <p role="status">{t('Loading preferences…')}</p>}
    {status === 'unavailable' && <p>{t('Agent memory is unavailable for this account.')}</p>}
    {error && <FeedbackPanel kind="error">{t(error)}</FeedbackPanel>}
    {profileSignals && !confirmForget && (
      <div className="student-memory-synced" aria-label={t('Synced from your Profile')}>
        <div className="student-memory-synced__head">
          <strong>{t('Synced from your Profile')}</strong>
          <a href="/dashboard" onClick={event => { event.preventDefault(); onClose(); window.location.assign('/dashboard') }}>{t('Edit in profile')}</a>
        </div>
        <div className="student-memory-synced__chips">
          {profileSignals.major && <span className="student-memory-synced__chip">{profileSignals.major}</span>}
          {profileSignals.location && <span className="student-memory-synced__chip">{profileSignals.location}</span>}
          {profileSignals.skills.map(skill => (
            <span key={skill} className="student-memory-synced__chip">{skill}</span>
          ))}
        </div>
      </div>
    )}
    {settings && (confirmForget ? <p>{t('Remove the saved preferences and turn memory off?')}</p>
      : <div className="cs-stack">
        <label><input type="checkbox" checked={settings.enabled} disabled={saving}
          onChange={event => {
            if (!event.target.checked && settings.revision) setConfirmForget(true)
            else setSettings({ ...settings, enabled: event.target.checked })
          }} /> {t('Remember my preferences')}</label>
        {settings.enabled && labels.map(([key, label]) => <FormField key={key} label={t(label)}>
          <input type="text" maxLength={160} value={settings[key]} disabled={saving}
            onChange={event => setSettings({ ...settings, [key]: event.target.value })} />
        </FormField>)}
      </div>)}
  </Dialog>
}
