import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, Building2, Check, ChevronDown, ExternalLink, RefreshCw } from 'lucide-react'
import { localized } from '../../shared/api/coreApi.js'
import { API_BASE_URL } from '../../shared/api/httpClient.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import CompanyAvatar from '../simulations/components/CompanyAvatar.jsx'
import { formatSalary, formatWorkMode, localizeLocation } from '../simulations/utils/jobPresentation.js'
import useProfileRead from './useProfileRead.js'
import './applications.css'

const milestones = [
  ['sharedAt', 'Submission shared'],
  ['reviewStartedAt', 'Employer reviewing'],
  ['reviewedAt', 'Review completed'],
  ['invitedAt', 'Invitation sent'],
]

function ApplicationCard({ entry, date, t, locale }) {
  const events = milestones.filter(([key]) => entry[key]).reverse()
    .sort(([a], [b]) => Date.parse(entry[b]) - Date.parse(entry[a]))
  const [current, status] = events[0]
  const jobTitle = localized({ title: entry.title, translations: entry.translations }, locale, 'title') || entry.title
  const companyLogo = entry.companyLogoUrl || (
    entry.companyHasLogo && entry.enterpriseId
      ? `${API_BASE_URL}/v2/public/company-profiles/${encodeURIComponent(entry.enterpriseId)}/media/logo`
      : null
  )
  const salaryText = formatSalary(entry, t, locale)
  const locationText = localizeLocation(entry.location, locale)
  const workModeText = formatWorkMode(entry.workMode, t)
  const quickMeta = [salaryText, locationText, workModeText].filter(Boolean).join(' · ')
  const decisionUpper = String(entry.hrDecision || '').toUpperCase()
  const hrDecisionLabel = (decisionUpper === 'SHORTLISTED' || decisionUpper === 'INVITED')
    ? 'Invited to interview'
    : decisionUpper === 'NOT_SUITABLE'
      ? 'Not suitable'
      : ''
  const hrDecisionTone = (decisionUpper === 'SHORTLISTED' || decisionUpper === 'INVITED')
    ? 'invited'
    : 'closed'

  return (
    <li className="application-card">
      <details>
        <summary>
          <span className="application-card-avatar">
            <CompanyAvatar name={entry.company} logoUrl={companyLogo} size="md" />
          </span>
          <span className="application-card-info">
            <strong className="application-card-title-row">
              <span>{jobTitle}</span>
              {(entry.attemptNumber > 1 || entry.resubmittedAfterReview) && (
                <span className="application-attempt-badge">
                  {entry.attemptNumber > 1 ? `${t('Attempt')} #${entry.attemptNumber}` : t('Re-applied')}
                  {entry.resubmittedAfterReview && entry.attemptNumber > 1 ? ` · ${t('Re-applied')}` : ''}
                </span>
              )}
            </strong>
            <span>{entry.company}</span>
            {quickMeta && <span className="application-card-meta">{quickMeta}</span>}
            <span>
              {t('Shared on')} <time dateTime={entry.sharedAt}>{date.format(new Date(entry.sharedAt))}</time>
            </span>
          </span>
          <span className="application-card-status">
            <span className="application-status-label">{t(status)}</span>
            {hrDecisionLabel && (
              <span className={`application-decision-pill application-decision-pill--${hrDecisionTone}`}>
                {t(hrDecisionLabel)}
              </span>
            )}
            {(entry.jobAvailability === 'ARCHIVED' || entry.jobAvailability === 'SUSPENDED') && (
              <span className="application-job-availability-pill" data-availability={entry.jobAvailability}>
                {t(entry.jobAvailability === 'ARCHIVED' ? 'Job archived' : 'Job closed')}
              </span>
            )}
            {!entry.sharingActive && <span>{t('Sharing inactive')}</span>}
          </span>
          <span className="application-track-cta">
            <span>{t('Track application')}</span>
            <ChevronDown className="application-chevron" size={16} aria-hidden="true" />
          </span>
        </summary>
        <div className="application-detail">
          {(entry.slug || entry.enterpriseId) && (
            <div className="application-detail-links">
              {entry.slug && (
                <Link className="application-detail-link" to={`/simulations/${encodeURIComponent(entry.slug)}`}>
                  <ExternalLink size={14} aria-hidden="true" />
                  <span>{t('View job post')}</span>
                </Link>
              )}
              {entry.enterpriseId && (
                <Link className="application-detail-link" to={`/companies/${encodeURIComponent(entry.enterpriseId)}`}>
                  <Building2 size={14} aria-hidden="true" />
                  <span>{t('View company page')}</span>
                </Link>
              )}
            </div>
          )}

          {(entry.hrDecision || entry.hrFeedback) && (
            <section className="application-hr-decision" aria-label={t('HR decision & feedback')}>
              <div className="application-hr-decision-head">
                <h3>{t('HR decision & feedback')}</h3>
                {hrDecisionLabel && (
                  <span className={`application-decision-pill application-decision-pill--${hrDecisionTone}`}>
                    {t(hrDecisionLabel)}
                  </span>
                )}
              </div>
              {entry.hrFeedback ? (
                <p className="application-hr-feedback">{entry.hrFeedback}</p>
              ) : (
                <p className="profile-muted" style={{ margin: 0 }}>
                  {t('The recruitment team has updated your application status.')}
                </p>
              )}
            </section>
          )}

          <h3>{t('Application progress')}</h3>
          <ol className="application-progress" aria-label={t('Application progress')}>
            {milestones.map(([key, label]) => (
              <li
                key={key}
                data-recorded={Boolean(entry[key])}
                aria-current={key === current ? 'step' : undefined}
              >
                <span className="application-dot" aria-hidden="true">
                  {entry[key] && <Check size={13} />}
                </span>
                <span className="application-step-label">{t(label)}</span>
                <span className="sr-only">{t(entry[key] ? 'Recorded milestone' : 'Pending milestone')}</span>
              </li>
            ))}
          </ol>

          <h3>{t('Application history')}</h3>
          <ol className="application-history">
            {events.map(([key, label]) => (
              <li key={key}>
                <strong>{t(label)}</strong>
                <time dateTime={entry[key]}>{date.format(new Date(entry[key]))}</time>
              </li>
            ))}
          </ol>
        </div>
      </details>
    </li>
  )
}

