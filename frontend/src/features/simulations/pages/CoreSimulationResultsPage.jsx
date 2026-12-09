import { useEffect, useState } from 'react'
import { ArrowRight, CheckCircle2, FileCheck2 } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { apiRequest, API_BASE_URL } from '../../../shared/api/httpClient.js'
import { localized } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import RecruitmentConsent from '../../enterprise/RecruitmentConsent.jsx'

export default function CoreSimulationResultsPage() {
  const { t, locale } = useI18n()
  const { slug } = useParams()
  const [search] = useSearchParams()
  const enrollmentId = search.get('enrollment')
  const [state, setState] = useState({ status: 'loading', enrollment: null, scenario: null, results: null })
  const [retry, setRetry] = useState(0)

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
  const completedAtText = completion?.completedAt
    ? new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(completion.completedAt))
    : ''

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
          <header className="core-completion-page__hero" style={{ display: 'grid', gap: 12 }}>
            <CheckCircle2 size={44} color="#15803d" aria-hidden="true" />
            {companyName && <p className="core-eyebrow">{companyName}</p>}
            <h1>
              {isCvOnly
                ? (companyName
                  ? locale === 'vi'
                    ? `Hoàn tất! CV của bạn đã được gửi tới đội ngũ tuyển dụng của ${companyName}`
                    : `Completed! Your CV has been sent to ${companyName}'s recruitment team`
                  : t('Completed! Your CV application has been submitted'))
                : (companyName
                  ? locale === 'vi'
                    ? `Hoàn tất! Hồ sơ và bài trải nghiệm của bạn đã được gửi tới đội ngũ tuyển dụng của ${companyName}`
                    : `Completed! Your application and job experience have been sent to ${companyName}'s recruitment team`
                  : t('Completed! Your application and job experience have been submitted'))}
            </h1>
            <p style={{ margin: 0, color: '#475569' }}>
              {isCvOnly
                ? t('HR will review your CV and get back to you soon.')
                : t('HR will review your CV alongside your work sample and get back to you soon.')}
            </p>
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
                  <p>{localized(enrollment.metadata, locale, 'targetRole') || localized(enrollment.metadata, locale, 'title')}</p>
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

          {completion && (
            <article className="core-results__artifact">
              <h2>{t('Submission summary')}</h2>
              <p>
                {localized(enrollment.metadata, locale, 'targetRole') || localized(enrollment.metadata, locale, 'title')}
                {completedAtText ? ` · ${t('Submitted at')}: ${completedAtText}` : ''}
              </p>
              {completion.certificateCode && (
                <a
                  className="button button--secondary"
                  href={`${API_BASE_URL}/v2/completions/${completion.id}/certificate`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('View participation record')}
                </a>
              )}
            </article>
          )}

          {completion && <RecruitmentConsent key={completion.id} completionId={completion.id} />}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 20 }}>
            <Link className="button" to="/dashboard?tab=applications">
              <span>{t('Track application status')}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link className="button button--secondary" to="/simulations">
              {t('Browse more jobs')}
            </Link>
          </div>
        </>
      )}
    </main>
  )
}
