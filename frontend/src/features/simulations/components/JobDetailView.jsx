import { Fragment, useEffect, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Bookmark,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock3,
  DollarSign,
  ExternalLink,
  FileText,
  Globe2,
  Layers,
  LockKeyhole,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { API_BASE_URL, apiRequest } from '../../../shared/api/httpClient.js'
import { localized } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import TaskRichText from './TaskRichText.jsx'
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

function safeWebsiteUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    const url = new URL(value.trim())
    if (url.protocol === 'https:' || url.protocol === 'http:') return url
  } catch {
    return null
  }
  return null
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

const KNOWN_JD_HEADINGS = new Set([
  'about the role',
  'about this role',
  'role overview',
  'job description',
  'job summary',
  'overview',
  'key responsibilities',
  'responsibilities',
  'what you will do',
  "what you'll do",
  'requirements',
  'qualifications',
  'minimum qualifications',
  'preferred qualifications',
  'must have',
  'nice to have',
  'skills & experience',
  'tech stack',
  'benefits',
  'perks & benefits',
  'compensation & benefits',
  'working hours',
  'interview process',
  'mô tả công việc',
  'tổng quan vị trí',
  'trách nhiệm chính',
  'nhiệm vụ chính',
  'yêu cầu công việc',
  'yêu cầu ứng viên',
  'kỹ năng chuyên môn',
  'yêu cầu ưu tiên',
  'điểm cộng',
  'quyền lợi',
  'phúc lợi',
  'quyền lợi & đãi ngộ',
  'công nghệ sử dụng',
  'thời gian làm việc',
  'địa điểm làm việc',
  'quy trình ứng tuyển',
])

function isLikelyHeading(trimmed) {
  if (!trimmed || trimmed.length > 85) return false
  if (/^#{1,4}\s+/.test(trimmed)) return true
  const normalized = trimmed.replace(/:$/, '').trim().toLowerCase()
  if (KNOWN_JD_HEADINGS.has(normalized)) return true
  if (trimmed.endsWith(':') && trimmed.length <= 65 && !/[.;!?]/.test(trimmed.slice(0, -1))) return true
  if (
    trimmed.length >= 4 &&
    trimmed.length <= 55 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-ZÀ-Ỹ]/.test(trimmed) &&
    !/^[0-9\s.,/-]+$/.test(trimmed)
  ) {
    return true
  }
  return false
}

function renderBoldInline(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g)
  if (parts.length === 1) {
    const kvMatch = text.match(/^([A-Za-zÀ-ỹ0-9\s/&+()-]{2,36}):\s+(.+)$/)
    if (kvMatch && !/^https?$/i.test(kvMatch[1])) {
      return (
        <>
          <strong className="jd-inline-strong">{kvMatch[1]}:</strong> {kvMatch[2]}
        </>
      )
    }
    return text
  }
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={idx} className="jd-inline-strong">{part.slice(2, -2)}</strong>
      : <Fragment key={idx}>{part}</Fragment>,
  )
}

