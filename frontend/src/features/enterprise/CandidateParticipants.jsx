import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Columns3, Eye, FileText, Mail, MailPlus, RefreshCw, Search, Settings, Sparkles, Table2, XCircle } from 'lucide-react'
import { useAnalyticsRead } from './useAnalyticsRead.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import CvPreviewModal from './CvPreviewModal.jsx'
import EvidenceEvaluationDrawer from './EvidenceEvaluationDrawer.jsx'
import WorkSampleModal from './WorkSampleModal.jsx'
import DecisionEmailDialog from './DecisionEmailDialog.jsx'
import EmailSettingsDialog from './EmailSettingsDialog.jsx'
import EmailTemplatesDialog from './EmailTemplatesDialog.jsx'
import { getCandidateCvHref, resolveEvaluatedStage } from './recruitmentApi.js'

const ORDERS = {
  OLDEST: 'Oldest enrollments',
  RECENT: 'Newest enrollments',
  NAME: 'Candidate name',
  PROGRESS: 'Most required tasks submitted',
}

const STAGE_BADGES = {
  SUBMITTED: 'Submitted',
  SHARED: 'Submission shared',
  REVIEWING: 'Employer reviewing',
  REVIEWED: 'Review completed',
  INVITED: 'Invitation sent',
  NOT_SUITABLE: 'Not suitable',
}

const PHASES = {
  ENROLLED: 'Enrolled',
  IN_PROGRESS: 'Work in progress',
  COMPLETED: 'Completed',
}

const FIT_BADGES = {
  HIGH_FIT: 'Strong match',
  MODERATE_FIT: 'Moderate fit',
  NEEDS_REVIEW: 'Needs review',
  NOT_EVALUATED: 'Not analyzed',
}

const INTEGRITY_LABELS = {
  TAB_HIDDEN: 'Left the attempt tab',
  FULLSCREEN_EXIT: 'Exited fullscreen',
}

const EMAIL_DELIVERY_LABELS = {
  SENT: 'Email sent',
  IN_APP_ONLY: 'Web notification only',
  FAILED: 'Email delivery failed',
}

const KANBAN_COLUMNS = [
  { key: 'submitted', title: 'Submitted', tone: 'submitted' },
  { key: 'reviewing', title: 'Reviewing', tone: 'reviewing' },
  { key: 'reviewed', title: 'Reviewed / Not Suitable', tone: 'reviewed' },
  { key: 'invited', title: 'Invited', tone: 'invited' },
]

function resolveKanbanColumn(row) {
  const stage = row.reviewStage || (row.hrDecision === 'SHORTLISTED' ? 'INVITED' : row.hrDecision === 'NOT_SUITABLE' ? 'NOT_SUITABLE' : 'SHARED')
  if (stage === 'REVIEWING') return 'reviewing'
  if (stage === 'REVIEWED' || stage === 'NOT_SUITABLE') return 'reviewed'
  if (stage === 'INVITED') return 'invited'
  return 'submitted'
}

