import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, Check, ChevronDown, RefreshCw } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import useProfileRead from './useProfileRead.js'
import './applications.css'

const milestones = [
  ['sharedAt', 'Submission shared'],
  ['reviewStartedAt', 'Employer reviewing'],
  ['reviewedAt', 'Review completed'],
  ['invitedAt', 'Invitation sent'],
]

function ApplicationCard({ entry, date, t }) {
  const events = milestones.filter(([key]) => entry[key]).reverse()
    .sort(([a], [b]) => Date.parse(entry[b]) - Date.parse(entry[a]))
  const [current, status] = events[0]
  return <li className="application-card">
    <details>
      <summary>
        <span className="application-card-icon"><Briefcase size={19} aria-hidden="true" /></span>
        <span className="application-card-info">
          <strong>{entry.title}</strong>
          <span>{entry.company}</span>
          <span>{t('Shared on')} <time dateTime={entry.sharedAt}>{date.format(new Date(entry.sharedAt))}</time></span>
        </span>
        <span className="application-card-status">
          <span className="application-status-label">{t(status)}</span>
          {!entry.sharingActive && <span>{t('Sharing inactive')}</span>}
        </span>
        <ChevronDown className="application-chevron" size={19} aria-hidden="true" />
      </summary>
      <div className="application-detail">
        <h3>{t('Application progress')}</h3>
        <ol className="application-progress" aria-label={t('Application progress')}>
          {milestones.map(([key, label]) => <li key={key} data-recorded={Boolean(entry[key])} aria-current={key === current ? 'step' : undefined}>
            <span className="application-dot" aria-hidden="true">{entry[key] && <Check size={13} />}</span>
            <span>{t(label)}</span>
            <span className="sr-only">{t(entry[key] ? 'Recorded milestone' : 'Pending milestone')}</span>
          </li>)}
        </ol>
        <h3>{t('Application history')}</h3>
        <ol className="application-history">
          {events.map(([key, label]) => <li key={key}>
            <strong>{t(label)}</strong>
            <time dateTime={entry[key]}>{date.format(new Date(entry[key]))}</time>
          </li>)}
        </ol>
      </div>
    </details>
  </li>
}

export default function Applications() {
  const { t, locale } = useI18n()
  const [pages, setPages] = useState([null])
  const cursor = pages.at(-1)
  const { data, error, reload } = useProfileRead('/v2/me/applications' + (cursor ? '?before=' + encodeURIComponent(cursor) : ''))
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
  return <section className="profile-panel applications-panel" aria-labelledby="applications-heading">
    <header className="profile-panel-heading">
      <div>
        <h2 id="applications-heading">{t('Track your applications')}</h2>
        <p>{t('See updates for work or results you have shared with employers.')}</p>
        <p className="applications-private">{t('Only you can see this history.')}</p>
      </div>
      <Button icon={<RefreshCw size={15} />} onClick={reload}>{t('Refresh')}</Button>
    </header>
    {error && <p role="alert">{t('Your applications could not be loaded.')}</p>}
    {!error && !data && <p role="status">{t('Loading applications…')}</p>}
    {data && (data.items.length ? <ul className="application-list">
      {data.items.map(entry => <ApplicationCard key={entry.reference} entry={entry} date={date} t={t} />)}
    </ul> : <div className="applications-empty">
      <Briefcase size={22} aria-hidden="true" />
      <h3>{t('No applications to track yet')}</h3>
      <p>{t('A job appears here after you share a final submission or completion with its employer.')}</p>
      <Link className="cs-button cs-button--secondary" to="/simulations">{t('Browse jobs')}</Link>
    </div>)}
    {(pages.length > 1 || data?.nextBefore) && <nav className="cs-actions application-pagination" aria-label={t('Application pages')}>
      <Button disabled={pages.length < 2} onClick={() => setPages(current => current.slice(0, -1))}>{t('Previous page')}</Button>
      <span>{t('Page')} {pages.length}</span>
      <Button disabled={!data?.nextBefore} onClick={() => setPages(current => [...current, data.nextBefore])}>{t('Next page')}</Button>
    </nav>}
  </section>
}
