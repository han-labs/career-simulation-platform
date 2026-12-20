import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Mail, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import { responseLabels } from './recruitmentApi.js'
import '../../shared/ui/ui.css'
import './recruitment.css'

const path = '/v2/me/recruitment/invitations'

function canRespondToInvitation(item) {
  if (!item || item.responseStatus !== 'PENDING') return false
  if (item.source === 'APPLICATION_INVITE' || item.source === 'NOTIFICATION') return false
  if (String(item.id || '').startsWith('app-invite-')) return false
  return true
}

function formatSentAt(value, locale) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export default function RecruitmentInbox({ variant = 'full' }) {
  const { t, locale } = useI18n()
  const [page, setPage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const pending = useRef(false)
  const compact = variant === 'compact'

  async function perform(action) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (failure) {
      setError(failure.message)
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function load(cursor) {
    return perform(async () => {
      const fresh = await apiRequest(path + (cursor ? '?before=' + encodeURIComponent(cursor) : ''))
      setPage({
        invitations: Array.isArray(fresh?.invitations) ? fresh.invitations : [],
        nextBefore: fresh?.nextBefore ?? null,
      })
    })
  }

  function respond(invitation, response) {
    return perform(async () => {
      const confirmed = await command(path + '/' + invitation.id + '/response', { response }, undefined, 'PUT')
      setPage(old => ({
        ...(old ?? {}),
        invitations: (old?.invitations ?? []).map(item => (item.id === confirmed.id ? { ...item, ...confirmed } : item)),
      }))
    })
  }

  useEffect(() => {
    if (!compact) return undefined
    let active = true
    apiRequest(path)
      .then(fresh => {
        if (!active) return
        setPage({
          invitations: Array.isArray(fresh?.invitations) ? fresh.invitations : [],
          nextBefore: fresh?.nextBefore ?? null,
        })
        setError('')
      })
      .catch(failure => {
        if (active) setError(failure?.message || 'Could not load invitations.')
      })
    return () => { active = false }
  }, [compact])

  const loadingInitial = compact && !page && !error
  const activeBusy = busy || loadingInitial
  const invitations = Array.isArray(page?.invitations) ? page.invitations : []
  const selectedItem = selectedId ? (invitations.find(item => item.id === selectedId) ?? null) : null

  if (compact) {
    return (
      <section className="cs-ui profile-panel activity-panel recruitment-inbox recruitment-inbox--compact">
        <div className="activity-panel-head">
          <h2>
            <span className="profile-symbol"><Mail aria-hidden="true" /></span>
            <span>{t('Recruitment invitations')}</span>
          </h2>
          <button
            type="button"
            className="activity-refresh-btn"
            disabled={activeBusy}
            aria-busy={activeBusy || undefined}
            aria-label={t('Refresh invitations')}
            title={t('Refresh invitations')}
            onClick={() => load()}
          >
            <RefreshCw size={15} className={activeBusy ? 'activity-spin' : undefined} aria-hidden="true" />
          </button>
        </div>

        {error && <p className="profile-error" role="alert">{t(error)}</p>}
        {!error && loadingInitial && <p className="cs-caption" role="status">{t('Loading invitations…')}</p>}
        {page && invitations.length === 0 && (
          <p className="profile-empty" role="status">{t('You have no recruitment invitations.')}</p>
        )}

        {invitations.length > 0 && (
          <ul className="recruitment-compact-list">
            {invitations.map(item => {
              const statusText = responseLabels[item.responseStatus] || 'Invitation received'
              const sentLabel = formatSentAt(item.sentAt, locale)
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className="recruitment-compact-card"
                    onClick={() => setSelectedId(item.id)}
                  >
                    <div className="recruitment-compact-card__top">
                      <strong>{item.programTitle || item.title}</strong>
                      <span className={`profile-status recruitment-badge recruitment-badge--${String(item.responseStatus || 'pending').toLowerCase()}`}>
                        {t(statusText)}
                      </span>
                    </div>
                    <span className="recruitment-compact-card__meta">
                      {[item.enterprise, sentLabel].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {page?.nextBefore && (
          <div style={{ marginTop: 10 }}>
            <Button variant="quiet" busy={busy} onClick={() => load(page.nextBefore)}>{t('Next page')}</Button>
          </div>
        )}

        {selectedItem && (
          <Dialog
            title={selectedItem.title || t('Invitation details')}
            description={[selectedItem.enterprise, selectedItem.programTitle, formatSentAt(selectedItem.sentAt, locale)].filter(Boolean).join(' · ')}
            closeLabel={t('Close')}
            onRequestClose={() => setSelectedId(null)}
            footer={(
              <>
                <Button type="button" variant="quiet" onClick={() => setSelectedId(null)}>
                  {t('Close')}
                </Button>
                {selectedItem.scenarioSlug && (
                  <Link
                    className="cs-button cs-button--secondary"
                    to={`/simulations/${encodeURIComponent(selectedItem.scenarioSlug)}`}
                    onClick={() => setSelectedId(null)}
                  >
                    <span>{t('View job')}</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                )}
              </>
            )}
          >
            <div className="cs-stack">
              <div className="recruitment-dialog-meta">
                <span className="profile-status">
                  {t(responseLabels[selectedItem.responseStatus] || 'Invitation received')}
                </span>
                {selectedItem.versionNumber != null && (
                  <span className="cs-caption">{t('Version')} {selectedItem.versionNumber}</span>
                )}
              </div>
              <p className="recruitment-text">{selectedItem.body}</p>
              {canRespondToInvitation(selectedItem) && (
                <div className="cs-actions">
                  <Button variant="primary" disabled={busy} onClick={() => respond(selectedItem, 'ACCEPTED')}>
                    {t('Accept invitation')}
                  </Button>
                  <Button disabled={busy} onClick={() => respond(selectedItem, 'DECLINED')}>
                    {t('Decline invitation')}
                  </Button>
                </div>
              )}
              {selectedItem.responseStatus === 'ACCEPTED' && selectedItem.nextStep && (
                <div className="recruitment-next-step">
                  <h3>{t('Next step after acceptance')}</h3>
                  <p className="recruitment-text">{selectedItem.nextStep}</p>
                </div>
              )}
            </div>
          </Dialog>
        )}
      </section>
    )
  }

  return <section className="cs-ui cs-surface cs-stack recruitment-inbox">
    <h2>{t('Recruitment invitations')}</h2>
    <div><Button busy={busy} onClick={() => load()}>{page ? t('Refresh invitations') : t('View recruitment invitations')}</Button></div>
    {error && <p role="alert">{t(error)}</p>}
    {page && invitations.length === 0 && <p role="status">{t('You have no recruitment invitations.')}</p>}
    {invitations.map(item => <article key={item.id} className="cs-stack recruitment-inbox-item">
      <div><h3>{item.title}</h3><p className="cs-caption">{item.enterprise} · {item.programTitle} · {t('Version')} {item.versionNumber}</p></div>
      <p className="recruitment-text">{item.body}</p>
      <p role="status">{t(responseLabels[item.responseStatus] || 'Invitation received')}</p>
      {canRespondToInvitation(item) && <div className="cs-actions">
        <Button variant="primary" disabled={busy} onClick={() => respond(item, 'ACCEPTED')}>{t('Accept invitation')}</Button>
        <Button disabled={busy} onClick={() => respond(item, 'DECLINED')}>{t('Decline invitation')}</Button>
      </div>}
      {item.responseStatus === 'ACCEPTED' && item.nextStep && <div><h4>{t('Next step after acceptance')}</h4><p className="recruitment-text">{item.nextStep}</p></div>}
    </article>)}
    {page?.nextBefore && <div><Button busy={busy} onClick={() => load(page.nextBefore)}>{t('Next page')}</Button></div>}
  </section>
}
