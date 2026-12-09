import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  ExternalLink,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Search,
  Users,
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
  const [openMenu, setOpenMenu] = useState(null)

  const [tab, setTab] = useState('ALL')
  const [search, setSearch] = useState('')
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
    if (!openMenu) return
    const onKey = event => {
      if (event.key === 'Escape') setOpenMenu(null)
    }
    const onMouseDown = event => {
      if (
        !event.target.closest?.('.enterprise-menu-wrap') &&
        !event.target.closest?.('.enterprise-menu-popover')
      ) {
        setOpenMenu(null)
      }
    }
    const onScroll = () => setOpenMenu(null)
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onMouseDown)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [openMenu])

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
    return jobs.filter(job => {
      if (tab !== 'ALL' && job.jobStatus !== tab) return false
      if (!query) return true
      const m = job.metadata || {}
      return [m.targetRole, m.title, m.careerTrack, m.experienceLevel, m.location]
        .filter(Boolean)
        .some(value => value.toLowerCase().includes(query))
    })
  }, [jobs, search, tab])

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedJobs = filteredJobs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  function handleTabChange(nextTab) {
    setTab(nextTab)
    setPage(1)
  }

  async function toggleAvailability(job) {
    const nextAvailability = job.availabilityStatus === 'AVAILABLE' ? 'ARCHIVED' : 'AVAILABLE'
    setBusyId(job.id)
    setActionError('')
    setOpenMenu(null)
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
    setOpenMenu(null)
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

  function toggleRowMenu(jobId, event) {
    if (openMenu?.id === jobId) {
      setOpenMenu(null)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const estimatedHeight = 192
    const spaceBelow = window.innerHeight - rect.bottom
    const openUpwards = spaceBelow < estimatedHeight && rect.top > estimatedHeight
    setOpenMenu({
      id: jobId,
      top: openUpwards ? Math.max(8, rect.top - estimatedHeight - 6) : rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
    })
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
                        <th scope="col">{t('Job & Experience')}</th>
                        <th scope="col">{t('Status')}</th>
                        <th scope="col">{t('Applicants')}</th>
                        <th scope="col">{t('Deadline')}</th>
                        <th scope="col" className="enterprise-th-actions">{t('Actions')}</th>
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
                        const isCvOnly = m.experienceMode === 'CV_ONLY'
                        const editTarget = `/enterprise/jobs/${job.scenarioId}/edit?version=${encodeURIComponent(job.id)}`
                        const analyticsTarget = `/enterprise/analytics/${job.scenarioId}`
                        return (
                          <tr key={job.id}>
                            <td>
                              <span className="enterprise-cell-title">{m.targetRole || m.title}</span>
                              <span className="enterprise-cell-sub">{subLine}</span>
                              {isCvOnly ? (
                                <span className="enterprise-exp-tag enterprise-exp-tag--cv">
                                  {t('CV-only')} · V{job.versionNumber}
                                </span>
                              ) : (
                                <span className="enterprise-exp-tag">
                                  {m.title} · V{job.versionNumber} · {m.estimatedMinutes || 30}m
                                </span>
                              )}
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
                              {isDraft ? (
                                <span className="enterprise-cell-muted">—</span>
                              ) : (
                                <Link
                                  className="enterprise-applicant-link"
                                  to={analyticsTarget}
                                  aria-label={`${job.applicantsCount} ${t('candidates')}`}
                                >
                                  <Users size={14} aria-hidden="true" />
                                  <span>{job.applicantsCount} {t('candidates')}</span>
                                </Link>
                              )}
                            </td>
                            <td className="enterprise-cell-nowrap">{formatDeadline(m.applicationDeadline, locale)}</td>
                            <td className="enterprise-cell-nowrap">
                              <div className="enterprise-actions-cell">
                                {isDraft ? (
                                  <Link
                                    className="enterprise-icon-btn"
                                    to={editTarget}
                                    title={t('Continue editing')}
                                    aria-label={`${t('Continue editing')} (${m.targetRole || m.title})`}
                                  >
                                    <Pencil size={16} aria-hidden="true" />
                                  </Link>
                                ) : (
                                  <div className="enterprise-menu-wrap">
                                    <button
                                      type="button"
                                      className="enterprise-icon-btn enterprise-menu-trigger"
                                      aria-label={`${t('More actions for')} ${m.targetRole || m.title}`}
                                      aria-expanded={openMenu?.id === job.id}
                                      aria-haspopup="menu"
                                      disabled={busyId === job.id}
                                      onClick={event => toggleRowMenu(job.id, event)}
                                    >
                                      <MoreHorizontal size={16} aria-hidden="true" />
                                    </button>
                                    {openMenu?.id === job.id && (
                                      <div
                                        className="enterprise-menu-popover"
                                        role="menu"
                                        style={{ top: `${openMenu.top}px`, right: `${openMenu.right}px` }}
                                      >
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="enterprise-menu-item"
                                          onClick={() => {
                                            setOpenMenu(null)
                                            navigate(analyticsTarget)
                                          }}
                                        >
                                          <Users size={15} aria-hidden="true" />
                                          <span>{t('View applicants')}</span>
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="enterprise-menu-item"
                                          disabled={!job.slug}
                                          onClick={() => {
                                            setOpenMenu(null)
                                            if (job.slug) navigate(`/simulations/${encodeURIComponent(job.slug)}`)
                                          }}
                                        >
                                          <ExternalLink size={15} aria-hidden="true" />
                                          <span>{t('View public post')}</span>
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="enterprise-menu-item"
                                          onClick={() => createNewVersion(job)}
                                        >
                                          <Pencil size={15} aria-hidden="true" />
                                          <span>{t('Edit / New version')}</span>
                                        </button>
                                        <button
                                          type="button"
                                          role="menuitem"
                                          className="enterprise-menu-item"
                                          onClick={() => toggleAvailability(job)}
                                        >
                                          <Power size={15} aria-hidden="true" />
                                          <span>{isOpen ? t('Close job') : t('Reopen job')}</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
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
