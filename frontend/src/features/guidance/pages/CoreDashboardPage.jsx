import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Award, ClipboardList, Compass, Layers3, ListChecks, Sparkles } from 'lucide-react'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { command, localized } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import RecruitmentInbox from '../../enterprise/RecruitmentInbox.jsx'
import ProfileStatus from '../../profiles/ProfileStatus.jsx'
import SubmissionSummaryModal from '../../simulations/components/SubmissionSummaryModal.jsx'
import '../../profiles/profiles.css'

function ActivityPanel({ title, icon: Icon, children }) {
  return <section className="profile-panel activity-panel">
    <h2><span className="profile-symbol"><Icon aria-hidden="true" /></span>{title}</h2>
    {children}
  </section>
}

export default function CoreDashboardPage({ embedded = false }) {
  const { t, locale } = useI18n()
  const [data, setData] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const [summaryEnrollmentId, setSummaryEnrollmentId] = useState(null)
  useEffect(() => { let active = true; apiRequest('/v2/guidance/dashboard').then(d => { if (active) setData(d) }).catch(e => { if (active) setError(e.message) }); return () => { active = false } }, [])
  async function plan(event) { event.preventDefault(); setBusy(true); setError(''); const form = new FormData(event.currentTarget); try { await command('/v2/plans/confirm', { expectedActivePlanId: data.activePlan?.id ?? null, expectedRevision: data.activePlan?.revision ?? null, title: form.get('title'), steps: form.get('steps').split('\n').filter(s => s.trim()) }); setData(await apiRequest('/v2/guidance/dashboard')) } catch (e) { setError(e.message) } finally { setBusy(false) } }
  const practiced = data ? [...new Set(data.participation.map(p => p.skillNameSnapshot))] : []
  return <section className={embedded ? 'profile-activity' : 'cs-ui feature-page section-shell profile-page profile-activity'}>
    {!embedded && <h1>{t('Dashboard')}</h1>}{error && <p role="alert" className="profile-error">{t(error)}</p>}
    {!data && !error && <p role="status">{t('Loading your dashboard…')}</p>}
    {data && <>
      <RecruitmentInbox />
      <dl className="activity-metrics">
        <div><dt>{t('Enrollments')}</dt><dd>{data.enrollments.length}</dd></div>
        <div><dt>{t('Assessment results')}</dt><dd>{data.assessments.length}</dd></div>
        <div><dt>{t('Completions')}</dt><dd>{data.completions.length}</dd></div>
      </dl>
      <div className="profile-summary-grid">
        <div className="profile-stack">
          <ActivityPanel title={t('Enrollments')} icon={ListChecks}>
            {data.enrollments.length ? <ul className="activity-list">{data.enrollments.map(e => <li key={e.id}>
              <div className="activity-item-heading">
                <Link to={`/simulations/enrolled/attempt?enrollment=${e.id}`}>{localized(e.metadata, locale, 'title')} <ArrowUpRight aria-hidden="true" /></Link>
                <div className="activity-item-actions">
                  {e.status === 'COMPLETED' && (
                    <Button
                      type="button"
                      variant="quiet"
                      onClick={() => setSummaryEnrollmentId(e.id)}
                    >
                      {t('View submitted work')}
                    </Button>
                  )}
                  <ProfileStatus value={e.status} />
                </div>
              </div>
              <div className="activity-progress-label"><span>{t('Required tasks submitted')}</span><strong>{e.finalRequiredTasks}/{e.requiredTasks}</strong></div>
              <progress aria-label={t('Required tasks submitted')} max={e.requiredTasks || 1} value={e.finalRequiredTasks} />
            </li>)}</ul> : <div className="profile-empty"><p>{t('No experiences started yet.')}</p>
              <Link to="/simulations">{t('Explore simulations')}</Link></div>}
          </ActivityPanel>
          <ActivityPanel title={t('Assessment results')} icon={ClipboardList}>
            {data.assessments.length ? <ul className="activity-list">{data.assessments.map(r => <li key={r.attemptId}>
              <div className="activity-item-heading"><strong>{t(r.assessmentTypeCode)}</strong>
                <span className="profile-muted">{t('Version')} {r.assessmentVersionId}</span></div>
              <ul className="profile-tags">{(r.resultData.dimensions ?? r.resultData.categories ?? []).map(d =>
                <li key={d.code}>{t(d.code)} · {d.raw}/{d.max}</li>)}</ul>
            </li>)}</ul> : <div className="profile-empty"><p>{t('No assessment results yet.')}</p><Link to="/assessment">{t('Career Assessments')}</Link></div>}
          </ActivityPanel>
          <ActivityPanel title={t('Completions')} icon={Award}>
            {data.completions.length ? <ul className="activity-list">{data.completions.map(c => {
              const matchedId = c.enrollmentId || data.enrollments.find(e => e.completionId === c.id)?.id
              return (
                <li key={c.id}>
                  <div className="activity-item-heading">
                    <strong>{c.certificateSnapshot?.scenarioTitle || localized(c.metadata, locale, 'title') || ''}</strong>
                    <div className="activity-item-actions">
                      <time dateTime={c.completedAt}>{new Date(c.completedAt).toLocaleDateString(locale)}</time>
                      {matchedId && (
                        <Button
                          type="button"
                          variant="quiet"
                          onClick={() => setSummaryEnrollmentId(matchedId)}
                        >
                          {t('View submitted work')}
                        </Button>
                      )}
                    </div>
                  </div>
                  {c.resumeSnippetText && <p>{c.resumeSnippetText}</p>}
                </li>
              )
            })}</ul> : <p className="profile-empty">{t('No completed experiences yet.')}</p>}
          </ActivityPanel>
          {data.legacyEvaluations.length > 0 && <ActivityPanel title={t('Legacy evaluations (historical scores)')} icon={Layers3}>
            <ul className="activity-list">{data.legacyEvaluations.map(({ data: e }) =>
              <li key={e.attemptId}><strong>{e.title}</strong><p>{e.score}/100 · {t('Content version unknown')}</p></li>)}</ul>
          </ActivityPanel>}
        </div>
        <aside className="profile-stack">
          <ActivityPanel title={t('Practiced skills')} icon={Sparkles}>
            {practiced.length ? <ul className="profile-tags">{practiced.map(skill => <li key={skill}>{skill}</li>)}</ul> :
              <p className="profile-empty">{t('Skills will appear after you complete tasks that practice them.')}</p>}
          </ActivityPanel>
          <ActivityPanel title={t('Exploration plan')} icon={Compass}>
            {data.activePlan && <><strong>{data.activePlan.title}</strong><ol className="activity-plan-steps">{data.activePlan.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></>}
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
    </>}
    {summaryEnrollmentId && (
      <SubmissionSummaryModal
        enrollmentId={summaryEnrollmentId}
        onClose={() => setSummaryEnrollmentId(null)}
      />
    )}
  </section>
}
