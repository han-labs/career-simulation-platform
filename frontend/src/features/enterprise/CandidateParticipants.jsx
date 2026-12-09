import { useState } from 'react'
import { ExternalLink, FileText, MailPlus, Search } from 'lucide-react'
import { API_BASE_URL } from '../../shared/api/httpClient.js'
import { useAnalyticsRead } from './useAnalyticsRead.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import RecruitmentDialog from './RecruitmentDialog.jsx'
import EvidenceEvaluationDrawer from './EvidenceEvaluationDrawer.jsx'
import { deliveryLabels, responseLabels } from './recruitmentApi.js'

const ORDERS = { RECENT: 'Newest enrollments', OLDEST: 'Oldest enrollments', NAME: 'Candidate name', PROGRESS: 'Most required tasks submitted' }
const PAGE_SIZE = 20
const PHASES = { ENROLLED: 'Enrolled', IN_PROGRESS: 'Work in progress', COMPLETED: 'Completed' }
const INTEGRITY_LABELS = { TAB_HIDDEN: 'Left the attempt tab', FULLSCREEN_EXIT: 'Exited fullscreen' }

function IntegrityHistory({ path, candidate, scenarioId }) {
  const { t, locale } = useI18n()
  const result = useAnalyticsRead(`${path}/participants/${encodeURIComponent(candidate)}/integrity-events?scenarioId=${encodeURIComponent(scenarioId)}`)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
  return <section className="cs-stack">
    <h3>{t('Attempt interruptions')}</h3>
    <p className="cs-caption">{t('Recent browser signals. Review them alongside the submitted work.')}</p>
    {result.loading && <p role="status">{t('Loading…')}</p>}
    {result.error && <p role="alert">{t('Could not load attempt interruptions.')} <Button variant="quiet" onClick={result.refresh}>{t('Retry')}</Button></p>}
    {result.data && (result.data.length ? <ul>{result.data.map((event, index) => <li key={`${event.recordedAt}:${index}`}>
      {t(INTEGRITY_LABELS[event.kind])} · {t('Task')} {event.taskPosition} · <time dateTime={event.recordedAt}>{date.format(new Date(event.recordedAt))}</time>
    </li>)}</ul> : <p>{t('No interruptions recorded.')}</p>)}
  </section>
}

function CvLink({ id, label }) {
  return <a className="cs-button cs-button--secondary" target="_blank" rel="noreferrer"
    href={API_BASE_URL + '/v2/enterprise/submissions/' + encodeURIComponent(id) + '/cv'}>
    <FileText size={16} aria-hidden="true" />{label}<ExternalLink size={13} aria-hidden="true" />
  </a>
}

