import { useRef, useState } from 'react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import { responseLabels } from './recruitmentApi.js'
import '../../shared/ui/ui.css'
import './recruitment.css'

const path = '/v2/me/recruitment/invitations'

export default function RecruitmentInbox() {
  const { t } = useI18n()
  const [page, setPage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  async function perform(action) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try { await action() } catch (failure) { setError(failure.message) }
    finally { pending.current = false; setBusy(false) }
  }
  function load(cursor) {
    return perform(async () => {
      const fresh = await apiRequest(path + (cursor ? '?before=' + cursor : ''))
      setPage(fresh)
    })
  }
  function respond(invitation, response) {
    return perform(async () => {
      const confirmed = await command(path + '/' + invitation.id + '/response', { response }, undefined, 'PUT')
      setPage(old => ({ ...old, invitations: old.invitations.map(item => item.id === confirmed.id ? confirmed : item) }))
    })
  }
  return <section className="cs-ui cs-surface cs-stack recruitment-inbox">
    <h2>{t('Recruitment invitations')}</h2>
    <div><Button busy={busy} onClick={() => load()}>{page ? t('Refresh invitations') : t('View recruitment invitations')}</Button></div>
    {error && <p role="alert">{t(error)}</p>}
    {page?.invitations.length === 0 && <p role="status">{t('You have no recruitment invitations.')}</p>}
    {page?.invitations.map(item => <article key={item.id} className="cs-stack recruitment-inbox-item">
      <div><h3>{item.title}</h3><p className="cs-caption">{item.enterprise} · {item.programTitle} · {t('Version')} {item.versionNumber}</p></div>
      <p className="recruitment-text">{item.body}</p>
      <p role="status">{t(responseLabels[item.responseStatus])}</p>
      {item.responseStatus === 'PENDING' && <div className="cs-actions">
        <Button variant="primary" disabled={busy} onClick={() => respond(item, 'ACCEPTED')}>{t('Accept invitation')}</Button>
        <Button disabled={busy} onClick={() => respond(item, 'DECLINED')}>{t('Decline invitation')}</Button>
      </div>}
      {item.responseStatus === 'ACCEPTED' && item.nextStep && <div><h4>{t('Next step after acceptance')}</h4><p className="recruitment-text">{item.nextStep}</p></div>}
    </article>)}
    {page?.nextBefore && <div><Button busy={busy} onClick={() => load(page.nextBefore)}>{t('Next page')}</Button></div>}
  </section>
}
