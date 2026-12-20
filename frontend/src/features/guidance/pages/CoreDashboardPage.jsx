import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Compass,
  FileCheck2,
  Layers3,
  ListChecks,
  Sparkles,
} from 'lucide-react'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { command, localized } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import StatusStateView from '../../../shared/ui/StatusStateView.jsx'
import RecruitmentInbox from '../../enterprise/RecruitmentInbox.jsx'
import ProfileStatus from '../../profiles/ProfileStatus.jsx'
import CompanyAvatar from '../../simulations/components/CompanyAvatar.jsx'
import SubmissionSummaryModal from '../../simulations/components/SubmissionSummaryModal.jsx'
import { getQuizActivitySummary } from '../../assessment/data/quizInterpretations.js'
import '../../profiles/profiles.css'

const EXPERIENCE_PAGE_SIZE = 5
const ASSESSMENT_PAGE_SIZE = 3

function ActivityPanel({ title, icon: Icon, children, headerExtra = null }) {
  return (
    <section className="profile-panel activity-panel">
      <div className="activity-panel-head">
        <h2>
          <span className="profile-symbol"><Icon aria-hidden="true" /></span>
          <span>{title}</span>
        </h2>
        {headerExtra}
      </div>
      {children}
    </section>
  )
}

function PaginationBar({ page, totalPages, onPageChange, t }) {
  if (totalPages <= 1) return null
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1)
  return (
    <nav className="activity-pagination" aria-label={t('Pagination')}>
      <button
        type="button"
        className="activity-page-btn"
        disabled={page <= 1}
        aria-label={t('Previous page')}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronLeft size={15} aria-hidden="true" />
      </button>
      {totalPages > 2 ? (
        <div className="activity-page-numbers">
          {pages.map(num => (
            <button
              key={num}
              type="button"
              className={`activity-page-btn${num === page ? ' is-active' : ''}`}
              aria-current={num === page ? 'page' : undefined}
              onClick={() => onPageChange(num)}
            >
              {num}
            </button>
          ))}
        </div>
      ) : (
        <span className="activity-page-counter">{page} / {totalPages}</span>
      )}
      <button
        type="button"
        className="activity-page-btn"
        disabled={page >= totalPages}
        aria-label={t('Next page')}
        onClick={() => onPageChange(page + 1)}
      >
        <ChevronRight size={15} aria-hidden="true" />
      </button>
    </nav>
  )
}

