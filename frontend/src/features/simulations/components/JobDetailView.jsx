import { useState } from 'react'
import {
  ArrowLeft,
  Bookmark,
  BriefcaseBusiness,
  CalendarClock,
  Clock3,
  DollarSign,
  LockKeyhole,
  MapPin,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { localized } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import './jobDetail.css'

function formatSalary(metadata, t) {
  if (!metadata) return ''
  if (metadata.salaryNegotiable) return t('Negotiable')
  if (metadata.salaryMin == null && metadata.salaryMax == null) return ''
  const currency = metadata.salaryCurrency || 'VND'
  const fmt = val => {
    if (currency === 'VND' && val >= 1000000) {
      const m = val / 1000000
      return Number.isInteger(m) ? `${m}M` : `${m.toFixed(1)}M`
    }
    return String(val)
  }
  if (metadata.salaryMin != null && metadata.salaryMax != null) return `${fmt(metadata.salaryMin)}–${fmt(metadata.salaryMax)} ${currency}`
  if (metadata.salaryMin != null) return `${t('From')} ${fmt(metadata.salaryMin)} ${currency}`
  return `${t('Up to')} ${fmt(metadata.salaryMax)} ${currency}`
}

function formatWorkMode(mode, t) {
  if (mode === 'ONSITE') return t('Onsite')
  if (mode === 'HYBRID') return t('Hybrid')
  if (mode === 'REMOTE') return t('Remote')
  return ''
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

function readableObjectives(value) {
  if (typeof value !== 'string' || !value.trim()) return { items: [], text: '' }
  const doc = new DOMParser().parseFromString(value, 'text/html')
  const items = [...doc.body.querySelectorAll('li')].map(item => {
    const copy = item.cloneNode(true)
    copy.querySelectorAll('ul, ol').forEach(list => list.remove())
    return copy.textContent.replace(/\s+/g, ' ').trim()
  }).filter(Boolean)
  return items.length ? { items, text: '' } : { items: [], text: doc.body.textContent.trim() }
}

export default function JobDetailView({
  catalog,
  metadata,
  existingEnrollment,
  savedList,
  isSaved,
  busy,
  onApply,
  onBookmark,
}) {
  const { t, locale } = useI18n()
  const [activeTab, setActiveTab] = useState('jd')

  const salaryText = formatSalary(metadata, t)
  const workLocation = [formatWorkMode(metadata.workMode, t), metadata.location].filter(Boolean).join(' · ')
  const deadlineText = formatDeadline(metadata.applicationDeadline, locale)
  const learningObjectives = readableObjectives(localized(metadata, locale, 'learningObjectives'))
  const practicalCount = (catalog.taskOutline || []).filter(tk => tk.taskType !== 'SCREENING_QUIZ').length || 1
  const hasQuiz = (catalog.taskOutline || []).some(tk => tk.taskType === 'SCREENING_QUIZ')
  const restricted = metadata.researchAllowed === false
  const isCvOnly = metadata?.experienceMode === 'CV_ONLY' || catalog?.metadata?.experienceMode === 'CV_ONLY' || catalog?.experienceMode === 'CV_ONLY'

  const primaryCtaLabel = existingEnrollment?.status === 'COMPLETED'
    ? t('View submitted application')
    : existingEnrollment
      ? t('Continue job experience')
      : t('Apply now')

  return (
    <div className="job-detail-page">
      <div>
        <Link className="back-link" to="/simulations">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t('Back to jobs')}</span>
        </Link>
      </div>

      <header className="job-detail-hero">
        <div style={{ flex: '1 1 420px' }}>
          <div className="job-detail-company">
            {catalog.media?.companyLogoUrl ? (
              <img src={catalog.media.companyLogoUrl} alt="" />
            ) : (
              <BriefcaseBusiness size={20} aria-hidden="true" />
            )}
            {catalog.enterpriseId && catalog.enterpriseName ? (
              <Link to={`/companies/${catalog.enterpriseId}`}>{catalog.enterpriseName}</Link>
            ) : (
              <span>{catalog.enterpriseName || t('JobVibe catalogue')}</span>
            )}
          </div>

          <p className="eyebrow" style={{ margin: '0 0 6px' }}>
            {t(catalog.industryCode || 'IT')} · {localized(metadata, locale, 'careerTrack')}
          </p>
          <h1>{localized(metadata, locale, 'targetRole') || localized(metadata, locale, 'title')}</h1>

          <div className="job-detail-pills">
            {salaryText && (
              <span className="job-detail-pill">
                <DollarSign size={14} aria-hidden="true" />
                <span>{salaryText}</span>
              </span>
            )}
            {(metadata.experienceLevel || metadata.difficulty) && (
              <span className="job-detail-pill">{metadata.experienceLevel || t(metadata.difficulty)}</span>
            )}
            {workLocation && (
              <span className="job-detail-pill">
                <MapPin size={14} aria-hidden="true" />
                <span>{workLocation}</span>
              </span>
            )}
            {deadlineText && (
              <span className="job-detail-pill">
                <CalendarClock size={14} aria-hidden="true" />
                <span>{t('Deadline')}: {deadlineText}</span>
              </span>
            )}
            {!isCvOnly && (
              <span className="job-detail-pill">
                <Clock3 size={14} aria-hidden="true" />
                <span>~{metadata.estimatedMinutes} {t('min')}</span>
              </span>
            )}
          </div>
        </div>

        <div className="job-detail-hero-actions">
          <Button variant="primary" busy={busy} onClick={onApply}>
            {primaryCtaLabel}
          </Button>
          {savedList.data && (
            <Button
              variant="secondary"
              disabled={busy}
              aria-pressed={isSaved}
              icon={<Bookmark size={16} />}
              onClick={onBookmark}
            >
              {t(isSaved ? 'Saved job' : 'Save job')}
            </Button>
          )}
          <small style={{ color: '#64748b' }}>
            {t('Sign in is required to save your progress.')}
          </small>
        </div>
      </header>

      <div className="job-detail-tabs" role="tablist" aria-label={t('Job details tabs')}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'jd'}
          className="job-detail-tab"
          onClick={() => setActiveTab('jd')}
        >
          {t('Job description (JD)')}
        </button>
        {!isCvOnly && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'experience'}
            className="job-detail-tab"
            onClick={() => setActiveTab('experience')}
          >
            {t('Job experience info')} (~{metadata.estimatedMinutes} {t('min')})
          </button>
        )}
      </div>

      {activeTab === 'jd' ? (
        <section className="job-detail-panel" role="tabpanel" aria-label={t('Job description (JD)')}>
          <div>
            <h2 style={{ margin: '0 0 10px', color: '#103458' }}>{t('Job description (JD)')}</h2>
            <p style={{ whiteSpace: 'pre-wrap', margin: 0, lineHeight: 1.7, color: '#1e293b' }}>
              {metadata.jobDescription || localized(metadata, locale, 'introduction') || localized(metadata, locale, 'summary')}
            </p>
          </div>

          <div className="job-process-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#0072bd', fontWeight: 700 }}>
              <Sparkles size={18} aria-hidden="true" />
              <span>{t('How applying with JobVibe works')}</span>
            </div>
            <div className="job-process-steps">
              <div className="job-process-step">1. {t('Choose CV & basic info')}</div>
              {!isCvOnly && <div className="job-process-step">2. {t('Complete a short job experience')}</div>}
              <div className="job-process-step">{isCvOnly ? 2 : 3}. {t('Send full package to HR')}</div>
            </div>
            <div>
              <Button variant="primary" busy={busy} onClick={onApply}>
                {primaryCtaLabel}
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <section className="job-detail-panel" role="tabpanel" aria-label={t('Job experience info')}>
          <div>
            <h2 style={{ margin: '0 0 8px', color: '#103458' }}>{localized(metadata, locale, 'title')}</h2>
            <p style={{ margin: 0, color: '#334155' }}>
              {localized(metadata, locale, 'introduction') || localized(metadata, locale, 'summary')}
            </p>
          </div>

          <div className="job-detail-pills">
            <span className="job-detail-pill">
              <Clock3 size={14} aria-hidden="true" />
              <span>{t('Estimated duration')}: ~{metadata.estimatedMinutes} {t('min')}</span>
            </span>
            <span className="job-detail-pill">
              <span>{t('Structure')}: {practicalCount} {t('Task')}{hasQuiz ? ` + ${t('Quick Quiz')}` : ''}</span>
            </span>
            <span className="job-detail-pill">
              {restricted && <LockKeyhole size={14} aria-hidden="true" />}
              <span>{restricted ? t('Closed-book') : t('Open-book')}</span>
            </span>
          </div>

          {(learningObjectives.items.length > 0 || learningObjectives.text) && (
            <div>
              <h3 style={{ margin: '0 0 8px', color: '#103458' }}>{t('What you will explore')}</h3>
              {learningObjectives.items.length > 0 ? (
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  {learningObjectives.items.map((obj, idx) => <li key={idx}>{obj}</li>)}
                </ul>
              ) : (
                <p style={{ margin: 0 }}>{learningObjectives.text}</p>
              )}
            </div>
          )}

          <div>
            <h3 style={{ margin: '0 0 8px', color: '#103458' }}>{t('Skills you will practice')}</h3>
            {catalog.skills?.length ? (
              <div className="job-detail-pills">
                {catalog.skills.map(skill => (
                  <span key={skill} className="job-detail-pill">{t(skill)}</span>
                ))}
              </div>
            ) : (
              <p className="profile-muted" style={{ margin: 0 }}>{t('Practical role skills aligned with the JD.')}</p>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
