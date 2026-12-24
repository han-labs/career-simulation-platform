import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, ClipboardList, Mail, Search, Settings, SlidersHorizontal, Users } from 'lucide-react'
import { useAnalyticsRead } from './useAnalyticsRead.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import StatusStateView from '../../shared/ui/StatusStateView.jsx'
import CandidateParticipants from './CandidateParticipants.jsx'
import TalentDiscoveryView from './TalentDiscoveryView.jsx'
import EmailSettingsDialog from './EmailSettingsDialog.jsx'
import EmailTemplatesDialog from './EmailTemplatesDialog.jsx'
import '../../shared/ui/ui.css'
import './enterpriseAnalytics.css'

const EMPTY_FILTER = { scenarioId: '', from: '', to: '', status: '' }
const STATUS = { ENROLLED: 'Enrolled', IN_PROGRESS: 'Work in progress', COMPLETED: 'Completed' }
const LISTING_STATUS = { AVAILABLE: 'Open', ARCHIVED: 'Closed', SUSPENDED: 'Suspended' }
const JOB_PAGE_SIZE = 10

function ReadError({ error, refresh }) {
  const { t } = useI18n()
  if ([401, 403, 404].includes(error.status)) {
    return (
      <StatusStateView
        variant={error.status === 401 ? 'unauthorized' : 'forbidden'}
        eyebrow={String(error.status)}
        headingLevel={2}
        alertScope="description"
        compact
        title={t(error.status === 401 ? 'Sign in required' : 'Access restricted')}
        description={t('You do not have permission to view these analytics.')}
        primaryAction={error.status === 401
          ? { label: t('Sign in'), to: '/account' }
          : { label: t('Back to home'), to: '/' }}
      />
    )
  }
  return (
    <StatusStateView
      variant="error"
      headingLevel={2}
      alertScope="description"
      compact
      title={t('Unable to load analytics')}
      description={t('Analytics could not be loaded. Please refresh the page or try again later.')}
      primaryAction={{ label: t('Try again'), onClick: refresh }}
    />
  )
}

