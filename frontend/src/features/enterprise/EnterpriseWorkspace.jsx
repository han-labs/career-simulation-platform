import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  CheckCircle2,
  CircleDot,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import StatusStateView from '../../shared/ui/StatusStateView.jsx'
import { isDeadlineExpired } from '../simulations/utils/jobPresentation.js'
import './enterpriseHub.css'

const PAGE_SIZE = 10

function deriveJobStatus(version, hasPublishedVersion = false) {
  if (!version) return 'DRAFT'
  if (version.status === 'PUBLISHED' && version.availabilityStatus === 'AVAILABLE') return 'OPEN'
  if ((version.status === 'PUBLISHED' || hasPublishedVersion) && version.availabilityStatus === 'ARCHIVED') return 'ARCHIVED'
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

function formatExploreCompact(minutes) {
  const mins = Number(minutes)
  if (!Number.isFinite(mins) || mins <= 0) return '30m'
  if (mins >= 60) {
    const hrs = mins / 60
    return Number.isInteger(hrs) ? `${hrs}h` : `${Number(hrs.toFixed(1))}h`
  }
  return `${Math.round(mins)}m`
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
  const publishedScenarios = new Set()
  const byScenario = new Map()
  for (const v of versions || []) {
    if (v.status === 'PUBLISHED') publishedScenarios.add(v.scenarioId)
    const existing = byScenario.get(v.scenarioId)
    if (!existing || v.versionNumber > existing.versionNumber) {
      byScenario.set(v.scenarioId, v)
    }
  }
  return Array.from(byScenario.values()).map(v => ({
    ...v,
    jobStatus: deriveJobStatus(v, publishedScenarios.has(v.scenarioId)),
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
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')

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

  const jobs = useMemo(() => groupLatestByScenario(versions, stats), [versions, stats])

  const counts = useMemo(() => {
    let open = 0
    let drafts = 0
    let closed = 0
    let archived = 0
    for (const job of jobs) {
      if (job.jobStatus === 'OPEN') open += 1
      else if (job.jobStatus === 'DRAFT') drafts += 1
      else if (job.jobStatus === 'ARCHIVED') archived += 1
      else closed += 1
    }
    return { total: open + drafts + closed, open, drafts, closed, archived }
  }, [jobs])

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase()
    return jobs.filter(job => {
      if (tab === 'ALL') {
        if (job.jobStatus === 'ARCHIVED') return false
      } else if (job.jobStatus !== tab) {
        return false
      }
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

  async function updateAvailability(job, nextAvailability) {
    setBusyId(job.id)
    setActionError('')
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

  async function confirmDeleteJob() {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    setDeleteError('')
    setActionError('')
    try {
      await apiRequest(`/v2/enterprise/scenarios/${deleteTarget.scenarioId}`, { method: 'DELETE' })
      setDeleteTarget(null)
      await loadHub()
    } catch (failure) {
      setDeleteError(
        failure.status === 409
          ? t('Cannot delete a job that already has applicants. Close/hide or archive it instead.')
          : (failure.message || t('Could not delete job post.')),
      )
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="cs-ui enterprise-hub" aria-label={t('Job Posts')}>
      <header className="enterprise-hub-header">
        <div>
          <h1>{t('Job Posts')}</h1>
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
        <StatusStateView
          variant="error"
          headingLevel={2}
          compact
          title={t('Unable to load job posts')}
          description={t(error)}
          primaryAction={{ label: t('Retry'), onClick: () => loadHub() }}
        />
      ) : (
        <>
          <div className="enterprise-hub-panel">
            <div className="enterprise-hub-tabs" role="tablist" aria-label={t('Filter job posts by status')}>
              {[
                { id: 'ALL', label: t('All'), count: counts.total },
                { id: 'OPEN', label: t('Open'), count: counts.open },
                { id: 'DRAFT', label: t('Drafts'), count: counts.drafts },
                { id: 'CLOSED', label: t('Closed'), count: counts.closed },
                { id: 'ARCHIVED', label: t('Archived'), count: counts.archived },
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
                        <th scope="col" className="enterprise-th-num">#</th>
                        <th scope="col">{t('Jobs')}</th>
                        <th scope="col">{t('Status')}</th>
                        <th scope="col" className="enterprise-th-applicants">{t('Applicants')}</th>
                        <th scope="col">{t('Deadline')}</th>
                        <th scope="col" className="enterprise-th-actions">{t('Actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedJobs.map((job, idx) => {
                        const m = job.metadata || {}
                        const roleName = m.targetRole || m.title
                        const subLine = [
                          m.experienceLevel,
                          formatWorkMode(m.workMode, t),
                          formatSalary(m, t),
                        ].filter(Boolean).join(' · ') || m.careerTrack || '—'
                        const isDraft = job.jobStatus === 'DRAFT'
                        const isOpen = job.jobStatus === 'OPEN'
                        const isArchived = job.jobStatus === 'ARCHIVED'
                        const isCvOnly = m.experienceMode === 'CV_ONLY'
                        const deadlineExpired = isDeadlineExpired(m.applicationDeadline)
                        const rowNumber = (safePage - 1) * PAGE_SIZE + idx + 1
                        const editTarget = `/enterprise/jobs/${job.scenarioId}/edit?version=${encodeURIComponent(job.id)}`
                        const analyticsTarget = `/enterprise/analytics/${job.scenarioId}`
                        return (
                          <tr
                            key={job.id}
                            className="enterprise-job-row"
                            onClick={event => {
                              if (event.target.closest?.('a, button, input, select')) return
                              navigate(editTarget)
                            }}
                          >
                            <td className="enterprise-td-index">{rowNumber}</td>
                            <td>
                              <Link className="enterprise-cell-title enterprise-cell-title-link" to={editTarget}>
                                {roleName}
                              </Link>
                              <span className="enterprise-cell-sub">{subLine}</span>
                              {isCvOnly ? (
                                <span className="enterprise-exp-tag enterprise-exp-tag--cv">
                                  {t('CV-only')}
                                </span>
                              ) : (
                                <span className="enterprise-exp-tag" title={m.title || t('Job Explore')}>
                                  <Compass size={13} aria-hidden="true" />
                                  <span>{formatExploreCompact(m.estimatedMinutes)}</span>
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
                              {isArchived && (
                                <span className="enterprise-status-pill enterprise-status-pill--archived">
                                  <Archive size={14} aria-hidden="true" />
                                  <span>{t('Archived')}</span>
                                </span>
                              )}
                            </td>
                            <td className="enterprise-td-applicants">
                              {isDraft ? (
                                <span className="enterprise-cell-muted">—</span>
                              ) : (
                                <Link
                                  className="enterprise-applicant-count"
                                  to={analyticsTarget}
                                  title={`${job.applicantsCount} ${t(job.applicantsCount === 1 ? 'applicant' : 'applicants')} — ${roleName}`}
                                  aria-label={`${job.applicantsCount} ${t(job.applicantsCount === 1 ? 'applicant' : 'applicants')} — ${roleName}`}
                                >
                                  {job.applicantsCount}
                                </Link>
                              )}
                            </td>
                            <td className="enterprise-cell-nowrap">
                              {m.applicationDeadline ? (
                                <span className="enterprise-deadline-cell">
                                  <span>{formatDeadline(m.applicationDeadline, locale)}</span>
                                  {deadlineExpired && (
                                    <span className="enterprise-expired-badge">{t('Expired')}</span>
                                  )}
                                </span>
                              ) : (
                                <span className="enterprise-cell-muted">—</span>
                              )}
                            </td>
                            <td className="enterprise-cell-nowrap">
                              <div className="enterprise-actions-cell">
                                <Link
                                  className="enterprise-icon-action-btn"
                                  to={editTarget}
                                  title={t('Edit')}
                                  aria-label={`${t('Edit')} (${roleName})`}
                                >
                                  <Pencil size={15} aria-hidden="true" />
                                </Link>
                                {!isDraft && job.slug && (
                                  <a
                                    className="enterprise-icon-action-btn"
                                    href={`/simulations/${encodeURIComponent(job.slug)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    title={t('Preview')}
                                    aria-label={`${t('Preview')} (${roleName})`}
                                  >
                                    <ExternalLink size={15} aria-hidden="true" />
                                  </a>
                                )}
                                {!isDraft && !isArchived && (
                                  <button
                                    type="button"
                                    className="enterprise-icon-action-btn"
                                    disabled={busyId === job.id}
                                    onClick={() => updateAvailability(job, isOpen ? 'SUSPENDED' : 'AVAILABLE')}
                                    title={t(isOpen ? 'Hide' : 'Reopen')}
                                    aria-label={`${t(isOpen ? 'Hide' : 'Reopen')} (${roleName})`}
                                  >
                                    {isOpen ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                                  </button>
                                )}
                                {!isDraft && !isArchived && (
                                  <button
                                    type="button"
                                    className="enterprise-icon-action-btn"
                                    disabled={busyId === job.id}
                                    onClick={() => updateAvailability(job, 'ARCHIVED')}
                                    title={t('Archive')}
                                    aria-label={`${t('Archive')} (${roleName})`}
                                  >
                                    <Archive size={15} aria-hidden="true" />
                                  </button>
                                )}
                                {isArchived && (
                                  <button
                                    type="button"
                                    className="enterprise-icon-action-btn"
                                    disabled={busyId === job.id}
                                    onClick={() => updateAvailability(job, 'AVAILABLE')}
                                    title={t('Restore')}
                                    aria-label={`${t('Restore')} (${roleName})`}
                                  >
                                    <ArchiveRestore size={15} aria-hidden="true" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="enterprise-icon-action-btn enterprise-icon-action-btn--danger"
                                  disabled={busyId === job.id}
                                  onClick={() => { setDeleteError(''); setDeleteTarget(job) }}
                                  title={t('Delete')}
                                  aria-label={`${t('Delete')} (${roleName})`}
                                >
                                  <Trash2 size={15} aria-hidden="true" />
                                </button>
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
      {deleteTarget && (() => {
        const hasKnownApplicants = Number(deleteTarget.applicantsCount) > 0
        const deleteBlocked = hasKnownApplicants || Boolean(deleteError)
        const canHideTarget = deleteTarget.jobStatus === 'OPEN'
        const canArchiveTarget = deleteTarget.jobStatus !== 'DRAFT' && deleteTarget.jobStatus !== 'ARCHIVED'
        return (
          <Dialog
            title={t(deleteBlocked ? 'Cannot delete job with applicants' : 'Delete job post?')}
            description={deleteTarget.metadata?.targetRole || deleteTarget.metadata?.title || ''}
            closeLabel={t('Close')}
            busy={busyId === deleteTarget.id}
            onRequestClose={() => { if (!busyId) setDeleteTarget(null) }}
            footer={
              <>
                <Button type="button" disabled={busyId === deleteTarget.id} onClick={() => setDeleteTarget(null)}>
                  {t('Cancel')}
                </Button>
                {deleteBlocked && canHideTarget && (
                  <Button
                    type="button"
                    disabled={busyId === deleteTarget.id}
                    onClick={async () => {
                      const target = deleteTarget
                      setDeleteTarget(null)
                      await updateAvailability(target, 'SUSPENDED')
                    }}
                  >
                    {t('Close / Hide job')}
                  </Button>
                )}
                {deleteBlocked && canArchiveTarget && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busyId === deleteTarget.id}
                    onClick={async () => {
                      const target = deleteTarget
                      setDeleteTarget(null)
                      await updateAvailability(target, 'ARCHIVED')
                    }}
                  >
                    {t('Archive job')}
                  </Button>
                )}
                {!deleteBlocked && (
                  <Button
                    type="button"
                    variant="danger"
                    busy={busyId === deleteTarget.id}
                    onClick={confirmDeleteJob}
                  >
                    {t('Delete job')}
                  </Button>
                )}
              </>
            }
          >
            {deleteBlocked ? (
              <div className="enterprise-delete-guard" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <div>
                  <p>
                    {deleteError || t('Cannot delete a job that already has applicants. Close/hide or archive it instead.')}
                  </p>
                  <p className="cs-caption">
                    {t('Closing hides the post from new applicants while keeping it in your Closed tab. Archiving moves it out of your active All tab while preserving all candidate history.')}
                  </p>
                </div>
              </div>
            ) : (
              <p style={{ margin: 0, color: '#334155', lineHeight: 1.6 }}>
                {t('Jobs with zero applicants are permanently removed. If candidates have already applied, close or archive the job instead so their submission history stays intact.')}
              </p>
            )}
          </Dialog>
        )
      })()}
    </section>
  )
}
