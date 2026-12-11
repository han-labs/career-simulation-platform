import { useEffect, useState } from 'react'
import { ArrowRight, CheckCircle2, FileCheck2 } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { localized } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import RecruitmentConsent from '../../enterprise/RecruitmentConsent.jsx'
import SubmissionSummaryModal from '../components/SubmissionSummaryModal.jsx'

export default function CoreSimulationResultsPage() {
  const { t, locale } = useI18n()
  const { slug } = useParams()
  const [search] = useSearchParams()
  const enrollmentId = search.get('enrollment')
  const [state, setState] = useState({ status: 'loading', enrollment: null, scenario: null, results: null })
  const [retry, setRetry] = useState(0)
  const [summaryOpen, setSummaryOpen] = useState(false)

  useEffect(() => {
    let active = true
    if (!enrollmentId) return () => { active = false }
    Promise.all([
      apiRequest('/v2/me'),
      apiRequest(`/v2/enrollments/${enrollmentId}`),
      apiRequest(`/v2/enrollments/${enrollmentId}/results`),
      // Dashboard's "enrolled" alias identifies an owned enrollment, not a public slug.
      slug === 'enrolled' ? Promise.resolve(null) : apiRequest(`/v2/scenarios/${encodeURIComponent(slug)}`),
    ]).then(([, enrollment, results, scenario]) => {
      if (active) setState({ status: 'ready', enrollment, results, scenario })
    }).catch(error => {
      if (active) setState({ status: [401, 403, 404].includes(error.status) ? 'denied' : 'error', enrollment: null, scenario: null, results: null })
    })
    return () => { active = false }
  }, [enrollmentId, slug, retry])

  const { enrollment, scenario, results } = state
  const status = enrollmentId ? state.status : 'error'
  const completion = results?.completion
  const isCvOnly = enrollment?.metadata?.experienceMode === 'CV_ONLY'
  const showSkillsSection = !isCvOnly && Boolean(results?.practicedSkills?.length || results?.tasks?.length)
  const companyName = scenario?.enterpriseName || ''
  const jobTitle = localized(enrollment?.metadata, locale, 'targetRole') || localized(enrollment?.metadata, locale, 'title') || ''
  const attemptNumber = enrollment?.attemptNumber || 1
  const completedAtText = completion?.completedAt
    ? new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(completion.completedAt))
    : ''

  const subtitleText = (() => {
    if (companyName && jobTitle) {
      if (isCvOnly) {
        return locale === 'vi'
          ? `Hồ sơ và CV của bạn đã được gửi tới ${companyName} cho vị trí ${jobTitle}.`
          : `Your CV has been sent to ${companyName} for ${jobTitle}.`
      }
      return locale === 'vi'
        ? `Hồ sơ, CV và bài Khám phá công việc của bạn đã được gửi tới ${companyName} cho vị trí ${jobTitle}.`
        : `Your CV and Job Explore submission have been sent to ${companyName} for ${jobTitle}.`
    }
    return isCvOnly
      ? t('HR will review your CV and get back to you soon.')
      : t('HR will review your CV alongside your work sample and get back to you soon.')
  })()

  return (
    <main className="feature-page section-shell core-flow core-completion-page">
      <Link className="back-link" to="/simulations">{t('Browse more jobs')}</Link>

      {status === 'loading' && <p role="status">{t('Loading completion status…')}</p>}

      {status === 'error' && (
        <>
          <p role="alert">{t('Completion details could not be loaded. Please try again.')}</p>
          {enrollmentId && (
            <button
              className="button button--secondary"
              type="button"
              onClick={() => {
                setState({ status: 'loading', enrollment: null, scenario: null, results: null })
                setRetry(value => value + 1)
              }}
            >
              {t('Retry results')}
            </button>
          )}
        </>
      )}

      {status === 'denied' && (
        <>
          <p role="alert">{t('You do not have permission to view this completion record.')}</p>
          <Link to="/dashboard">{t('Return to my job experience history')}</Link>
        </>
      )}

      {status === 'ready' && (
        <>
          <header className="core-completion-hero-v6">
            <div className="core-completion-hero-top">
              <span className="core-completion-check-badge" aria-hidden="true">
                <CheckCircle2 size={28} />
              </span>
              {companyName && <p className="core-eyebrow">{companyName}</p>}
            </div>
            <h1>
              {isCvOnly ? t('CV application submitted!') : t('Application submitted!')}
            </h1>
            <p className="core-completion-subtitle">{subtitleText}</p>
            <div className="core-completion-meta-pills">
              {completedAtText && (
                <span className="core-completion-meta-pill">
                  {t('Submitted at')}: {completedAtText}
                </span>
              )}
              <span className="core-completion-meta-pill">
                {t('Attempt')} #{attemptNumber}
              </span>
            </div>
          </header>

          {showSkillsSection && (
            <section className="core-results" aria-labelledby="practiced-skills-title">
              <h2 id="practiced-skills-title">{t('Skills you practiced & demonstrated')}</h2>
              <div className="core-results__skills" style={{ marginTop: 10 }}>
                {results.practicedSkills?.length ? (
                  <ul>
                    {results.practicedSkills.map(skill => <li key={skill}>{t(skill)}</li>)}
                  </ul>
                ) : (
                  <p>{jobTitle}</p>
                )}
              </div>

              <div className="core-results__grid" style={{ marginTop: 16 }}>
                {results.tasks?.map(result => {
                  const task = enrollment.tasks?.find(item => item.id === result.taskId)
                  return (
                    <article key={result.taskId}>
                      <FileCheck2 aria-hidden="true" />
                      <div>
                        <h3>{task?.taskType === 'SCREENING_QUIZ' ? t('Quick quiz for HR') : localized(task, locale, 'title')}</h3>
                        <p>{t(result.status === 'FINAL' ? 'Submitted' : result.status === 'DRAFT' ? 'Draft' : 'Not started')}</p>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )}

          {(completion || enrollment?.status === 'COMPLETED') && (
            <article className="core-results__artifact core-completion-summary-card">
              <div>
                <h2>{t('Submission summary')}</h2>
                <p>
                  {jobTitle}
                  {completedAtText ? ` · ${t('Submitted at')}: ${completedAtText}` : ''}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                icon={<FileCheck2 size={16} />}
                onClick={() => setSummaryOpen(true)}
              >
                {t('View submitted work')}
              </Button>
            </article>
          )}

          <div className="core-completion-ctas">
            <Link className="button" to="/dashboard?tab=applications">
              <span>{t('Track application status')}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button--secondary" to="/dashboard?tab=activity">
              {t('View in Activity')}
            </Link>
            <Link className="button button--secondary" to="/simulations">
              {t('Browse more jobs')}
            </Link>
          </div>

          {(completion?.id) && (
            <details className="core-sharing-disclosure">
              <summary>{t('Manage data sharing preferences')}</summary>
              <div className="core-sharing-disclosure-body">
                <p className="cs-caption">
                  {t('By submitting your application, you authorized the employer to review your submission. Expand below only if you need to adjust individual permissions.')}
                </p>
                <RecruitmentConsent key={completion.id} completionId={completion.id} />
              </div>
            </details>
          )}

          {summaryOpen && (
            <SubmissionSummaryModal
              enrollmentId={enrollmentId}
              onClose={() => setSummaryOpen(false)}
            />
          )}
        </>
      )}
    </main>
  )
}
