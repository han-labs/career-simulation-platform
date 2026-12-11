import {
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  Clock3,
  FileText,
  Heart,
  MapPin,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { localized } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import CompanyAvatar from './CompanyAvatar.jsx'
import {
  formatDeadline,
  formatExperienceRequirement,
  formatExploreHours,
  formatSalary,
  formatWorkMode,
  getJobRoleTitle,
  isDeadlineExpired,
  isExploreJob,
  localizeLocation,
  normalizeJobCardItem,
} from '../utils/jobPresentation.js'
import './jobListingCard.css'

export default function JobListingCard({
  job,
  defaults,
  isSaved = false,
  saveBusy = false,
  onToggleSave,
  headingAs = 'h2',
}) {
  const { t, locale } = useI18n()
  const card = normalizeJobCardItem(job, defaults)
  if (!card) return null

  const Heading = headingAs
  const roleTitle = getJobRoleTitle(card, locale)
  const salaryText = formatSalary(card, t, locale)
  const locText = localizeLocation(localized(card, locale, 'location') || card.location, locale)
  const expText = formatExperienceRequirement(card, t)
  const workModeText = formatWorkMode(card.workMode, t)
  const deadlineText = formatDeadline(card.applicationDeadline, locale)
  const expired = isDeadlineExpired(card.applicationDeadline)
  const hasExplore = isExploreJob(card)
  const exploreHours = formatExploreHours(card.estimatedMinutes || 60, t, locale)
  const jobUrl = `/simulations/${encodeURIComponent(card.slug)}`
  const companyUrl = card.enterpriseId ? `/companies/${encodeURIComponent(card.enterpriseId)}` : null

  return (
    <article className="job-listing-card" data-difficulty={card.difficulty || undefined}>
      <div className="job-listing-card__avatar">
        <CompanyAvatar
          name={card.enterpriseName}
          logoUrl={card.media?.companyLogoUrl}
          size="xl"
        />
      </div>

      <div className="job-listing-card__content">
        <div className="job-listing-card__top">
          <div className="job-listing-card__headline">
            <Heading className="job-listing-card__title">
              <Link className="job-listing-card__link" to={jobUrl}>
                {roleTitle}
              </Link>
            </Heading>
            <div className="job-listing-card__company-row">
              {companyUrl && card.enterpriseName ? (
                <Link
                  className="job-listing-card__company"
                  to={companyUrl}
                  onClick={event => event.stopPropagation()}
                >
                  {card.enterpriseName}
                </Link>
              ) : (
                <span className="job-listing-card__company-text">
                  {card.enterpriseName || t('Verified employer')}
                </span>
              )}
            </div>
          </div>
          {salaryText && <span className="job-listing-card__salary">{salaryText}</span>}
        </div>

        <div className="job-listing-card__meta">
          {locText && (
            <span className="job-listing-card__pill">
              <MapPin size={13} aria-hidden="true" />
              <span>{locText}</span>
            </span>
          )}
          {expText && (
            <span className="job-listing-card__pill job-listing-card__pill--exp">
              <BriefcaseBusiness size={13} aria-hidden="true" />
              <span>{expText}</span>
            </span>
          )}
          {workModeText && (
            <span className="job-listing-card__pill">
              <Building2 size={13} aria-hidden="true" />
              <span>{workModeText}</span>
            </span>
          )}
        </div>

        <div className="job-listing-card__footer">
          <div className="job-listing-card__footer-left">
            {deadlineText && (
              <span className={`job-listing-card__deadline${expired ? ' is-expired' : ''}`}>
                <CalendarClock size={13} aria-hidden="true" />
                <span>{t('Deadline')}: {deadlineText}</span>
                {expired && (
                  <span className="job-listing-card__expired-pill">{t('Expired')}</span>
                )}
              </span>
            )}
            <span className={`job-listing-card__mode ${hasExplore ? 'is-explore' : 'is-cv-only'}`}>
              {hasExplore ? <Clock3 size={13} aria-hidden="true" /> : <FileText size={13} aria-hidden="true" />}
              <span>
                {hasExplore
                  ? (exploreHours ? `${t('Job Explore')} · ${exploreHours}` : t('Job Explore'))
                  : t('CV only')}
              </span>
            </span>
          </div>

          {onToggleSave && (
            <button
              type="button"
              className={`job-listing-card__save${isSaved ? ' is-saved' : ''}`}
              aria-label={t(isSaved ? 'Remove from saved jobs' : 'Save job')}
              aria-pressed={isSaved}
              disabled={saveBusy}
              onClick={event => {
                event.preventDefault()
                event.stopPropagation()
                onToggleSave(card)
              }}
            >
              <Heart
                size={18}
                fill={isSaved ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