function FormattedJobDescription({ value }) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return null
  if (/<\/?(?:p|div|br|ul|ol|li|h[1-6]|pre|code|strong|em|b|i|a|blockquote)\b/i.test(raw)) {
    return <TaskRichText value={raw} className="job-jd-richtext" allowLinks />
  }

  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let listBuffer = null
  let listType = null
  let paragraphBuffer = []

  const flushList = () => {
    if (listBuffer && listBuffer.length) {
      blocks.push({ type: listType, items: listBuffer })
    }
    listBuffer = null
    listType = null
  }

  const flushParagraph = () => {
    if (paragraphBuffer.length) {
      blocks.push({ type: 'p', lines: paragraphBuffer })
      paragraphBuffer = []
    }
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      flushList()
      flushParagraph()
      continue
    }

    const bulletMatch = trimmed.match(/^(?:[-•*+–—✓✔])\s+(.+)$/)
    if (bulletMatch) {
      flushParagraph()
      if (listType !== 'ul') {
        flushList()
        listType = 'ul'
        listBuffer = []
      }
      listBuffer.push(bulletMatch[1].trim())
      continue
    }

    const orderedMatch = trimmed.match(/^(\d{1,2})[.)]\s+(.+)$/)
    if (orderedMatch) {
      flushParagraph()
      if (listType !== 'ol') {
        flushList()
        listType = 'ol'
        listBuffer = []
      }
      listBuffer.push(orderedMatch[2].trim())
      continue
    }

    if (isLikelyHeading(trimmed)) {
      flushList()
      flushParagraph()
      const cleanHeading = trimmed.replace(/^#{1,4}\s+/, '').replace(/:$/, '').trim()
      blocks.push({ type: 'h3', text: cleanHeading })
      continue
    }

    flushList()
    paragraphBuffer.push(trimmed)
  }

  flushList()
  flushParagraph()

  return (
    <div className="job-jd-formatted">
      {blocks.map((block, idx) => {
        if (block.type === 'h3') {
          return <h3 key={idx} className="job-jd-heading">{block.text}</h3>
        }
        if (block.type === 'ul') {
          return (
            <ul key={idx} className="job-jd-list">
              {block.items.map((item, i) => <li key={i}>{renderBoldInline(item)}</li>)}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={idx} className="job-jd-ordered-list">
              {block.items.map((item, i) => <li key={i}>{renderBoldInline(item)}</li>)}
            </ol>
          )
        }
        return (
          <p key={idx} className="job-jd-paragraph">
            {block.lines.map((lineText, lIdx) => (
              <Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderBoldInline(lineText)}
              </Fragment>
            ))}
          </p>
        )
      })}
    </div>
  )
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
  const [companyState, setCompanyState] = useState({ enterpriseId: null, data: null })

  useEffect(() => {
    const enterpriseId = catalog?.enterpriseId
    if (!enterpriseId) return
    let active = true
    apiRequest(`/v2/public/company-profiles/${encodeURIComponent(enterpriseId)}`)
      .then(data => {
        if (active) setCompanyState({ enterpriseId, data })
      })
      .catch(() => {
        if (active) setCompanyState({ enterpriseId, data: null })
      })
    return () => { active = false }
  }, [catalog?.enterpriseId])

  const company = companyState.enterpriseId === catalog?.enterpriseId ? companyState.data : null
  const companyLogoSrc =
    (company?.logo && catalog?.enterpriseId
      ? `${API_BASE_URL}/v2/public/company-profiles/${encodeURIComponent(catalog.enterpriseId)}/media/logo`
      : null) ||
    catalog.media?.companyLogoUrl ||
    company?.experiences?.find(item => item.media?.companyLogoUrl)?.media?.companyLogoUrl ||
    null

  const salaryText = formatSalary(metadata, t)
  const workModeText = formatWorkMode(metadata.workMode, t)
  const workLocation = [workModeText, metadata.location].filter(Boolean).join(' · ')
  const deadlineText = formatDeadline(metadata.applicationDeadline, locale)
  const learningObjectives = readableObjectives(localized(metadata, locale, 'learningObjectives'))
  const practicalTasks = (catalog.taskOutline || []).filter(tk => tk.taskType !== 'SCREENING_QUIZ')
  const practicalCount = practicalTasks.length || 1
  const hasQuiz = (catalog.taskOutline || []).some(tk => tk.taskType === 'SCREENING_QUIZ')
  const restricted = metadata.researchAllowed === false
  const isCvOnly = metadata?.experienceMode === 'CV_ONLY' || catalog?.metadata?.experienceMode === 'CV_ONLY' || catalog?.experienceMode === 'CV_ONLY'
  const jdRawText = metadata.jobDescription || localized(metadata, locale, 'introduction') || localized(metadata, locale, 'summary')
  const leadSummary = localized(metadata, locale, 'summary')
  const companyNameDisplay = company?.name || catalog.enterpriseName || t('JobVibe catalogue')
  const companyWebsite = safeWebsiteUrl(company?.website)

  const primaryCtaLabel = existingEnrollment?.status === 'COMPLETED'
    ? t('View submitted application')
    : existingEnrollment
      ? t('Continue job experience')
      : t('Apply now')

  return (
    <div className="cs-ui job-detail-page">
      <div>
        <Link className="back-link" to="/simulations">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t('Back to jobs')}</span>
        </Link>
      </div>

      <header className="job-detail-hero">
        <div className="job-detail-hero-main">
          <div className="job-detail-company">
            <span className="job-detail-company-logo">
              {companyLogoSrc ? (
                <img src={companyLogoSrc} alt="" />
              ) : (
                <BriefcaseBusiness size={22} aria-hidden="true" />
              )}
            </span>
            <div className="job-detail-company-meta">
              {catalog.enterpriseId && catalog.enterpriseName ? (
                <Link className="job-detail-company-name" to={`/companies/${catalog.enterpriseId}`}>{catalog.enterpriseName}</Link>
              ) : (
                <span className="job-detail-company-name">{companyNameDisplay}</span>
              )}
              <span className="job-detail-eyebrow-line">
                <span className="job-detail-track-badge">{t(catalog.industryCode || 'IT')}</span>
                <span>{localized(metadata, locale, 'careerTrack')}</span>
              </span>
            </div>
          </div>

          <h1>{localized(metadata, locale, 'targetRole') || localized(metadata, locale, 'title')}</h1>

          {leadSummary && leadSummary !== jdRawText && (
            <p className="job-detail-lead">{leadSummary}</p>
          )}

          <div className="job-detail-pills">
            {salaryText && (
              <span className="job-detail-pill job-detail-pill--highlight">
                <DollarSign size={14} aria-hidden="true" />
                <strong>{salaryText}</strong>
              </span>
            )}
            {(metadata.experienceLevel || metadata.difficulty) && (
              <span className="job-detail-pill">
                <Award size={14} aria-hidden="true" />
                <span>{metadata.experienceLevel || t(metadata.difficulty)}</span>
              </span>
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
                <span>{t('Deadline')}: <strong>{deadlineText}</strong></span>
              </span>
            )}
            {!isCvOnly ? (
              <span className="job-detail-pill job-detail-pill--accent">
                <Clock3 size={14} aria-hidden="true" />
                <span>~{metadata.estimatedMinutes} {t('min')}</span>
              </span>
            ) : (
              <span className="job-detail-pill">
                <FileText size={14} aria-hidden="true" />
                <span>{t('CV-only')}</span>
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
          <small className="job-detail-cta-hint">
            {t('Sign in is required to save your progress.')}
          </small>
        </div>
      </header>

      <div className="job-detail-layout">
        <div className="job-detail-main">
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
                {t('Job experience info')} ({metadata.estimatedMinutes} {t('minutes')})
              </button>
            )}
          </div>

          {activeTab === 'jd' ? (
            <section className="job-detail-panel" role="tabpanel" aria-label={t('Job description (JD)')}>
              <div className="job-detail-section-head">
                <h2>{t('Job description (JD)')}</h2>
              </div>

              <FormattedJobDescription value={jdRawText} />

              {catalog.skills?.length > 0 && (
                <div className="job-detail-subcard">
                  <h3>{t('Required & practiced skills')}</h3>
                  <div className="job-detail-pills" style={{ marginTop: 0 }}>
                    {catalog.skills.map(skill => (
                      <span key={skill} className="job-skill-bubble">{t(skill)}</span>
                    ))}
                  </div>
                </div>
              )}

              {!isCvOnly && practicalTasks.length > 0 && (
                <div className="job-detail-subcard">
                  <div className="job-detail-subcard-head">
                    <h3>{t('Job experience task outline')}</h3>
                    <button
                      type="button"
                      className="job-detail-inline-link"
                      onClick={() => setActiveTab('experience')}
                    >
                      {t('View task details')}
                    </button>
                  </div>
                  <div className="job-task-preview-grid">
                    {practicalTasks.map((tk, idx) => (
                      <div key={tk.id || idx} className="job-task-preview-item">
                        <span className="job-task-num">{idx + 1}</span>
                        <div>
                          <strong>{localized(tk, locale, 'title')}</strong>
                          {tk.description && <p>{localized(tk, locale, 'description')}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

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
                <h2 className="job-detail-exp-title">{localized(metadata, locale, 'title')}</h2>
                <p className="job-detail-exp-intro">
                  {localized(metadata, locale, 'introduction') || localized(metadata, locale, 'summary')}
                </p>
              </div>

              <div className="job-detail-pills" style={{ marginTop: 0 }}>
                <span className="job-detail-pill job-detail-pill--accent">
                  <Clock3 size={14} aria-hidden="true" />
                  <span>{t('Estimated duration')}: <strong>{metadata.estimatedMinutes} {t('minutes')}</strong></span>
                </span>
                <span className="job-detail-pill">
                  <Layers size={14} aria-hidden="true" />
                  <span>{t('Structure')}: <strong>{practicalCount} {t('Task')}{hasQuiz ? ` + ${t('Quick Quiz')}` : ''}</strong></span>
                </span>
                {metadata.difficulty && (
                  <span className="job-detail-pill">
                    <Award size={14} aria-hidden="true" />
                    <span>{t('Difficulty')}: <strong>{t(metadata.difficulty)}</strong></span>
                  </span>
                )}
                <span className="job-detail-pill">
                  {restricted ? <LockKeyhole size={14} aria-hidden="true" /> : <BookOpen size={14} aria-hidden="true" />}
                  <span><strong>{restricted ? t('Closed-book') : t('Open-book')}</strong></span>
                </span>
              </div>

              {practicalTasks.length > 0 && (
                <div className="job-detail-subcard">
                  <h3>{t('Included tasks')}</h3>
                  <div className="job-task-preview-grid">
                    {practicalTasks.map((tk, idx) => (
                      <div key={tk.id || idx} className="job-task-preview-item">
                        <span className="job-task-num">{idx + 1}</span>
                        <div>
                          <strong>{localized(tk, locale, 'title')}</strong>
                          {tk.description && <p>{localized(tk, locale, 'description')}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(learningObjectives.items.length > 0 || learningObjectives.text) && (
                <div className="job-detail-subcard">
                  <h3>{t('What you will explore')}</h3>
                  {learningObjectives.items.length > 0 ? (
                    <ul className="job-jd-list">
                      {learningObjectives.items.map((obj, idx) => <li key={idx}>{obj}</li>)}
                    </ul>
                  ) : (
                    <p className="job-jd-paragraph">{learningObjectives.text}</p>
                  )}
                </div>
              )}

              <div>
                <h3 style={{ margin: '0 0 10px', color: '#103458' }}>{t('Skills you will practice')}</h3>
                {catalog.skills?.length ? (
                  <div className="job-detail-pills" style={{ marginTop: 0 }}>
                    {catalog.skills.map(skill => (
                      <span key={skill} className="job-skill-bubble">{t(skill)}</span>
                    ))}
                  </div>
                ) : (
                  <p className="profile-muted" style={{ margin: 0 }}>{t('Practical role skills aligned with the JD.')}</p>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="job-detail-sidebar" aria-label={t('Position and company information')}>
          <section className="job-sidebar-card">
            <h2>{t('Recruitment information')}</h2>
            <dl className="job-spec-list">
              <div className="job-spec-row">
                <span className="job-spec-icon"><BriefcaseBusiness size={16} aria-hidden="true" /></span>
                <div>
                  <dt>{t('Position')}</dt>
                  <dd><strong>{localized(metadata, locale, 'targetRole') || localized(metadata, locale, 'title')}</strong></dd>
                </div>
              </div>
              {localized(metadata, locale, 'careerTrack') && (
                <div className="job-spec-row">
                  <span className="job-spec-icon"><Layers size={16} aria-hidden="true" /></span>
                  <div>
                    <dt>{t('Career track')}</dt>
                    <dd><strong>{localized(metadata, locale, 'careerTrack')}</strong></dd>
                  </div>
                </div>
              )}
              {(metadata.experienceLevel || metadata.difficulty) && (
                <div className="job-spec-row">
                  <span className="job-spec-icon"><Award size={16} aria-hidden="true" /></span>
                  <div>
                    <dt>{t('Experience level')}</dt>
                    <dd><strong>{metadata.experienceLevel || t(metadata.difficulty)}</strong></dd>
                  </div>
                </div>
              )}
              {salaryText && (
                <div className="job-spec-row">
                  <span className="job-spec-icon"><DollarSign size={16} aria-hidden="true" /></span>
                  <div>
                    <dt>{t('Compensation')}</dt>
                    <dd><strong className="job-spec-highlight">{salaryText}</strong></dd>
                  </div>
                </div>
              )}
              {workLocation && (
                <div className="job-spec-row">
                  <span className="job-spec-icon"><MapPin size={16} aria-hidden="true" /></span>
                  <div>
                    <dt>{t('Work location')}</dt>
                    <dd><strong>{workLocation}</strong></dd>
                  </div>
                </div>
              )}
              {deadlineText && (
                <div className="job-spec-row">
                  <span className="job-spec-icon"><CalendarClock size={16} aria-hidden="true" /></span>
                  <div>
                    <dt>{t('Application deadline')}</dt>
                    <dd><strong>{deadlineText}</strong></dd>
                  </div>
                </div>
              )}
              <div className="job-spec-row">
                <span className="job-spec-icon"><CheckCircle2 size={16} aria-hidden="true" /></span>
                <div>
                  <dt>{t('Application flow')}</dt>
                  <dd>
                    <strong>
                      {isCvOnly
                        ? t('CV application only')
                        : `${t('CV + Job Experience')} (${practicalCount} ${t('Task')})`}
                    </strong>
                  </dd>
                </div>
              </div>
            </dl>
          </section>

          <section className="job-sidebar-card">
            <div className="job-company-card-head">
              <span className="job-company-card-logo">
                {companyLogoSrc ? (
                  <img src={companyLogoSrc} alt="" />
                ) : (
                  <Building2 size={20} aria-hidden="true" />
                )}
              </span>
              <div>
                <h2>{`${t('About')} ${companyNameDisplay}`}</h2>
                {company?.experiences?.length > 0 && (
                  <span className="job-company-count-pill">
                    {company.experiences.length} {t('Published experiences')}
                  </span>
                )}
              </div>
            </div>

            {company?.about ? (
              <p className="job-company-about">{company.about}</p>
            ) : (
              <p className="job-company-about job-company-about--muted">
                {t('Verified employer recruiting via JobVibe.')}
              </p>
            )}

            <dl className="job-spec-list">
              <div className="job-spec-row">
                <span className="job-spec-icon"><Building2 size={16} aria-hidden="true" /></span>
                <div>
                  <dt>{t('Industry')}</dt>
                  <dd><strong>{company?.industry ? t(company.industry) : t(catalog.industryCode || 'IT')}</strong></dd>
                </div>
              </div>
              {company?.companySize && (
                <div className="job-spec-row">
                  <span className="job-spec-icon"><Users size={16} aria-hidden="true" /></span>
                  <div>
                    <dt>{t('Company size')}</dt>
                    <dd><strong>{company.companySize}</strong></dd>
                  </div>
                </div>
              )}
              {company?.location && (
                <div className="job-spec-row">
                  <span className="job-spec-icon"><MapPin size={16} aria-hidden="true" /></span>
                  <div>
                    <dt>{t('Headquarters')}</dt>
                    <dd><strong>{company.location}</strong></dd>
                  </div>
                </div>
              )}
              {companyWebsite && (
                <div className="job-spec-row">
                  <span className="job-spec-icon"><Globe2 size={16} aria-hidden="true" /></span>
                  <div>
                    <dt>{t('Website')}</dt>
                    <dd>
                      <a
                        className="job-company-link"
                        href={companyWebsite.href}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span>{companyWebsite.hostname}</span>
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                </div>
              )}
            </dl>

            {catalog.enterpriseId && company && (
              <Link className="cs-button cs-button--secondary job-company-profile-btn" to={`/companies/${catalog.enterpriseId}`}>
                <span>{t('View company page')}</span>
                <ExternalLink size={15} aria-hidden="true" />
              </Link>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
