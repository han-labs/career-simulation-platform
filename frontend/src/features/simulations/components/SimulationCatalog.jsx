import { useI18n } from '../../../shared/i18n/useI18n.js'
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  Clock3,
  Code2,
  Compass,
  FileText,
  ListChecks,
  MapPin,
  TriangleAlert,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { localized } from '../../../shared/api/coreApi.js'
import CompanyAvatar from './CompanyAvatar.jsx'
import {
  formatDeadline,
  formatExploreHours,
  formatSalary,
  formatWorkMode,
  getJobRoleTitle,
  isExploreJob,
  localizeLocation,
} from '../utils/jobPresentation.js'

function SimulationCatalog({ status, simulations, onRetry, onClear, emptyState = 'empty', variant = 'legacy' }) {
  const { t, locale } = useI18n()
  if (status === 'loading') {
    if (variant === 'core') {
      return (
        <div className="job-card-list" aria-label={t('Loading job experiences')} aria-busy="true">
          {[1, 2, 3, 4].map(item => (
            <div className="job-card-skeleton" key={item} aria-hidden="true" />
          ))}
        </div>
      )
    }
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
      <div className="job-card-list">
        {simulations.map(job => {
          const roleTitle = getJobRoleTitle(job, locale)
          const salaryText = formatSalary(job, t, locale)
          const locText = localizeLocation(localized(job, locale, 'location') || job.location, locale)
          const workModeText = formatWorkMode(job.workMode, t)
          const deadlineText = formatDeadline(job.applicationDeadline, locale)
          const hasExplore = isExploreJob(job)
          const exploreHours = formatExploreHours(job.estimatedMinutes || 60, t, locale)
          const skills = Array.isArray(job.skills) ? job.skills.filter(Boolean) : []
          const visibleSkills = skills.slice(0, 4)
          const extraSkills = skills.slice(4)

          return (
            <Link
              className="job-card"
              data-difficulty={job.difficulty}
              key={job.id}
              to={`/simulations/${encodeURIComponent(job.slug || job.id)}`}
            >
              <div className="job-card-left">
                <CompanyAvatar
                  name={job.enterpriseName}
                  logoUrl={job.media?.companyLogoUrl}
                  size="lg"
                />
              </div>

              <div className="job-card-body">
                <div className="job-card-heading">
                  <h2 className="job-card-title">{roleTitle}</h2>
                  <p className="job-card-company-name">
                    {job.enterpriseName || t('Verified employer')}
                  </p>
                </div>

                <div className="job-card-meta-row">
                  {locText && (
                    <span className="job-card-pill">
                      <MapPin size={13} aria-hidden="true" />
                      <span>{locText}</span>
                    </span>
                  )}
                  {(job.experienceLevel || job.difficulty) && (
                    <span className="job-card-pill">
                      <BriefcaseBusiness size={13} aria-hidden="true" />
                      <span>{job.experienceLevel || t(job.difficulty)}</span>
                    </span>
                  )}
                  {workModeText && (
                    <span className="job-card-pill">
                      <Building2 size={13} aria-hidden="true" />
                      <span>{workModeText}</span>
                    </span>
                  )}
                </div>

                {visibleSkills.length > 0 && (
                  <div className="job-card-skills">
                    {visibleSkills.map(skill => (
                      <span key={skill} className="job-skill-tag">{t(skill)}</span>
                    ))}
                    {extraSkills.length > 0 && (
                      <span
                        className="job-skill-tag job-skill-tag--more"
                        aria-label={`${t('Additional skills')}: ${extraSkills.join(', ')}`}
                      >
                        +{extraSkills.length}
                      </span>
                    )}
                  </div>
                )}

                <div className="job-card-footer-row">
                  {deadlineText && (
                    <span className="job-card-deadline">
                      <CalendarClock size={13} aria-hidden="true" />
                      <span>{t('Deadline')}: {deadlineText}</span>
                    </span>
                  )}

                  {hasExplore ? (
                    <span className="job-card-explore-pill is-explore">
                      <Compass size={13} aria-hidden="true" />
                      <span>
                        {t('Job Explore')}
                        {exploreHours ? ` · ${exploreHours}` : ''}
                      </span>
                    </span>
                  ) : (
                    <span className="job-card-explore-pill is-cv-only">
                      <FileText size={13} aria-hidden="true" />
                      <span>{t('CV only')}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="job-card-right">
                {salaryText && <span className="job-card-salary">{salaryText}</span>}
                <span className="job-card-cta">
                  <span>{t('View job')}</span>
                  <ArrowRight size={14} aria-hidden="true" />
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