export default function Applications() {
  const { t, locale } = useI18n()
  const [pages, setPages] = useState([null])
  const cursor = pages.at(-1)
  const { data, error, reload } = useProfileRead('/v2/me/applications' + (cursor ? '?before=' + encodeURIComponent(cursor) : ''))
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
  return (
    <section className="profile-panel applications-panel" aria-labelledby="applications-heading">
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
      {data && (data.items.length ? (
        <ul className="application-list">
          {data.items.map(entry => (
            <ApplicationCard key={entry.reference} entry={entry} date={date} t={t} locale={locale} />
          ))}
        </ul>
      ) : (
        <div className="applications-empty">
          <Briefcase size={22} aria-hidden="true" />
          <h3>{t('No applications to track yet')}</h3>
          <p>{t('A job appears here after you share a final submission or completion with its employer.')}</p>
          <Link className="cs-button cs-button--secondary" to="/simulations">{t('Browse IT Jobs')}</Link>
        </div>
      ))}
      {(pages.length > 1 || data?.nextBefore) && (
        <nav className="cs-actions application-pagination" aria-label={t('Application pages')}>
          <Button disabled={pages.length < 2} onClick={() => setPages(current => current.slice(0, -1))}>{t('Previous page')}</Button>
          <span>{t('Page')} {pages.length}</span>
          <Button disabled={!data?.nextBefore} onClick={() => setPages(current => [...current, data.nextBefore])}>{t('Next page')}</Button>
        </nav>
      )}
    </section>
  )
}
