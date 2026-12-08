import { useI18n } from '../../../shared/i18n/useI18n.js'
import {
  ArrowRight,
  BriefcaseBusiness,
  Clock3,
  Code2,
  ListChecks,
  MapPin,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { localized } from '../../../shared/api/coreApi.js'

function formatSalary(job, t) {
  if (job.salaryNegotiable) return t('Negotiable')
  if (job.salaryMin == null && job.salaryMax == null) return ''
  const currency = job.salaryCurrency || 'VND'
  const fmt = val => {
    if (currency === 'VND' && val >= 1000000) {
      const m = val / 1000000
      return Number.isInteger(m) ? `${m}M` : `${m.toFixed(1)}M`
    }
    return String(val)
  }
  if (job.salaryMin != null && job.salaryMax != null) return `${fmt(job.salaryMin)}–${fmt(job.salaryMax)} ${currency}`
  if (job.salaryMin != null) return `${t('From')} ${fmt(job.salaryMin)} ${currency}`
  return `${t('Up to')} ${fmt(job.salaryMax)} ${currency}`
}

function formatDeadline(isoString, locale) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function formatWorkMode(mode, t) {
  if (mode === 'ONSITE') return t('Onsite')
  if (mode === 'HYBRID') return t('Hybrid')
  if (mode === 'REMOTE') return t('Remote')
  return ''
}

function SimulationCatalog({ status, simulations, onRetry, onClear, emptyState = 'empty', variant = 'legacy' }) {
  const { t, locale } = useI18n()
  if (status === 'loading') {
    return (
      <div className="catalog-grid" aria-label={t('Loading job experiences')} aria-busy="true">
        {[1, 2, 3].map(item => <div className="catalog-skeleton" key={item} aria-hidden="true" />)}
      </div>
    )
  }

  if (status === 'error') {
    return (
      <section className="catalog-state" role="alert">
        <TriangleAlert size={28} aria-hidden="true" />
        <h2>{t('Job experiences are unavailable')}</h2>
        <p>{t(variant === 'core' ? 'The job catalogue could not be loaded. Please try again.' : 'Try loading the local catalog again.')}</p>
        <button className="button button--secondary" type="button" onClick={onRetry}>{t('Try again')}</button>
      </section>
    )
  }

  if (simulations.length === 0) {
    return (
      <section className="catalog-state">
        <ListChecks size={28} aria-hidden="true" />
        <h2>
          {t(
            emptyState === 'no-match'
              ? 'No jobs match your search. Try changing the filters.'
              : variant === 'core'
                ? 'No jobs are currently available. Please check back later.'
                : 'No job experiences yet',
          )}
        </h2>
        {variant !== 'core' && <p>{t('New representative IT tasks will appear here when they are ready.')}</p>}
        {emptyState === 'no-match' && (
          <button className="button button--secondary" type="button" onClick={onClear}>{t('Clear filters')}</button>
        )}
      </section>
    )
  }

  if (variant === 'core') {
    return (
      <div className="job-card-grid">
        {simulations.map(job => {
          const salaryText = formatSalary(job, t)
          const locationLine = [job.location, formatWorkMode(job.workMode, t)].filter(Boolean).join(' · ')
          const deadlineText = formatDeadline(job.applicationDeadline, locale)
          const practicalCount = (job.taskOutline || []).filter(tk => tk.taskType !== 'SCREENING_QUIZ').length || 1
          const hasQuiz = (job.taskOutline || []).some(tk => tk.taskType === 'SCREENING_QUIZ')
          return (
            <Link
              className="job-card"
              data-difficulty={job.difficulty}
              key={job.id}
              to={`/simulations/${job.id}`}
            >
              <div style={{ display: 'grid', gap: 12 }}>
                <div className="job-card-company">
                  {job.media?.companyLogoUrl ? (
                    <img src={job.media.companyLogoUrl} alt="" loading="lazy" />
                  ) : (
                    <BriefcaseBusiness size={18} aria-hidden="true" />
                  )}
                  <span>{job.enterpriseName || t('JobVibe catalogue')}</span>
                </div>

                <h2 className="job-card-title">
                  {localized(job, locale, 'targetRole') || localized(job, locale, 'title')}
                </h2>

                <div className="job-card-pills">
                  {salaryText && <span className="job-card-pill">{salaryText}</span>}
                  {locationLine && (
                    <span className="job-card-pill">
                      <MapPin size={13} aria-hidden="true" />
                      <span>{locationLine}</span>
                    </span>
                  )}
                  {(job.experienceLevel || job.difficulty) && (
                    <span className="job-card-pill">{job.experienceLevel || t(job.difficulty)}</span>
                  )}
                </div>

                {deadlineText && (
                  <p className="job-card-deadline">
                    {t('Deadline')}: {deadlineText}
                  </p>
                )}
              </div>

              <div className="job-card-experience-strip">
                <Sparkles size={15} aria-hidden="true" />
                <span>
                  {job.experienceMode === 'CV_ONLY'
                    ? t('CV Application · Direct HR review')
                    : (
                      <>
                        {t('Job experience')}: ~{job.estimatedMinutes || 30} {t('min')} · {practicalCount} {t('Task')}
                        {hasQuiz ? ` + ${t('Quick Quiz')}` : ''}
                      </>
                    )}
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    )
  }

  return (
    <div className="catalog-grid">
      {simulations.map(simulation => (
        <article className="catalog-card" key={simulation.id}>
          <span className="catalog-card__icon"><Code2 size={25} aria-hidden="true" /></span>
          <p className="eyebrow">{t(simulation.difficulty)}</p>
          <h2>{t(localized(simulation, locale, 'title'))}</h2>
          <p>{t(localized({ ...simulation, summary: simulation.description }, locale, 'summary'))}</p>
          <dl className="catalog-meta">
            <div><dt><Clock3 size={16} aria-hidden="true" /> {t('Duration')}</dt><dd>{t(simulation.duration)}</dd></div>
            {simulation.taskCount !== undefined && <div><dt><ListChecks size={16} aria-hidden="true" /> {t('Tasks')}</dt><dd>{t(simulation.taskCount)}</dd></div>}
          </dl>
          <Link className="button" to={`/simulations/${simulation.id}`}>
            {t('Start')} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </article>
      ))}
    </div>
  )
}

export default SimulationCatalog
