import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown, ChevronUp, Mail, RefreshCw, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import { getResponseBadgeTone, getResponseCategory, responseLabels } from './recruitmentApi.js'
import '../../shared/ui/ui.css'
import './recruitment.css'

const path = '/v2/me/recruitment/invitations'

const FILTER_OPTIONS = [
  ['all', 'All'],
  ['invited', 'Invited'],
  ['not_suitable', 'Not suitable'],
  ['feedback', 'Feedback'],
]

function canRespondToInvitation(item) {
  if (!item || item.responseStatus !== 'PENDING') return false
  const source = String(item.source || '').toUpperCase()
  if (
    source === 'APPLICATION_INVITE'
    || source === 'APPLICATION_REJECT'
    || source === 'APPLICATION_FEEDBACK'
    || source === 'NOTIFICATION'
  ) {
    return false
  }
  const idStr = String(item.id || '')
  if (idStr.startsWith('app-')) return false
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

function sortTimestamp(item) {
  if (!item?.sentAt) return 0
  const parsed = Date.parse(item.sentAt)
  return Number.isNaN(parsed) ? 0 : parsed
}

export default function RecruitmentInbox({ variant = 'full' }) {
  const { t, locale } = useI18n()
  const [page, setPage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [allModalOpen, setAllModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [sortOrder, setSortOrder] = useState('newest')
  const [expandedModalId, setExpandedModalId] = useState(null)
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

  function load(cursor, append = false) {
    return perform(async () => {
      const fresh = await apiRequest(path + (cursor ? '?before=' + encodeURIComponent(cursor) : ''))
      const incoming = Array.isArray(fresh?.invitations) ? fresh.invitations : []
      setPage(old => {
        if (!append || !old?.invitations?.length) {
          return { invitations: incoming, nextBefore: fresh?.nextBefore ?? null }
        }
        const seen = new Set(old.invitations.map(item => String(item.id)))
        return {
          invitations: [...old.invitations, ...incoming.filter(item => !seen.has(String(item.id)))],
          nextBefore: fresh?.nextBefore ?? null,
        }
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
        if (active) setError(failure?.message || 'Could not load employer responses.')
      })
    return () => { active = false }
  }, [compact])

  const loadingInitial = compact && !page && !error
  const activeBusy = busy || loadingInitial

  const newestFirstItems = useMemo(() => {
    const raw = Array.isArray(page?.invitations) ? page.invitations : []
    return [...raw].sort((a, b) => sortTimestamp(b) - sortTimestamp(a))
  }, [page])

  const compactItems = newestFirstItems.slice(0, 3)
  const selectedItem = selectedId ? (newestFirstItems.find(item => item.id === selectedId) ?? null) : null

  const filteredModalItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const matching = newestFirstItems.filter(item => {
      if (categoryFilter !== 'all' && getResponseCategory(item) !== categoryFilter) {
        return false
      }
      if (!query) return true
      return [item.programTitle, item.title, item.enterprise, item.body, item.nextStep]
        .filter(Boolean)
        .some(value => String(value).toLowerCase().includes(query))
    })
    if (sortOrder === 'oldest') {
      return [...matching].sort((a, b) => sortTimestamp(a) - sortTimestamp(b))
    }
    return matching
  }, [newestFirstItems, searchQuery, categoryFilter, sortOrder])

  function resetAllModalFilters() {
    setSearchQuery('')
    setCategoryFilter('all')
    setSortOrder('newest')
  }

  function openAllModal() {
    setExpandedModalId(newestFirstItems[0]?.id ?? null)
    setAllModalOpen(true)
  }

  function renderResponseDetail(item, onNavigateJob) {
    return (
      <div className="cs-stack">
        <div className="recruitment-dialog-meta">
          <span className={`profile-status recruitment-badge recruitment-badge--${getResponseBadgeTone(item.responseStatus)}`}>
            {t(responseLabels[item.responseStatus] || 'Employer response')}
          </span>
          {item.versionNumber != null && (
            <span className="cs-caption">{t('Version')} {item.versionNumber}</span>
          )}
          {item.sentAt && (
            <span className="cs-caption">{formatSentAt(item.sentAt, locale)}</span>
          )}
        </div>
        {item.body && <p className="recruitment-text">{item.body}</p>}
        {canRespondToInvitation(item) && (
          <div className="cs-actions">
            <Button variant="primary" disabled={busy} onClick={() => respond(item, 'ACCEPTED')}>
              {t('Accept invitation')}
            </Button>
            <Button disabled={busy} onClick={() => respond(item, 'DECLINED')}>
              {t('Decline invitation')}
            </Button>
          </div>
        )}
        {item.responseStatus === 'ACCEPTED' && item.nextStep && (
          <div className="recruitment-next-step">
            <h3>{t('Next step after acceptance')}</h3>
            <p className="recruitment-text">{item.nextStep}</p>
          </div>
        )}
        {item.scenarioSlug && (
          <div>
            <Link
              className="cs-button cs-button--secondary"
              to={`/simulations/${encodeURIComponent(item.scenarioSlug)}`}
              onClick={onNavigateJob}
            >
              <span>{t('View job')}</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    )
  }

  if (compact) {
    return (
      <section className="cs-ui profile-panel activity-panel recruitment-inbox recruitment-inbox--compact">
        <div className="activity-panel-head">
          <h2>
            <span className="profile-symbol"><Mail aria-hidden="true" /></span>
            <span>{t('Employer responses')}</span>
          </h2>
          <button
            type="button"
            className="activity-refresh-btn"
            disabled={activeBusy}
            aria-busy={activeBusy || undefined}
            aria-label={t('Refresh employer responses')}
            title={t('Refresh employer responses')}
            onClick={() => load()}
          >
            <RefreshCw size={15} className={activeBusy ? 'activity-spin' : undefined} aria-hidden="true" />
          </button>
        </div>

        {error && <p className="profile-error" role="alert">{t(error)}</p>}
        {!error && loadingInitial && <p className="cs-caption" role="status">{t('Loading employer responses…')}</p>}
        {page && newestFirstItems.length === 0 && (
          <p className="profile-empty" role="status">{t('No employer responses yet.')}</p>
        )}

        {compactItems.length > 0 && (
          <ul className="recruitment-compact-list">
            {compactItems.map(item => {
              const statusText = responseLabels[item.responseStatus] || 'Employer response'
              const badgeTone = getResponseBadgeTone(item.responseStatus)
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
                      <span className={`profile-status recruitment-badge recruitment-badge--${badgeTone}`}>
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

        {(newestFirstItems.length > 0 || page?.nextBefore) && (
          <div className="recruitment-compact-footer">
            <button
              type="button"
              className="recruitment-view-all-link"
              onClick={openAllModal}
            >
              {t('View all')}
              {newestFirstItems.length > 3 ? ` (${newestFirstItems.length})` : ''}
            </button>
          </div>
        )}

        {selectedItem && (
          <Dialog
            title={selectedItem.title || selectedItem.programTitle || t('Employer response')}
            description={[selectedItem.enterprise, selectedItem.programTitle, formatSentAt(selectedItem.sentAt, locale)].filter(Boolean).join(' · ')}
            closeLabel={t('Close')}
            onRequestClose={() => setSelectedId(null)}
            footer={(
              <Button type="button" variant="quiet" onClick={() => setSelectedId(null)}>
                {t('Close')}
              </Button>
            )}
          >
            {renderResponseDetail(selectedItem, () => setSelectedId(null))}
          </Dialog>
        )}

        {allModalOpen && (
          <Dialog
            wide
            className="recruitment-all-dialog"
            title={t('Employer responses')}
            description={t('Search, filter, and review all invitations, feedback, and updates from employers.')}
            closeLabel={t('Close')}
            onRequestClose={() => setAllModalOpen(false)}
            footer={(
              <>
                {page?.nextBefore && (
                  <Button type="button" variant="secondary" busy={busy} onClick={() => load(page.nextBefore, true)}>
                    {t('Load more responses')}
                  </Button>
                )}
                <Button type="button" variant="quiet" onClick={() => setAllModalOpen(false)}>
                  {t('Close')}
                </Button>
              </>
            )}
          >
            <div className="recruitment-modal-controls">
              <label className="recruitment-search-field">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  aria-label={t('Search employer responses')}
                  placeholder={t('Search job, company, or message…')}
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </label>
              <label className="recruitment-sort-field">
                <span className="sr-only">{t('Sort responses')}</span>
                <select
                  aria-label={t('Sort responses')}
                  value={sortOrder}
                  onChange={e => setSortOrder(e.target.value)}
                >
                  <option value="newest">{t('Newest')}</option>
                  <option value="oldest">{t('Oldest')}</option>
                </select>
              </label>
            </div>

            <div className="recruitment-filter-pills" role="group" aria-label={t('Filter employer responses')}>
              {FILTER_OPTIONS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={categoryFilter === key}
                  className={`recruitment-filter-pill${categoryFilter === key ? ' is-active' : ''}`}
                  onClick={() => setCategoryFilter(key)}
                >
                  {t(label)}
                </button>
              ))}
            </div>

            {filteredModalItems.length === 0 ? (
              <div className="recruitment-modal-empty">
                <p role="status">{t('No employer responses match these filters.')}</p>
                <Button type="button" variant="secondary" onClick={resetAllModalFilters}>
                  {t('Reset filters')}
                </Button>
              </div>
            ) : (
              <ul className="recruitment-modal-list">
                {filteredModalItems.map(item => {
                  const statusText = responseLabels[item.responseStatus] || 'Employer response'
                  const badgeTone = getResponseBadgeTone(item.responseStatus)
                  const sentLabel = formatSentAt(item.sentAt, locale)
                  const isOpen = expandedModalId === item.id
                  return (
                    <li key={item.id} className="recruitment-modal-item">
                      <button
                        type="button"
                        className="recruitment-modal-row-btn"
                        aria-expanded={isOpen}
                        onClick={() => setExpandedModalId(prev => (prev === item.id ? null : item.id))}
                      >
                        <div className="recruitment-compact-card__top">
                          <strong>{item.programTitle || item.title}</strong>
                          <span className={`profile-status recruitment-badge recruitment-badge--${badgeTone}`}>
                            {t(statusText)}
                          </span>
                        </div>
                        <div className="recruitment-modal-row-meta">
                          <span>{[item.enterprise, sentLabel].filter(Boolean).join(' · ')}</span>
                          {isOpen ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                        </div>
                      </button>
                      {isOpen && (
                        <div className="recruitment-modal-expanded">
                          {item.title && item.programTitle && item.title !== item.programTitle && (
                            <p className="recruitment-modal-subtitle">{item.title}</p>
                          )}
                          {renderResponseDetail(item, () => setAllModalOpen(false))}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </Dialog>
        )}
      </section>
    )
  }

  return (
    <section className="cs-ui cs-surface cs-stack recruitment-inbox">
      <h2>{t('Employer responses')}</h2>
      <div>
        <Button busy={busy} onClick={() => load()}>
          {page ? t('Refresh employer responses') : t('View employer responses')}
        </Button>
      </div>
      {error && <p role="alert">{t(error)}</p>}
      {page && newestFirstItems.length === 0 && <p role="status">{t('No employer responses yet.')}</p>}
      {newestFirstItems.map(item => (
        <article key={item.id} className="cs-stack recruitment-inbox-item">
          <div>
            <h3>{item.title || item.programTitle}</h3>
            <p className="cs-caption">
              {[item.enterprise, item.programTitle, item.versionNumber != null ? `${t('Version')} ${item.versionNumber}` : ''].filter(Boolean).join(' · ')}
            </p>
          </div>
          {renderResponseDetail(item)}
        </article>
      ))}
      {page?.nextBefore && (
        <div>
          <Button variant="quiet" busy={busy} onClick={() => load(page.nextBefore, true)}>{t('Next page')}</Button>
        </div>
      )}
    </section>
  )
}
