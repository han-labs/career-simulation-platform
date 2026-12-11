import { useI18n } from '../../../shared/i18n/useI18n.js'
import {
  ArrowRight,
  Clock3,
  Code2,
  ListChecks,
  TriangleAlert,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { localized } from '../../../shared/api/coreApi.js'
import JobListingCard from './JobListingCard.jsx'

function SimulationCatalog({
  status,
  simulations,
  onRetry,
  onClear,
  emptyState = 'empty',
  variant = 'legacy',
  savedIds,
  saveBusyId = '',
  onToggleSave,
}) {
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
          const scenarioKey = String(job.scenarioId ?? job.id ?? job.slug)
          const isSaved = Boolean(savedIds?.has?.(scenarioKey))
          return (
            <JobListingCard
              key={job.slug || scenarioKey}
              job={job}
              isSaved={isSaved}
              saveBusy={saveBusyId === scenarioKey}
              onToggleSave={onToggleSave}
              headingAs="h2"
            />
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
