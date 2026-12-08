import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Copy,
  ExternalLink,
  FileText,
  MoreHorizontal,
  Plus,
  Power,
  Search,
  XCircle,
} from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import './enterpriseHub.css'

const PAGE_SIZE = 10

function deriveJobStatus(version) {
  if (!version) return 'DRAFT'
  if (version.status === 'PUBLISHED' && version.availabilityStatus === 'AVAILABLE') return 'OPEN'
  if (version.status === 'PUBLISHED') return 'CLOSED'
  return 'DRAFT'
}

function formatSalary(metadata, t) {
  if (!metadata) return ''
  if (metadata.salaryNegotiable) return t('Negotiable')
  const min = metadata.salaryMin
  const max = metadata.salaryMax
  if (min == null && max == null) return ''
  const currency = metadata.salaryCurrency || 'VND'
  const fmt = val => {
    if (currency === 'VND' && val >= 1000000) {
      const m = val / 1000000
      return Number.isInteger(m) ? `${m}M` : `${m.toFixed(1)}M`
    }
    return String(val)
  }
  if (min != null && max != null) return `${fmt(min)}–${fmt(max)} ${currency}`
  if (min != null) return `${t('From')} ${fmt(min)} ${currency}`
  return `${t('Up to')} ${fmt(max)} ${currency}`
}

function formatWorkMode(mode, t) {
  if (mode === 'ONSITE') return t('Onsite')
  if (mode === 'HYBRID') return t('Hybrid')
  if (mode === 'REMOTE') return t('Remote')
  return ''
}