function Metrics({ data }) {
  const { t, locale } = useI18n()
  const number = new Intl.NumberFormat(locale)
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
  const { enrollments, started, completed, participants } = data?.counts ?? {}
  const available = data?.detailStatus === 'AVAILABLE'
  const count = value => (data ? number.format(value) : '…')
  const rate = available && enrollments > 0 ? percent.format(completed / enrollments) : '—'
  const items = [
    ['Enrollment count', count(enrollments), Number.isFinite(participants) && available
      ? t('Unique participants') + ' · ' + number.format(participants)
      : ''],
    ['Started', count(started), ''],
    ['Completed enrollments', count(completed), ''],
    ['Completion rate', data ? rate : '…', ''],
  ]
  return (
    <dl className="enterprise-analytics-kpis" aria-busy={!data}>
      {items.map(([label, value, note]) => (
        <div key={label}>
          <dt>{t(label)}</dt>
          <dd>
            {value}
            {note && <span className="cs-caption">{note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function PublishedPrograms({ programs, companyName }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [listingStatus, setListingStatus] = useState('')
  const [order, setOrder] = useState('NAME_ASC')
  const [page, setPage] = useState(0)
  const keyword = search.trim().toLocaleLowerCase(locale)
  const matches = programs.filter(job => (!listingStatus || job.availability === listingStatus)
    && [job.title, job.targetRole, job.careerTrack, job.scenarioId].filter(Boolean).some(value => String(value).toLocaleLowerCase(locale).includes(keyword)))
  matches.sort((a, b) => (order === 'NAME_ASC' ? 1 : -1) * (a.targetRole || a.title).localeCompare(b.targetRole || b.title, locale))
  const pages = Math.max(1, Math.ceil(matches.length / JOB_PAGE_SIZE))
  const currentPage = Math.min(page, pages - 1)
  const rows = matches.slice(currentPage * JOB_PAGE_SIZE, (currentPage + 1) * JOB_PAGE_SIZE)
  const number = new Intl.NumberFormat(locale)
  const dateFmt = new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { day: '2-digit', month: '2-digit', year: 'numeric' })

  return (
    <section className="cs-surface analytics-programs" aria-labelledby="published-roles-heading">
      <header className="analytics-section-heading">
        <h2 id="published-roles-heading">{t('Published job posts')}</h2>
        <span className="cs-caption" role="status">{number.format(matches.length)} {t('matching jobs')}</span>
      </header>
      <div className="analytics-list-toolbar">
        <label className="cs-field analytics-search">
          <span className="sr-only">{t('Search published jobs')}</span>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            maxLength={100}
            placeholder={t('Search by job, role, or ID')}
            value={search}
            onChange={event => { setSearch(event.target.value); setPage(0) }}
          />
        </label>
        <label className="cs-field">
          <span className="sr-only">{t('Job availability')}</span>
          <select value={listingStatus} onChange={event => { setListingStatus(event.target.value); setPage(0) }}>
            <option value="">{t('All job statuses')}</option>
            {Object.entries(LISTING_STATUS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
        </label>
        <label className="cs-field">
          <span className="sr-only">{t('Sort jobs')}</span>
          <select value={order} onChange={event => { setOrder(event.target.value); setPage(0) }}>
            <option value="NAME_ASC">{t('Job title A–Z')}</option>
            <option value="NAME_DESC">{t('Job title Z–A')}</option>
          </select>
        </label>
      </div>

      {rows.length ? (
        <div className="analytics-table-scroll">
          <table className="analytics-level1-table">
            <thead>
              <tr>
                <th scope="col" className="analytics-th-num">#</th>
                <th scope="col">{t('ID')}</th>
                <th scope="col">{t('Jobs')}</th>
                <th scope="col">{t('Deadline')}</th>
                <th scope="col">{t('Status')}</th>
                <th scope="col">{t('Applicants')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((job, idx) => {
                const count = Number.isFinite(job.applicantsCount) ? job.applicantsCount : null
                const targetPath = `/enterprise/analytics/${job.scenarioId}`
                const deadlineText = job.applicationDeadline ? dateFmt.format(new Date(job.applicationDeadline)) : '—'
                const metaLine = [job.companyName || companyName, job.careerTrack].filter(Boolean).join(' · ')
                return (
                  <tr
                    key={job.scenarioId}
                    className="analytics-level1-tr"
                    onClick={event => {
                      if (!event.target.closest('a,button')) navigate(targetPath)
                    }}
                  >
                    <td className="analytics-td-num">{number.format(currentPage * JOB_PAGE_SIZE + idx + 1)}</td>
                    <td className="analytics-td-nowrap">
                      <span className="analytics-id-tag">#{job.scenarioId}</span>
                    </td>
                    <td>
                      <Link to={targetPath} className="analytics-job-title-link">
                        <strong>{job.targetRole || job.title}</strong>
                      </Link>
                      {metaLine && <span className="cs-caption">{metaLine}</span>}
                    </td>
                    <td className="analytics-td-nowrap">{deadlineText}</td>
                    <td>
                      {job.availability ? (
                        <span className="analytics-job-state cs-caption" data-state={job.availability}>
                          {t(LISTING_STATUS[job.availability] || job.availability)}
                        </span>
                      ) : (
                        <span className="cs-caption">—</span>
                      )}
                    </td>
                    <td>
                      <Link to={targetPath} className="analytics-program-pill">
                        <span>
                          {count != null ? `${number.format(count)} ${t('applicants')}` : t('View participants')}
                        </span>
                        <span className="sr-only">{t('View participants')}</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="cs-feedback">{t(programs.length ? 'No jobs match these filters.' : 'Published job experiences will appear here.')}</p>
      )}

      {pages > 1 && (
        <nav className="analytics-pagination cs-actions" aria-label={t('Job pages')}>
          <Button disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>{t('Previous page')}</Button>
          <span className="cs-caption">{t('Page')} {currentPage + 1} / {pages}</span>
          <Button disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}>{t('Next page')}</Button>
        </nav>
      )}
    </section>
  )
}

function Analytics({ member, scenarioId }) {
  const { t } = useI18n()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeWorkspace = !scenarioId && searchParams.get('view') === 'talent' ? 'talent' : 'pipeline'
  const defaults = scenarioId ? { ...EMPTY_FILTER, scenarioId } : EMPTY_FILTER
  const [draft, setDraft] = useState(defaults)
  const [selected, setSelected] = useState(defaults)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [programs, setPrograms] = useState([])
  const [validation, setValidation] = useState(false)
  const [tableEpoch, setTableEpoch] = useState(0)
  const [emailSettingsOpen, setEmailSettingsOpen] = useState(false)
  const [emailTemplatesOpen, setEmailTemplatesOpen] = useState(false)

  const path = `/v2/enterprises/${member.enterpriseId}/analytics`
  const query = new URLSearchParams(Object.entries(selected).filter(([, value]) => value)).toString()
  const result = useAnalyticsRead(query ? `${path}?${query}` : path)
  const data = result.data
  if (data && programs !== data.programs) setPrograms(data.programs)
  const program = programs.find(item => item.scenarioId === scenarioId)
  const activeCount = Number(Boolean(!scenarioId && selected.scenarioId))
    + Number(Boolean(selected.from || selected.to)) + Number(Boolean(selected.status))

  function edit(event) {
    setDraft(current => ({ ...current, [event.target.name]: event.target.value }))
    setValidation(false)
  }

  function apply(next) {
    if (next.from && next.to && next.from > next.to) {
      setValidation(true)
      return
    }
    setValidation(false)
    setSelected(next)
    setTableEpoch(value => value + 1)
    result.refresh()
  }

  const prominentJobTitle = scenarioId
    ? (program?.title || program?.targetRole || t('Job applicants'))
    : t('Candidates & evaluation')
  const roleIfDistinct = scenarioId && program?.targetRole && program.targetRole !== prominentJobTitle
    ? program.targetRole
    : ''
  const subtitleParts = scenarioId
    ? [member.name, roleIfDistinct, program?.careerTrack]
    : [member.name, program?.targetRole || program?.title, program?.careerTrack]

  return (
    <>
      <header className="analytics-header browse-heading analytics-header--row">
        <div className="analytics-header-copy">
          {scenarioId && <p className="analytics-header-kicker">{t('Candidates & evaluation')}</p>}
          <h1>{prominentJobTitle}</h1>
          <p>{subtitleParts.filter(Boolean).join(' · ')}</p>
        </div>
        {!scenarioId && (
          <div className="analytics-header-actions">
            <Button icon={<Settings size={15} />} onClick={() => setEmailSettingsOpen(true)}>
              {t('Email Settings')}
            </Button>
            <Button icon={<Mail size={15} />} onClick={() => setEmailTemplatesOpen(true)}>
              {t('Email Templates')}
            </Button>
          </div>
        )}
      </header>

      {!scenarioId && (
        <div className="analytics-workspace-tabs" role="tablist" aria-label={t('Candidates & evaluation sections')}>
          <button
            type="button"
            role="tab"
            aria-selected={activeWorkspace === 'pipeline'}
            className={`analytics-workspace-tab${activeWorkspace === 'pipeline' ? ' is-active' : ''}`}
            onClick={() => {
              const next = new URLSearchParams(searchParams)
              next.delete('view')
              setSearchParams(next, { replace: true })
            }}
          >
            <ClipboardList size={15} aria-hidden="true" />
            <span>{t('Applicants & Pipeline')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeWorkspace === 'talent'}
            className={`analytics-workspace-tab${activeWorkspace === 'talent' ? ' is-active' : ''}`}
            onClick={() => {
              const next = new URLSearchParams(searchParams)
              next.set('view', 'talent')
              setSearchParams(next, { replace: true })
            }}
          >
            <Users size={15} aria-hidden="true" />
            <span>{t('Talent Discovery')}</span>
          </button>
        </div>
      )}

      {!scenarioId && activeWorkspace === 'talent' ? (
        <TalentDiscoveryView
          programs={programs}
          companyName={member.name || ''}
          enterpriseId={member.enterpriseId || ''}
        />
      ) : (
      <>
      <section className="cs-surface analytics-summary" aria-label={t(scenarioId ? 'Job summary' : 'Participation summary')}>
        <div className="analytics-summary-grid">
          {(data || result.loading) && <Metrics data={data} />}
          <Button
            className="analytics-filter-toggle"
            icon={<SlidersHorizontal size={16} />}
            onClick={() => setFiltersOpen(open => !open)}
            aria-expanded={filtersOpen}
            aria-controls="analytics-summary-filters"
          >
            {t('Filters')}{activeCount ? ' (' + activeCount + ')' : ''}
          </Button>
        </div>

        {activeCount > 0 && (
          <ul className="analytics-applied" aria-label={t('Applied filters')}>
            {!scenarioId && selected.scenarioId && <li>{programs.find(item => item.scenarioId === selected.scenarioId)?.title}</li>}
            {(selected.from || selected.to) && <li>{selected.from || '…'} – {selected.to || '…'}</li>}
            {selected.status && <li>{t(STATUS[selected.status])}</li>}
          </ul>
        )}

        {filtersOpen && (
          <form
            id="analytics-summary-filters"
            className="enterprise-analytics-filters"
            aria-label={t('Filters')}
            onSubmit={event => { event.preventDefault(); apply(draft) }}
          >
            {!scenarioId && (
              <label className="cs-field">
                {t('Program')}
                <select name="scenarioId" value={draft.scenarioId} onChange={edit}>
                  <option value="">{t('All programs')}</option>
                  {programs.map(job => <option key={job.scenarioId} value={job.scenarioId}>{job.title}</option>)}
                </select>
              </label>
            )}
            <fieldset>
              <legend className="sr-only">{t('Registration date (Vietnam time)')}</legend>
              <div className="enterprise-analytics-dates">
                <label className="cs-field">{t('From date')}<input type="date" name="from" value={draft.from} onChange={edit} /></label>
                <label className="cs-field">{t('Through date')}<input type="date" name="to" value={draft.to} onChange={edit} /></label>
              </div>
            </fieldset>
            <label className="cs-field">
              {t('Enrollment status')}
              <select name="status" value={draft.status} onChange={edit}>
                <option value="">{t('All statuses')}</option>
                {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
              </select>
            </label>
            <div className="cs-actions analytics-filter-actions">
              <Button variant="primary" type="submit">{t('Apply filters')}</Button>
              <Button variant="quiet" onClick={() => { setDraft(defaults); apply(defaults) }}>{t('Clear filters')}</Button>
            </div>
            {validation && <p role="alert" className="cs-field-error">{t('The registration start date must be on or before the end date.')}</p>}
          </form>
        )}

        {data?.detailStatus === 'EMPTY' && <p className="cs-caption" role="status">{t('No activity is available for this selection.')}</p>}
        {data?.detailStatus === 'INSUFFICIENT' && <p className="cs-caption" role="status">{t('Insufficient data for the selected segment.')}</p>}
      </section>

      {result.loading && <p role="status" className="cs-caption">{t('Loading analytics…')}</p>}
      {result.error && <ReadError error={result.error} refresh={result.refresh} />}

      {!scenarioId && (data || programs.length > 0) && (
        <PublishedPrograms
          programs={selected.scenarioId ? programs.filter(item => item.scenarioId === selected.scenarioId) : programs}
          companyName={member.name}
        />
      )}

      {data && scenarioId && (
        <CandidateParticipants
          key={tableEpoch}
          path={path}
          query={query}
          jobTitle={program?.targetRole || program?.title || ''}
          companyName={program?.companyName || member.name || ''}
          ReadError={ReadError}
        />
      )}
      </>
      )}

      {emailSettingsOpen && <EmailSettingsDialog onClose={() => setEmailSettingsOpen(false)} />}
      {emailTemplatesOpen && <EmailTemplatesDialog onClose={() => setEmailTemplatesOpen(false)} />}
    </>
  )
}

export default function EnterpriseAnalyticsPage() {
  const { t } = useI18n()
  const { scenarioId } = useParams()
  const membership = useAnalyticsRead('/v2/enterprises/me')
  return (
    <section className="section-shell cs-ui enterprise-analytics browse-page">
      {membership.loading && <p role="status">{t('Loading analytics…')}</p>}
      {membership.error && <ReadError error={membership.error} refresh={membership.refresh} />}
      {membership.data?.membershipStatus !== 'ACTIVE' && membership.data && (
        <ReadError error={{ status: 403 }} refresh={membership.refresh} />
      )}
      {membership.data?.membershipStatus === 'ACTIVE' && (
        <Analytics key={membership.data.enterpriseId + ':' + (scenarioId ?? '')} member={membership.data} scenarioId={scenarioId} />
      )}
    </section>
  )
}