function IntegrityHistory({ path, candidate, scenarioId }) {
  const { t, locale } = useI18n()
  const result = useAnalyticsRead(`${path}/participants/${encodeURIComponent(candidate)}/integrity-events?scenarioId=${encodeURIComponent(scenarioId)}`)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
  return (
    <section className="cs-stack evidence-panel">
      <h3>{t('Attempt interruptions')}</h3>
      <div className="evidence-integrity-summary">
        <p className="cs-caption" style={{ margin: 0 }}>
          {t('Recent browser signals. Review them alongside the submitted work.')}
        </p>
        {result.data && (
          <div className="evidence-integrity-pills">
            <span className="evidence-integrity-pill">
              {t('Total interruptions')}: {result.data.length}
            </span>
            <span className="evidence-integrity-pill">
              {t('Tab switches')}: {result.data.filter(ev => ev.kind === 'TAB_HIDDEN').length}
            </span>
            <span className="evidence-integrity-pill">
              {t('Fullscreen exits')}: {result.data.filter(ev => ev.kind === 'FULLSCREEN_EXIT').length}
            </span>
          </div>
        )}
      </div>
      {result.loading && <p role="status">{t('Loading…')}</p>}
      {result.error && (
        <p role="alert">
          {t('Could not load attempt interruptions.')}{' '}
          <Button variant="quiet" onClick={result.refresh}>{t('Retry')}</Button>
        </p>
      )}
      {result.data && (result.data.length ? (
        <ul>
          {result.data.map((event, index) => (
            <li key={`${event.recordedAt}:${index}`}>
              {t(INTEGRITY_LABELS[event.kind])} · {t('Task')} {event.taskPosition} ·{' '}
              <time dateTime={event.recordedAt}>{date.format(new Date(event.recordedAt))}</time>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t('No interruptions recorded.')}</p>
      ))}
    </section>
  )
}

export default function CandidateParticipants({ path, query, isCvOnlyJob = false, jobTitle = '', companyName = '', ReadError }) {
  const { t, locale } = useI18n()
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [sort, setSort] = useState('OLDEST')
  const [viewMode, setViewMode] = useState('table')
  const [selected, setSelected] = useState(null)
  const [workSampleRow, setWorkSampleRow] = useState(null)
  const [cvPreviewTarget, setCvPreviewTarget] = useState(null)
  const [decisionDialog, setDecisionDialog] = useState(null)
  const [emailSettingsOpen, setEmailSettingsOpen] = useState(false)
  const [emailTemplatesOpen, setEmailTemplatesOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [rowPatches, setRowPatches] = useState({})
  const [keyword, setKeyword] = useState('')
  const [search, setSearch] = useState('')

  const params = new URLSearchParams(query)
  params.set('sort', sort)
  params.set('page', String(page))
  params.set('size', String(pageSize))
  if (search) params.set('q', search)

  const result = useAnalyticsRead(path + '/participants?' + params)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' })
  const number = new Intl.NumberFormat(locale)

  const rawRows = useMemo(() => result.data?.items ?? [], [result.data?.items])
  const rawRowsRef = useRef(rawRows)
  useEffect(() => {
    rawRowsRef.current = rawRows
  }, [rawRows])
  const rows = rawRows.map(row => (rowPatches[row.reference] ? { ...row, ...rowPatches[row.reference] } : row))
  const handleEvaluated = useCallback((ref, data) => {
    if (!ref || !data) return
    setRowPatches(prev => {
      const existingRow = {
        ...(rawRowsRef.current.find(row => row.reference === ref) || {}),
        ...(prev[ref] || {}),
      }
      return {
        ...prev,
        [ref]: {
          ...(prev[ref] || {}),
          reviewStage: resolveEvaluatedStage(existingRow, data),
          ...(data.cvMatchPercent != null ? { cvMatchPercent: data.cvMatchPercent } : {}),
          ...(data.fitSignal ? { fitSignal: data.fitSignal } : {}),
        },
      }
    })
  }, [])
  const active = selected ? (rows.find(row => row.reference === selected.reference) || selected) : null
  const eligibleRows = rows.filter(row => row.canInvite !== false)
  const allPageIds = eligibleRows.map(row => row.reference)
  const selectedRows = rows.filter(row => selectedIds.includes(row.reference))

  const candidateLabel = row => row.applicantName || row.displayName || `${t('Candidate')} · #${row.reference}`

  function navigate(nextPage, nextSort, nextSize = pageSize) {
    setSelected(null)
    setWorkSampleRow(null)
    setSelectedIds([])
    setPage(nextPage)
    setSort(nextSort)
    setPageSize(nextSize)
  }

  function toggleRow(reference, checked) {
    setSelectedIds(previous => (checked ? [...new Set([...previous, reference])] : previous.filter(id => id !== reference)))
  }

  function runSearch(event) {
    event.preventDefault()
    setSearch(keyword.trim())
    navigate(0, sort, pageSize)
  }

  function openSingleDecision(row, initialDecision, initialFeedback = '') {
    setSelected(null)
    setDecisionDialog({ mode: 'single', targets: [row], initialDecision, initialFeedback })
  }

  return (
    <section className="cs-surface analytics-candidates" aria-labelledby="candidate-table-heading">
      <header className="analytics-section-heading">
        <h2 id="candidate-table-heading">{t('Applicants')}</h2>
        <div className="analytics-header-actions">
          <Button icon={<Settings size={15} />} onClick={() => setEmailSettingsOpen(true)}>
            {t('Email Settings')}
          </Button>
          <Button icon={<Mail size={15} />} onClick={() => setEmailTemplatesOpen(true)}>
            {t('Email Templates')}
          </Button>
          <button
            type="button"
            className="analytics-refresh-icon-btn"
            aria-label={t('Refresh')}
            title={t('Refresh')}
            onClick={() => { setSelected(null); setSelectedIds([]); result.refresh() }}
            disabled={result.loading}
          >
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="analytics-controls-bar">
        <div className="analytics-controls-left">
          <form className="analytics-inline-search" onSubmit={runSearch}>
            <label className="cs-field analytics-search">
              <span className="sr-only">{t('Search candidates')}</span>
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                maxLength={100}
                placeholder={t('Search candidate name, email, or reference')}
                value={keyword}
                onChange={event => setKeyword(event.target.value)}
              />
            </label>
            <Button type="submit">{t('Search')}</Button>
            {search && (
              <Button variant="quiet" onClick={() => { setKeyword(''); setSearch(''); navigate(0, sort, pageSize) }}>
                {t('Clear search')}
              </Button>
            )}
          </form>
          <label className="cs-field">
            <span className="sr-only">{t('Sort by')}</span>
            <select value={sort} onChange={event => navigate(0, event.target.value, pageSize)}>
              {Object.entries(ORDERS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
            </select>
          </label>
          <label className="cs-field">
            <span className="sr-only">{t('Rows per page')}</span>
            <select
              aria-label={t('Rows per page')}
              value={pageSize}
              onChange={event => navigate(0, sort, Number(event.target.value))}
            >
              <option value={10}>10 / {t('page')}</option>
              <option value={20}>20 / {t('page')}</option>
            </select>
          </label>
        </div>

        <div className="analytics-controls-right">
          <div className="analytics-view-toggle" role="group" aria-label={t('Candidate view mode')}>
            <button
              type="button"
              className={`analytics-view-btn${viewMode === 'table' ? ' is-active' : ''}`}
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
            >
              <Table2 size={14} aria-hidden="true" />
              <span>{t('Table')}</span>
            </button>
            <button
              type="button"
              className={`analytics-view-btn${viewMode === 'kanban' ? ' is-active' : ''}`}
              aria-pressed={viewMode === 'kanban'}
              onClick={() => setViewMode('kanban')}
            >
              <Columns3 size={14} aria-hidden="true" />
              <span>{t('Kanban')}</span>
            </button>
          </div>
          {rows.length > 0 && (
            <>
              <Button
                variant="primary"
                icon={<MailPlus size={15} />}
                disabled={!selectedRows.length}
                onClick={() => setDecisionDialog({ mode: 'bulk', targets: selectedRows.slice(0, 50), initialDecision: 'INVITE' })}
              >
                {t('Bulk invite')} ({selectedRows.length})
              </Button>
              <Button
                icon={<XCircle size={15} />}
                disabled={!selectedRows.length}
                onClick={() => setDecisionDialog({ mode: 'bulk', targets: selectedRows.slice(0, 50), initialDecision: 'REJECT' })}
              >
                {t('Bulk reject')} ({selectedRows.length})
              </Button>
            </>
          )}
        </div>
      </div>

      {result.loading && <p role="status">{t('Loading participants…')}</p>}
      {result.error && <ReadError error={result.error} refresh={result.refresh} />}

      {result.data && (result.data.items.length ? (
        viewMode === 'kanban' ? (
          <div className="kanban-board" role="region" aria-label={t('Kanban')}>
            {KANBAN_COLUMNS.map(col => {
              const colRows = rows.filter(row => resolveKanbanColumn(row) === col.key)
              return (
                <section
                  key={col.key}
                  className={`kanban-column kanban-column--${col.tone}`}
                  aria-labelledby={`kanban-col-${col.key}`}
                >
                  <header className="kanban-column-head">
                    <h3 id={`kanban-col-${col.key}`}>{t(col.title)}</h3>
                    <span className="kanban-count-pill">{number.format(colRows.length)}</span>
                  </header>
                  <div className="kanban-column-cards">
                    {colRows.length ? colRows.map(row => {
                      const name = candidateLabel(row)
                      const cvHref = getCandidateCvHref(row)
                      const appliedDate = row.appliedAt || row.completedAt || row.enrolledAt
                      const hasExplore = row.hasExploreWork !== false && !isCvOnlyJob
                      const isRejected = row.reviewStage === 'NOT_SUITABLE' || row.hrDecision === 'NOT_SUITABLE'
                      return (
                        <article key={row.reference} className="kanban-card">
                          <div className="kanban-card-top">
                            <div className="analytics-candidate-name">
                              <strong>{name}</strong>
                              {(row.attemptNumber > 1 || row.resubmittedAfterReview) && (
                                <span className="analytics-reapply-badge">
                                  {t('Re-applied')} #{row.attemptNumber || 2}
                                </span>
                              )}
                            </div>
                            {appliedDate && (
                              <time className="kanban-card-date" dateTime={appliedDate}>
                                {date.format(new Date(appliedDate))}
                              </time>
                            )}
                          </div>
                          <div className="kanban-card-chips">
                            {col.key === 'reviewed' && (
                              <span className={`kanban-stage-chip ${isRejected ? 'kanban-stage-chip--rejected' : 'kanban-stage-chip--reviewed'}`}>
                                {t(isRejected ? 'Not suitable' : 'Review completed')}
                              </span>
                            )}
                            {row.cvMatchPercent != null && (
                              <span className="analytics-fit-score">{row.cvMatchPercent}%</span>
                            )}
                            {row.fitSignal && row.fitSignal !== 'NOT_EVALUATED' && (
                              <span className={`analytics-fit-chip analytics-fit-chip--${String(row.fitSignal).toLowerCase()}`}>
                                {t(FIT_BADGES[row.fitSignal] || row.fitSignal)}
                              </span>
                            )}
                            {row.researchAllowed === false && (
                              <span className="kanban-warning-chip" title={t('Proctored')}>
                                <AlertTriangle size={12} aria-hidden="true" />
                                <span>{t('Proctored')}</span>
                              </span>
                            )}
                          </div>
                          <div className="kanban-card-actions">
                            <div className="kanban-card-quick-icons">
                              {cvHref && (
                                <button
                                  type="button"
                                  className="kanban-icon-btn"
                                  aria-label={`${t('View CV')} · ${name}`}
                                  title={t('View CV')}
                                  onClick={() => setCvPreviewTarget({ row, name })}
                                >
                                  <FileText size={14} aria-hidden="true" />
                                </button>
                              )}
                              {hasExplore && (
                                <button
                                  type="button"
                                  className="kanban-icon-btn"
                                  aria-label={`${t('View work')} · ${name}`}
                                  title={t('View work')}
                                  onClick={() => setWorkSampleRow(row)}
                                >
                                  <Eye size={14} aria-hidden="true" />
                                </button>
                              )}
                            </div>
                            <Button
                              variant="secondary"
                              className="kanban-evaluate-btn"
                              icon={<Sparkles size={13} />}
                              onClick={() => setSelected(row)}
                            >
                              {t('Evaluate')}
                            </Button>
                          </div>
                        </article>
                      )
                    }) : (
                      <p className="kanban-empty cs-caption">{t('No candidates in this stage.')}</p>
                    )}
                  </div>
                </section>
              )
            })}
          </div>
        ) : (
        <>
          <p className="cs-caption analytics-table-hint" id="candidate-table-hint">
            {t('Scroll sideways to see more columns and actions.')}
          </p>
          <div className="analytics-table-scroll" tabIndex={0} role="region" aria-labelledby="candidate-table-heading" aria-describedby="candidate-table-hint">
            <table className="analytics-applicants-table">
              <thead>
                <tr>
                  <th scope="col">
                    <input
                      type="checkbox"
                      aria-label={t('Select all applicants on this page')}
                      checked={allPageIds.length > 0 && selectedIds.length === allPageIds.length}
                      onChange={event => setSelectedIds(event.target.checked ? allPageIds : [])}
                    />
                  </th>
                  {[
                    '#',
                    'Candidate',
                    'Phone',
                    'Email',
                    'CV',
                    'Applied date',
                    'Application status',
                    'Job Explore',
                    'Fit assessment',
                    'Actions',
                  ].map(col => (
                    <th scope="col" key={col}>{col === '#' ? '#' : t(col)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const name = candidateLabel(row)
                  const cvHref = getCandidateCvHref(row)
                  const stageKey = row.reviewStage || (row.hrDecision === 'SHORTLISTED' ? 'INVITED' : row.hrDecision === 'NOT_SUITABLE' ? 'NOT_SUITABLE' : null)
                  const statusLabel = stageKey ? t(STAGE_BADGES[stageKey] || stageKey) : t(PHASES[row.status] || row.status)
                  const appliedDate = row.appliedAt || row.completedAt || row.enrolledAt
                  const hasExplore = row.hasExploreWork !== false && !isCvOnlyJob
                  return (
                    <tr key={row.reference}>
                      <td>
                        <input
                          type="checkbox"
                          disabled={row.canInvite === false}
                          aria-label={`${t('Select candidate')} · ${name}`}
                          checked={selectedIds.includes(row.reference)}
                          onChange={event => toggleRow(row.reference, event.target.checked)}
                        />
                      </td>
                      <td className="analytics-td-num">{number.format(page * pageSize + index + 1)}</td>
                      <th scope="row">
                        <div className="analytics-candidate-name">
                          <span>{name}</span>
                          {(row.attemptNumber > 1 || row.resubmittedAfterReview) && (
                            <span className="analytics-reapply-badge">
                              {t('Re-applied')} #{row.attemptNumber || 2}
                            </span>
                          )}
                        </div>
                        <span className="cs-caption">#{row.reference} · V{row.versionNumber}</span>
                      </th>
                      <td className="analytics-td-nowrap">{row.applicantPhone || '—'}</td>
                      <td>{row.applicantEmail || '—'}</td>
                      <td>
                        {cvHref ? (
                          <button
                            type="button"
                            className="analytics-cv-link"
                            aria-label={`${t('View CV')} · ${name}`}
                            onClick={() => setCvPreviewTarget({ row, name })}
                          >
                            <FileText size={14} aria-hidden="true" />
                            <span>{t('View CV')}</span>
                          </button>
                        ) : (
                          <span className="cs-caption">—</span>
                        )}
                      </td>
                      <td className="analytics-td-nowrap">
                        {appliedDate ? <time dateTime={appliedDate}>{date.format(new Date(appliedDate))}</time> : '—'}
                      </td>
                      <td>
                        <span
                          className="analytics-candidate-status"
                          data-status={stageKey || row.status}
                        >
                          {statusLabel}
                        </span>
                        {row.emailDeliveryStatus && (
                          <span className="cs-caption">
                            {t(EMAIL_DELIVERY_LABELS[row.emailDeliveryStatus] || row.emailDeliveryStatus)}
                          </span>
                        )}
                      </td>
                      <td>
                        {hasExplore ? (
                          <Button onClick={() => setWorkSampleRow(row)} icon={<Eye size={14} />}>
                            {t('View work')}
                          </Button>
                        ) : (
                          <span className="cs-caption">{t('CV-only')}</span>
                        )}
                      </td>
                      <td>
                        <div className="analytics-fit-cell">
                          <div className="analytics-fit-pills">
                            {row.cvMatchPercent != null && (
                              <span className="analytics-fit-score">{row.cvMatchPercent}%</span>
                            )}
                            {row.fitSignal && row.fitSignal !== 'NOT_EVALUATED' && (
                              <span className={`analytics-fit-chip analytics-fit-chip--${String(row.fitSignal).toLowerCase()}`}>
                                {t(FIT_BADGES[row.fitSignal] || row.fitSignal)}
                              </span>
                            )}
                          </div>
                          <Button icon={<Sparkles size={14} />} onClick={() => setSelected(row)}>
                            {t('View analysis')}
                          </Button>
                        </div>
                      </td>
                      <td>
                        <div className="cs-actions">
                          {row.canInvite !== false && (
                            <Button
                              variant="primary"
                              icon={<MailPlus size={14} />}
                              onClick={() => openSingleDecision(row, 'INVITE')}
                            >
                              {t('Invite')}
                            </Button>
                          )}
                          {row.canInvite !== false && (
                            <Button
                              icon={<XCircle size={14} />}
                              onClick={() => openSingleDecision(row, 'REJECT')}
                            >
                              {t('Reject')}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
        )
      ) : (
        <p className="cs-feedback" role="status">{t('No participants have shared evidence for these filters.')}</p>
      ))}

      {result.data && (page > 0 || result.data.hasNext) && (
        <nav className="cs-actions analytics-pagination" aria-label={t('Participant pages')}>
          <Button disabled={page === 0} onClick={() => navigate(page - 1, sort, pageSize)}>{t('Previous page')}</Button>
          <span className="cs-caption">
            {t('Page')} {number.format(page + 1)}
            {Number.isFinite(result.data.totalCount) ? ` · ${number.format(result.data.totalCount)} ${t('total')}` : ''}
          </span>
          <Button disabled={!result.data.hasNext} onClick={() => navigate(page + 1, sort, pageSize)}>{t('Next page')}</Button>
        </nav>
      )}

      {cvPreviewTarget && (
        <CvPreviewModal
          candidateRow={cvPreviewTarget.row}
          candidateName={cvPreviewTarget.name}
          onClose={() => setCvPreviewTarget(null)}
        />
      )}

      {workSampleRow && (
        <WorkSampleModal
          candidateRow={workSampleRow}
          candidateName={candidateLabel(workSampleRow)}
          onClose={() => setWorkSampleRow(null)}
          onOpenEvaluation={row => setSelected(row)}
        />
      )}

      {active && (
        <EvidenceEvaluationDrawer
          candidateRow={active}
          candidateName={candidateLabel(active)}
          onClose={() => setSelected(null)}
          onEvaluated={handleEvaluated}
          onOpenCv={row => setCvPreviewTarget({ row, name: candidateLabel(row) })}
          onOpenWorkSample={row => {
            setSelected(null)
            setWorkSampleRow(row)
          }}
          onInvite={(row, draft) => openSingleDecision(row, 'INVITE', draft)}
          onReject={(row, draft) => openSingleDecision(row, 'REJECT', draft)}
          onUpdated={() => { setRowPatches({}); result.refresh() }}
          onOpenEmailSettings={() => { setSelected(null); setEmailSettingsOpen(true) }}
          integritySection={
            active.researchAllowed === false ? (
              <IntegrityHistory path={path} candidate={active.reference} scenarioId={params.get('scenarioId')} />
            ) : null
          }
        />
      )}

      {decisionDialog && (
        <DecisionEmailDialog
          mode={decisionDialog.mode}
          targets={decisionDialog.targets}
          initialDecision={decisionDialog.initialDecision}
          initialFeedback={decisionDialog.initialFeedback || ''}
          jobTitle={jobTitle}
          companyName={companyName}
          onClose={() => setDecisionDialog(null)}
          onCompleted={() => { setSelectedIds([]); setRowPatches({}); result.refresh() }}
        />
      )}

      {emailSettingsOpen && <EmailSettingsDialog onClose={() => setEmailSettingsOpen(false)} />}
      {emailTemplatesOpen && <EmailTemplatesDialog onClose={() => setEmailTemplatesOpen(false)} />}
    </section>
  )
}