function formatDateTime(value, locale) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export default function CoreDashboardPage({ embedded = false }) {
  const { t, locale } = useI18n()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const [summaryEnrollmentId, setSummaryEnrollmentId] = useState(null)
  const [experiencePage, setExperiencePage] = useState(1)
  const [assessmentPage, setAssessmentPage] = useState(1)

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest('/v2/guidance/dashboard'),
      apiRequest('/v2/me/activity?limit=100').catch(() => null),
    ])
      .then(([dashboard, activityOverview]) => {
        if (!active) return
        const activityItems = Array.isArray(activityOverview?.items) ? activityOverview.items : []
        setData({ ...dashboard, activityItems })
        setError('')
      })
      .catch(e => {
        if (active) setError(e.message || 'Your activity could not be loaded.')
      })
    return () => { active = false }
  }, [retry])

  async function plan(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    try {
      await command('/v2/plans/confirm', {
        expectedActivePlanId: data.activePlan?.id ?? null,
        expectedRevision: data.activePlan?.revision ?? null,
        title: form.get('title'),
        steps: form.get('steps').split('\n').filter(s => s.trim()),
      })
      const refreshed = await apiRequest('/v2/guidance/dashboard')
      setData(current => ({ ...refreshed, activityItems: current?.activityItems ?? [] }))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const mergedExperiences = useMemo(() => {
    if (!data) return []
    const enrollments = Array.isArray(data.enrollments) ? data.enrollments : []
    const completions = Array.isArray(data.completions) ? data.completions : []
    const activityMap = new Map((data.activityItems ?? []).map(item => [String(item.enrollmentId), item]))
    const completionByEnrollment = new Map()
    const completionById = new Map()
    for (const c of completions) {
      if (c.enrollmentId) completionByEnrollment.set(String(c.enrollmentId), c)
      if (c.id) completionById.set(String(c.id), c)
    }

    const usedCompletions = new Set()
    const rows = enrollments.map(e => {
      const idStr = String(e.id)
      const comp = completionByEnrollment.get(idStr) ?? (e.completionId ? completionById.get(String(e.completionId)) : null)
      if (comp?.id) usedCompletions.add(String(comp.id))
      const extra = activityMap.get(idStr)
      const slug = e.scenarioSlug || extra?.slug || e.metadata?.slug || ''
      const title =
        comp?.certificateSnapshot?.scenarioTitle ||
        extra?.title ||
        localized(e.metadata, locale, 'targetRole') ||
        localized(e.metadata, locale, 'title') ||
        ''
      const companyName =
        e.enterpriseName ||
        comp?.certificateSnapshot?.enterpriseName ||
        extra?.company ||
        ''
      const logoUrl = e.enterpriseLogoUrl || ''
      const experienceMode = e.metadata?.experienceMode || extra?.experienceMode || ''
      const completed = e.status === 'COMPLETED' || Boolean(comp)
      const timestamp = comp?.completedAt || e.completedAt || extra?.completedAt || e.startedAt || e.enrolledAt || extra?.enrolledAt || ''
      const targetUrl = slug
        ? (completed ? `/simulations/${encodeURIComponent(slug)}` : `/simulations/${encodeURIComponent(slug)}/attempt?enrollment=${encodeURIComponent(e.id)}`)
        : `/simulations/enrolled/attempt?enrollment=${encodeURIComponent(e.id)}`

      return {
        key: idStr,
        enrollmentId: e.id,
        title,
        companyName,
        logoUrl,
        slug,
        targetUrl,
        status: completed ? 'COMPLETED' : e.status,
        completed,
        experienceMode,
        requiredTasks: Number(e.requiredTasks ?? 0),
        finalRequiredTasks: Number(e.finalRequiredTasks ?? 0),
        attemptNumber: Number(e.attemptNumber ?? extra?.attemptNumber ?? 1),
        timestamp,
        sortMs: timestamp ? Date.parse(timestamp) || 0 : 0,
      }
    })

    for (const c of completions) {
      if (usedCompletions.has(String(c.id))) continue
      const title = c.certificateSnapshot?.scenarioTitle || localized(c.metadata, locale, 'title') || ''
      const companyName = c.certificateSnapshot?.enterpriseName || ''
      const timestamp = c.completedAt || ''
      rows.push({
        key: `comp-${c.id}`,
        enrollmentId: c.enrollmentId ?? null,
        title,
        companyName,
        logoUrl: '',
        slug: '',
        targetUrl: c.enrollmentId ? `/simulations/enrolled/attempt?enrollment=${encodeURIComponent(c.enrollmentId)}` : '/simulations',
        status: 'COMPLETED',
        completed: true,
        experienceMode: '',
        requiredTasks: 0,
        finalRequiredTasks: 0,
        attemptNumber: 1,
        timestamp,
        sortMs: timestamp ? Date.parse(timestamp) || 0 : 0,
      })
    }

    return rows.sort((a, b) => b.sortMs - a.sortMs)
  }, [data, locale])

  const dedupedAssessments = useMemo(() => {
    const raw = Array.isArray(data?.assessments) ? data.assessments : []
    const sorted = [...raw].sort((a, b) => {
      const aTime = a.calculatedAt ? Date.parse(a.calculatedAt) || 0 : 0
      const bTime = b.calculatedAt ? Date.parse(b.calculatedAt) || 0 : 0
      return bTime - aTime
    })
    const seenTypes = new Set()
    const latest = []
    for (const item of sorted) {
      const typeKey = item.assessmentTypeCode || item.attemptId
      if (seenTypes.has(typeKey)) continue
      seenTypes.add(typeKey)
      latest.push(item)
    }
    return latest
  }, [data])

  const topSkills = useMemo(() => {
    const counts = new Map()
    for (const item of data?.participation ?? []) {
      const label = String(item?.skillNameSnapshot || '').trim()
      if (!label) continue
      counts.set(label, (counts.get(label) ?? 0) + 1)
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], locale))
      .slice(0, 10)
  }, [data, locale])

  const expPages = Math.max(1, Math.ceil(mergedExperiences.length / EXPERIENCE_PAGE_SIZE))
  const currentExpPage = Math.min(experiencePage, expPages)
  const visibleExperiences = mergedExperiences.slice(
    (currentExpPage - 1) * EXPERIENCE_PAGE_SIZE,
    currentExpPage * EXPERIENCE_PAGE_SIZE,
  )

  const quizPages = Math.max(1, Math.ceil(dedupedAssessments.length / ASSESSMENT_PAGE_SIZE))
  const currentQuizPage = Math.min(assessmentPage, quizPages)
  const visibleAssessments = dedupedAssessments.slice(
    (currentQuizPage - 1) * ASSESSMENT_PAGE_SIZE,
    currentQuizPage * ASSESSMENT_PAGE_SIZE,
  )

  return (
    <section className={embedded ? 'cs-ui profile-activity' : 'cs-ui feature-page section-shell profile-page profile-activity'}>
      {!embedded && <h1>{t('Dashboard')}</h1>}

      {error && (
        <StatusStateView
          variant="error"
          compact
          headingLevel={2}
          title={t('Unable to load activity')}
          description={t(error)}
          primaryAction={{ label: t('Try again'), onClick: () => { setError(''); setRetry(n => n + 1) } }}
        />
      )}

      {!data && !error && <p role="status">{t('Loading your dashboard…')}</p>}

      {data && (
        <div className="profile-summary-grid activity-grid">
          <div className="profile-stack">
            <ActivityPanel
              title={t('Jobs & applications')}
              icon={ListChecks}
              headerExtra={mergedExperiences.length > 0 && (
                <span className="cs-caption">{mergedExperiences.length}</span>
              )}
            >
              {visibleExperiences.length ? (
                <>
                  <ul className="activity-list activity-experience-list">
                    {visibleExperiences.map(item => (
                      <li key={item.key} className="activity-experience-row">
                        <div className="activity-experience-avatar">
                          <CompanyAvatar name={item.companyName || item.title} logoUrl={item.logoUrl} size="sm" />
                        </div>
                        <div className="activity-experience-body">
                          <div className="activity-item-heading">
                            <Link className="activity-job-title-link" to={item.targetUrl}>
                              {item.title || t('Job Experience')}
                            </Link>
                            <ProfileStatus value={item.status} />
                          </div>
                          {item.companyName && (
                            <p className="activity-company-name">{item.companyName}</p>
                          )}
                          <div className="activity-experience-meta">
                            {item.timestamp && (
                              <time dateTime={item.timestamp}>{formatDateTime(item.timestamp, locale)}</time>
                            )}
                            <span className="activity-task-chip">
                              {item.experienceMode === 'CV_ONLY'
                                ? t('CV only')
                                : `${item.finalRequiredTasks}/${item.requiredTasks} ${t('tasks')}`}
                            </span>
                            {item.attemptNumber > 1 && (
                              <span className="activity-task-chip">#{item.attemptNumber}</span>
                            )}
                          </div>
                        </div>
                        <div className="activity-experience-action">
                          {item.completed && item.enrollmentId && (
                            <Button
                              type="button"
                              variant="secondary"
                              icon={<FileCheck2 size={15} />}
                              onClick={() => setSummaryEnrollmentId(item.enrollmentId)}
                            >
                              {t('View submitted work')}
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                  <PaginationBar
                    page={currentExpPage}
                    totalPages={expPages}
                    onPageChange={setExperiencePage}
                    t={t}
                  />
                </>
              ) : (
                <div className="profile-empty">
                  <p>{t('No experiences started yet.')}</p>
                  <Link to="/simulations">{t('Explore simulations')}</Link>
                </div>
              )}
            </ActivityPanel>

            <ActivityPanel
              title={t('Assessment results')}
              icon={ClipboardList}
              headerExtra={dedupedAssessments.length > 0 && (
                <span className="cs-caption">{dedupedAssessments.length}</span>
              )}
            >
              {visibleAssessments.length ? (
                <>
                  <ul className="activity-list activity-assessment-list">
                    {visibleAssessments.map(r => {
                      const summary = getQuizActivitySummary(r, locale)
                      return (
                        <li key={r.attemptId} className="activity-assessment-item">
                          <div className="activity-item-heading">
                            <Link
                              className="activity-job-title-link"
                              to={`/assessment?attempt=${encodeURIComponent(r.attemptId)}`}
                            >
                              {summary.quizTitle || t(r.assessmentTypeCode)}
                            </Link>
                            {r.calculatedAt && (
                              <time className="profile-muted activity-time-label" dateTime={r.calculatedAt}>
                                {formatDateTime(r.calculatedAt, locale)}
                              </time>
                            )}
                          </div>
                          <div className="activity-assessment-conclusion">
                            {summary.badgeLabel && (
                              <span className="activity-conclusion-badge">{summary.badgeLabel}</span>
                            )}
                            <strong>{summary.headline}</strong>
                            <p>{summary.summaryLine}</p>
                            {summary.rolesText && (
                              <p className="activity-assessment-roles">{summary.rolesText}</p>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                  <PaginationBar
                    page={currentQuizPage}
                    totalPages={quizPages}
                    onPageChange={setAssessmentPage}
                    t={t}
                  />
                </>
              ) : (
                <div className="profile-empty">
                  <p>{t('No assessment results yet.')}</p>
                  <Link to="/assessment">{t('Career Assessments')}</Link>
                </div>
              )}
            </ActivityPanel>

            {data.legacyEvaluations?.length > 0 && (
              <ActivityPanel title={t('Legacy evaluations (historical scores)')} icon={Layers3}>
                <ul className="activity-list">
                  {data.legacyEvaluations.map(({ data: e }) => (
                    <li key={e.attemptId}>
                      <strong>{e.title}</strong>
                      <p>{e.score}/100 · {t('Content version unknown')}</p>
                    </li>
                  ))}
                </ul>
              </ActivityPanel>
            )}
          </div>

          <aside className="profile-stack">
            <section className="profile-panel activity-kpi-card" aria-label={t('Activity overview')}>
              <dl className="activity-kpi-row">
                <div>
                  <dt>{t('Enrollments')}</dt>
                  <dd>{data.enrollments.length}</dd>
                </div>
                <div>
                  <dt>{t('Completions')}</dt>
                  <dd>{data.completions.length}</dd>
                </div>
                <div>
                  <dt>{t('Quizzes completed')}</dt>
                  <dd>{dedupedAssessments.length}</dd>
                </div>
              </dl>
            </section>

            <ActivityPanel title={t('Practiced skills')} icon={Sparkles}>
              {topSkills.length ? (
                <ul className="profile-tags activity-skill-chips">
                  {topSkills.map(([skill, count]) => (
                    <li key={skill}>
                      <span>{skill}</span>
                      {count > 1 && <span className="activity-skill-count">×{count}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="profile-empty">{t('Skills will appear after you complete tasks that practice them.')}</p>
              )}
            </ActivityPanel>

            <RecruitmentInbox variant="compact" />

            <ActivityPanel title={t('Exploration plan')} icon={Compass}>
              {data.activePlan && (
                <>
                  <strong>{data.activePlan.title}</strong>
                  <ol className="activity-plan-steps">
                    {data.activePlan.steps.map((s, i) => <li key={i}>{s}</li>)}
                  </ol>
                </>
              )}
              <details className="profile-details">
                <summary>{t(data.activePlan ? 'Create a new plan' : 'Create an exploration plan')}</summary>
                <form className="profile-form" onSubmit={plan}>
                  <label className="cs-field">{t('Plan title')}<input name="title" required maxLength={120} /></label>
                  <label className="cs-field">{t('One to five steps, one per line')}<textarea rows={4} name="steps" required /></label>
                  <Button variant="primary" type="submit" busy={busy}>{t('Confirm and save plan')}</Button>
                </form>
              </details>
            </ActivityPanel>
          </aside>
        </div>
      )}

      {summaryEnrollmentId && (
        <SubmissionSummaryModal
          enrollmentId={summaryEnrollmentId}
          onClose={() => setSummaryEnrollmentId(null)}
        />
      )}
    </section>
  )
}