function formatDeadline(isoString, locale) {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function groupLatestByScenario(versions, stats) {
  const countsByScenario = new Map()
  for (const item of stats || []) {
    const prev = countsByScenario.get(item.scenarioId) || 0
    countsByScenario.set(item.scenarioId, prev + (item.enrollments || 0))
  }
  const byScenario = new Map()
  for (const v of versions || []) {
    const existing = byScenario.get(v.scenarioId)
    if (!existing || v.versionNumber > existing.versionNumber) {
      byScenario.set(v.scenarioId, v)
    }
  }
  return Array.from(byScenario.values()).map(v => ({
    ...v,
    jobStatus: deriveJobStatus(v),
    applicantsCount: countsByScenario.get(v.scenarioId) ?? 0,
  }))
}

export default function EnterpriseWorkspace() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [membership, setMembership] = useState(null)
  const [versions, setVersions] = useState([])
  const [stats, setStats] = useState([])
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [openMenuId, setOpenMenuId] = useState('')

  const [tab, setTab] = useState('ALL')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [page, setPage] = useState(1)

  const [reloadTick, setReloadTick] = useState(0)

  const fetchHubData = useCallback(async signal => {
    const [member, versionList] = await Promise.all([
      apiRequest('/v2/enterprises/me', { signal }),
      apiRequest('/v2/enterprise/scenario-versions', { signal }),
    ])
    if (signal?.aborted) return null
    let summary
    try {
      const response = await apiRequest(`/v2/enterprises/${member.enterpriseId}/participation-summary`, { signal })
      summary = Array.isArray(response) ? response : []
    } catch {
      summary = []
    }
    return {
      member,
      versionList: Array.isArray(versionList) ? versionList : [],
      summary,
    }
  }, [])

  const loadHub = useCallback(() => {
    setLoading(true)
    setError('')
    setReloadTick(tick => tick + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetchHubData(controller.signal)
      .then(data => {
        if (!data || controller.signal.aborted) return
        setMembership(data.member)
        setVersions(data.versionList)
        setStats(data.summary)
      })
      .catch(failure => {
        if (!controller.signal.aborted) {
          setError(failure.message || t('Could not load recruitment hub.'))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [fetchHubData, reloadTick, t])

  useEffect(() => {
    if (!openMenuId) return
    const onKey = event => {
      if (event.key === 'Escape') setOpenMenuId('')
    }
    const onClick = event => {
      if (!event.target.closest?.('.enterprise-menu-wrap')) setOpenMenuId('')
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [openMenuId])

  const jobs = useMemo(() => groupLatestByScenario(versions, stats), [versions, stats])

  const counts = useMemo(() => {
    let open = 0
    let drafts = 0
    let closed = 0
    for (const job of jobs) {
      if (job.jobStatus === 'OPEN') open += 1
      else if (job.jobStatus === 'DRAFT') drafts += 1
      else closed += 1
    }
    return { total: jobs.length, open, drafts, closed }
  }, [jobs])

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase()
    const effectiveStatus = statusFilter !== 'ALL' ? statusFilter : tab
    return jobs.filter(job => {
      if (effectiveStatus !== 'ALL' && job.jobStatus !== effectiveStatus) return false
      if (!query) return true
      const m = job.metadata || {}
      return [m.targetRole, m.title, m.careerTrack, m.experienceLevel, m.location]
        .filter(Boolean)
        .some(value => value.toLowerCase().includes(query))
    })
  }, [jobs, search, statusFilter, tab])

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedJobs = filteredJobs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  function handleTabChange(nextTab) {
    setTab(nextTab)
    setStatusFilter(nextTab)
    setPage(1)
  }

  function handleStatusDropdown(nextStatus) {
    setStatusFilter(nextStatus)
    setTab(nextStatus)
    setPage(1)
  }

  async function toggleAvailability(job) {
    const nextAvailability = job.availabilityStatus === 'AVAILABLE' ? 'ARCHIVED' : 'AVAILABLE'
    setBusyId(job.id)
    setActionError('')
    setOpenMenuId('')
    try {
      await command(
        `/v2/enterprise/scenarios/${job.scenarioId}/availability`,
        { status: nextAvailability },
        job.scenarioRevision,
      )
      await loadHub()
    } catch (failure) {
      setActionError(failure.message || t('Could not update job availability.'))
    } finally {
      setBusyId('')
    }
  }

  async function createNewVersion(job) {
    setBusyId(job.id)
    setActionError('')
    setOpenMenuId('')
    try {
      const created = await command(
        `/v2/enterprise/scenarios/${job.scenarioId}/versions`,
        { sourceVersionId: job.id },
      )
      navigate(`/enterprise/jobs/${job.scenarioId}/edit?version=${encodeURIComponent(created.id)}`)
    } catch (failure) {
      setActionError(failure.message || t('Could not create a new version.'))
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="cs-ui enterprise-hub" aria-label={t('Recruitment management')}>
      <header className="enterprise-hub-header">
        <div>
          <h1>{t('Recruitment management')}</h1>
          <p>{t('Job posts paired with practical job experiences')}</p>
        </div>
        <Link className="cs-button cs-button--primary" to="/enterprise/jobs/new">
          <Plus size={18} aria-hidden="true" />
          <span>{t('Create job from JD')}</span>
        </Link>
      </header>

      {membership && membership.publishingPermission === false && (
        <div role="status" className="enterprise-hub-banner">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{t('Your enterprise account is pending publishing approval. You can save drafts, but publishing requires administrator approval.')}</span>
        </div>
      )}

      {actionError && (
        <div role="alert" className="enterprise-hub-banner">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{t(actionError)}</span>
        </div>
      )}

      {error ? (
        <div role="alert" className="enterprise-hub-panel enterprise-hub-empty">
          <h2>{t('Unable to load recruitment management')}</h2>
          <p>{t(error)}</p>
          <Button variant="primary" onClick={() => loadHub()}>{t('Retry')}</Button>
        </div>
      ) : (
        <>
          <div className="enterprise-kpi-grid" aria-label={t('Recruitment summary')}>
            <article className="enterprise-kpi-card">
              <div>
                <span className="enterprise-kpi-label">{t('Total job posts')}</span>
                <strong className="enterprise-kpi-value">{loading ? '—' : counts.total}</strong>
              </div>
              <span className="enterprise-kpi-icon enterprise-kpi-icon--neutral" aria-hidden="true">
                <FileText size={20} />
              </span>
            </article>
            <article className="enterprise-kpi-card">
              <div>
                <span className="enterprise-kpi-label">{t('Open')}</span>
                <strong className="enterprise-kpi-value">{loading ? '—' : counts.open}</strong>
              </div>
              <span className="enterprise-kpi-icon enterprise-kpi-icon--open" aria-hidden="true">
                <CheckCircle2 size={20} />
              </span>
            </article>
            <article className="enterprise-kpi-card">
              <div>
                <span className="enterprise-kpi-label">{t('Drafts')}</span>
                <strong className="enterprise-kpi-value">{loading ? '—' : counts.drafts}</strong>
              </div>
              <span className="enterprise-kpi-icon enterprise-kpi-icon--draft" aria-hidden="true">
                <CircleDot size={20} />
              </span>
            </article>
          </div>

          <div className="enterprise-hub-panel">
            <div className="enterprise-hub-tabs" role="tablist" aria-label={t('Filter job posts by status')}>
              {[
                { id: 'ALL', label: t('All'), count: counts.total },
                { id: 'OPEN', label: t('Open'), count: counts.open },
                { id: 'DRAFT', label: t('Drafts'), count: counts.drafts },
                { id: 'CLOSED', label: t('Closed'), count: counts.closed },
              ].map(item => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  className="enterprise-hub-tab"
                  onClick={() => handleTabChange(item.id)}
                >
                  {item.label} ({item.count})
                </button>
              ))}
            </div>

            <div className="enterprise-hub-filters">
              <label className="enterprise-hub-search">
                <Search size={17} aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={e => { setSearch(e.target.value); setPage(1) }}
                  placeholder={t('Search position, skill, or job experience...')}
                  aria-label={t('Search position, skill, or job experience...')}
                />
              </label>
              <select
                className="enterprise-hub-select"
                aria-label={t('Status filter')}
                value={statusFilter}
                onChange={e => handleStatusDropdown(e.target.value)}
              >
                <option value="ALL">{t('All statuses')}</option>
                <option value="OPEN">{t('Open')}</option>
                <option value="DRAFT">{t('Draft')}</option>
                <option value="CLOSED">{t('Closed')}</option>
              </select>
            </div>

            {loading ? (
              <div className="enterprise-skeleton-list" role="status" aria-label={t('Loading job posts…')}>
                <div className="enterprise-skeleton-row" />
                <div className="enterprise-skeleton-row" />
                <div className="enterprise-skeleton-row" />
              </div>
            ) : pagedJobs.length === 0 ? (
              <div className="enterprise-hub-empty">
                <h2>{jobs.length === 0 ? t('No job posts yet') : t('No matching job posts')}</h2>
                <p>
                  {jobs.length === 0
                    ? t('Create your first job post from a JD and pair it with a practical job experience.')
                    : t('Try adjusting your search query or status filter.')}
                </p>
                {jobs.length === 0 && (
                  <Link className="cs-button cs-button--primary" to="/enterprise/jobs/new">
                    <Plus size={18} aria-hidden="true" />
                    <span>{t('Create job from JD')}</span>
                  </Link>
                )}
              </div>
            ) : (
              <>
                <div className="enterprise-table-wrap">
                  <table className="enterprise-table">
                    <thead>
                      <tr>
                        <th scope="col">{t('Position')}</th>
                        <th scope="col">{t('Job experience')}</th>
                        <th scope="col">{t('Status')}</th>
                        <th scope="col">{t('Applicants')}</th>
                        <th scope="col">{t('Deadline')}</th>
                        <th scope="col">{t('Actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedJobs.map(job => {
                        const m = job.metadata || {}
                        const subLine = [
                          m.experienceLevel,
                          formatWorkMode(m.workMode, t),
                          formatSalary(m, t),
                        ].filter(Boolean).join(' · ') || m.careerTrack || '—'
                        const isDraft = job.jobStatus === 'DRAFT'
                        const isOpen = job.jobStatus === 'OPEN'
                        const primaryTarget = isDraft
                          ? `/enterprise/jobs/${job.scenarioId}/edit?version=${encodeURIComponent(job.id)}`
                          : `/enterprise/analytics/${job.scenarioId}`
                        return (
                          <tr key={job.id}>
                            <td>
                              <span className="enterprise-cell-title">{m.targetRole || m.title}</span>
                              <span className="enterprise-cell-sub">{subLine}</span>
                            </td>
                            <td>
                              <span className="enterprise-cell-title">{m.title}</span>
                              <span className="enterprise-cell-sub">
                                V{job.versionNumber} · {m.estimatedMinutes || 30} {t('min')}
                              </span>
                            </td>
                            <td>
                              {isOpen && (
                                <span className="enterprise-status-pill enterprise-status-pill--open">
                                  <CheckCircle2 size={14} aria-hidden="true" />
                                  <span>{t('Open')}</span>
                                </span>
                              )}
                              {isDraft && (
                                <span className="enterprise-status-pill enterprise-status-pill--draft">
                                  <CircleDot size={14} aria-hidden="true" />
                                  <span>{t('Draft')}</span>
                                </span>
                              )}
                              {job.jobStatus === 'CLOSED' && (
                                <span className="enterprise-status-pill enterprise-status-pill--closed">
                                  <XCircle size={14} aria-hidden="true" />
                                  <span>{t('Closed')}</span>
                                </span>
                              )}
                            </td>
                            <td>
                              <Link
                                className="enterprise-applicant-link"
                                to={`/enterprise/analytics/${job.scenarioId}`}
                                aria-label={`${job.applicantsCount} ${t('Applicants')}`}
                              >
                                {job.applicantsCount}
                              </Link>
                            </td>
                            <td>{formatDeadline(m.applicationDeadline, locale)}</td>
                            <td>
                              <div className="enterprise-actions-cell">
                                <Link
                                  className="cs-button cs-button--secondary enterprise-action-btn"
                                  to={primaryTarget}
                                >
                                  {isDraft ? t('Continue editing') : t('Manage')}
                                </Link>
                                <div className="enterprise-menu-wrap">
                                  <button
                                    type="button"
                                    className="enterprise-menu-trigger"
                                    aria-label={`${t('More actions for')} ${m.targetRole || m.title}`}
                                    aria-expanded={openMenuId === job.id}
                                    aria-haspopup="menu"
                                    disabled={busyId === job.id}
                                    onClick={() => setOpenMenuId(current => (current === job.id ? '' : job.id))}
                                  >
                                    <MoreHorizontal size={16} aria-hidden="true" />
                                  </button>
                                  {openMenuId === job.id && (
                                    <div className="enterprise-menu-popover" role="menu">
                                      <button
                                        type="button"
                                        role="menuitem"
                                        className="enterprise-menu-item"
                                        disabled={!job.slug || isDraft}
                                        onClick={() => {
                                          setOpenMenuId('')
                                          if (job.slug) navigate(`/simulations/${encodeURIComponent(job.slug)}`)
                                        }}
                                      >
                                        <ExternalLink size={15} aria-hidden="true" />
                                        <span>{t('View public post')}</span>
                                      </button>
                                      {!isDraft && (
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="enterprise-menu-item"
                                          onClick={() => toggleAvailability(job)}
                                        >
                                          <Power size={15} aria-hidden="true" />
                                          <span>{isOpen ? t('Close job') : t('Reopen job')}</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        role="menuitem"
                                        className="enterprise-menu-item"
                                        onClick={() => createNewVersion(job)}
                                      >
                                        <Copy size={15} aria-hidden="true" />
                                        <span>{t('Create new version')}</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <nav className="enterprise-pagination" aria-label={t('Pagination')}>
                    {Array.from({ length: totalPages }, (_, index) => index + 1).map(pageNum => (
                      <button
                        key={pageNum}
                        type="button"
                        className="enterprise-page-btn"
                        aria-current={pageNum === safePage ? 'page' : undefined}
                        onClick={() => setPage(pageNum)}
                      >
                        {pageNum}
                      </button>
                    ))}
                  </nav>
                )}
              </>
            )}
          </div>
        </>
      )}
    </section>
  )
}