export default function CandidateParticipants({ path, query, ReadError }) {
  const { t, locale } = useI18n()
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState('RECENT')
  const [selected, setSelected] = useState(null)
  const [selection, setSelection] = useState([])
  const [keyword, setKeyword] = useState('')
  const [search, setSearch] = useState('')
  const [invitation, setInvitation] = useState(null)
  const [retryError, setRetryError] = useState('')
  const params = new URLSearchParams(query)
  params.set('sort', sort)
  params.set('page', String(page))
  if (search) params.set('q', search)
  const result = useAnalyticsRead(path + '/participants?' + params)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' })
  const number = new Intl.NumberFormat(locale)
  const rows = result.data?.items ?? []
  const active = rows.find(row => row.reference === selected)
  const eligible = rows.filter(row => row.canInvite && row.completionReference && !row.invitation)
    .map(row => row.completionReference)
  const selectedReferences = selection.filter(ref => eligible.includes(ref))
  const candidate = row => row.displayName || t('Candidate') + ' · #' + row.reference
  const progress = row => row.requiredTasks == null
    ? t('Not shared')
    : number.format(row.finalizedTasks) + ' / ' + number.format(row.requiredTasks)
  const inviteStatus = row => t(deliveryLabels[row.invitation.deliveryStatus]) + ' · ' + t(responseLabels[row.invitation.responseStatus])
  function invite(row) {
    setSelected(null)
    setInvitation({ references: [row.completionReference] })
  }
  function navigate(nextPage, nextSort) {
    setSelected(null)
    setSelection([])
    setRetryError('')
    setPage(nextPage)
    setSort(nextSort)
  }
  function toggle(reference, checked) {
    setSelection(previous => checked ? [...new Set([...previous, reference])] : previous.filter(ref => ref !== reference))
  }
  function runSearch(event) {
    event.preventDefault()
    setSearch(keyword.trim())
    navigate(0, sort)
  }

  return <section className="cs-surface analytics-candidates" aria-labelledby="candidate-table-heading">
    <header className="analytics-section-heading">
      <h2 id="candidate-table-heading">{t('Shared participants')}</h2>
      <Button variant="quiet" onClick={() => { setSelected(null); setSelection([]); result.refresh() }} disabled={result.loading}>{t('Refresh')}</Button>
    </header>
    <p className="cs-caption">{t('Individual rows appear when participants share a completion or final submission with your company.')}</p>
    <div className="analytics-list-toolbar analytics-list-toolbar--participants">
      <form className="analytics-inline-search" onSubmit={runSearch}>
        <label className="cs-field analytics-search">
          <span className="sr-only">{t('Search candidates')}</span><Search size={16} aria-hidden="true" />
          <input type="search" maxLength={100} placeholder={t('Search by shared name or reference')} value={keyword} onChange={event => setKeyword(event.target.value)} />
        </label>
        <Button type="submit">{t('Search')}</Button>
        {search && <Button variant="quiet" onClick={() => { setKeyword(''); setSearch(''); navigate(0, sort) }}>{t('Clear search')}</Button>}
      </form>
      <label className="cs-field"><span className="sr-only">{t('Sort by')}</span>
        <select value={sort} onChange={event => navigate(0, event.target.value)}>
          {Object.entries(ORDERS).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
        </select>
      </label>
    </div>
    {rows.length > 0 && <div className="analytics-bulk-bar cs-actions">
      <Button variant="primary" icon={<MailPlus size={15} />} disabled={!selectedReferences.length}
        onClick={() => setInvitation({ references: selectedReferences })}>{t('Invite selected')} ({selectedReferences.length})</Button>
      {!search && <Button onClick={() => setInvitation({ references: null })}>
        {t('Invite from current filters')}
      </Button>}
      <span className="cs-caption">{t('Up to 20 eligible recipients per batch.')}</span>
    </div>}
    {retryError && <p role="alert">{t(retryError)}</p>}
    {result.loading && <p role="status">{t('Loading participants…')}</p>}
    {result.error && <ReadError error={result.error} refresh={result.refresh} />}
    {result.data && (result.data.items.length ? <>
      <p className="cs-caption analytics-table-hint" id="candidate-table-hint">{t('Scroll sideways to see more columns and actions.')}</p>
      <div className="analytics-table-scroll" tabIndex={0} role="region" aria-labelledby="candidate-table-heading" aria-describedby="candidate-table-hint">
      <table>
        <thead><tr>
          <th scope="col"><input type="checkbox" aria-label={t('Select eligible candidates on this page')} disabled={!eligible.length}
            checked={eligible.length > 0 && selectedReferences.length === eligible.length}
            onChange={event => setSelection(event.target.checked ? eligible : [])} /></th>
          {['No.', 'Candidate', 'Enrollment status', 'Required tasks submitted', 'Registered', 'Actions'].map(label => <th scope="col" key={label}>{t(label)}</th>)}
        </tr></thead>
        <tbody>{rows.map((row, index) => <tr key={row.reference}>
          <td>{eligible.includes(row.completionReference) && <input type="checkbox"
            aria-label={t('Select candidate') + ' · ' + candidate(row)}
            checked={selectedReferences.includes(row.completionReference)}
            onChange={event => toggle(row.completionReference, event.target.checked)} />}</td>
          <td>{number.format(page * PAGE_SIZE + index + 1)}</td>
          <th scope="row">{candidate(row)}<span className="cs-caption">{t('Version')} {row.versionNumber}{row.displayName && ' · #' + row.reference}</span></th>
          <td><span className="analytics-candidate-status" data-status={row.status}>{t(PHASES[row.status])}</span></td>
          <td>{progress(row)}</td>
          <td><time dateTime={row.enrolledAt}>{date.format(new Date(row.enrolledAt))}</time>
            {row.completedAt && <span className="cs-caption">{t('Completed on')} <time dateTime={row.completedAt}>{date.format(new Date(row.completedAt))}</time></span>}</td>
          <td><div className="cs-actions">
            <Button onClick={() => setSelected(row.reference)}>{t('Details')}</Button>
            {row.cvSubmissionId && <CvLink id={row.cvSubmissionId} label={t('View CV')} />}
            {row.canInvite && !row.invitation && <Button variant="primary" icon={<MailPlus size={16} />} onClick={() => invite(row)}>{t('Invite')}</Button>}
          </div>
          {row.invitation && <p className="cs-caption">{inviteStatus(row)}</p>}</td>
        </tr>)}</tbody>
      </table>
      </div>
    </> : <p className="cs-feedback" role="status">{t('No participants have shared evidence for these filters.')}</p>)}
    {result.data && (page > 0 || result.data.hasNext) && <nav className="cs-actions analytics-pagination" aria-label={t('Participant pages')}>
      <Button disabled={page === 0} onClick={() => navigate(page - 1, sort)}>{t('Previous page')}</Button>
      <span className="cs-caption">{t('Page')} {number.format(page + 1)}</span>
      <Button disabled={!result.data.hasNext} onClick={() => navigate(page + 1, sort)}>{t('Next page')}</Button>
    </nav>}
    {active && (
      <EvidenceEvaluationDrawer
        candidateRow={active}
        candidateName={candidate(active)}
        onClose={() => setSelected(null)}
        onInvite={row => invite(row)}
        integritySection={
          active.researchAllowed === false ? (
            <IntegrityHistory path={path} candidate={active.reference} scenarioId={params.get('scenarioId')} />
          ) : null
        }
      />
    )}
    {invitation && <RecruitmentDialog query={query} references={invitation.references} onClose={() => setInvitation(null)}
      onChanged={() => { setSelection([]); result.refresh() }} />}
  </section>
}
