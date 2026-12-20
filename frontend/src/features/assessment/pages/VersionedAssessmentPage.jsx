import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Compass, Heart, Lightbulb, Layers, ArrowRight, History, RefreshCw, Sparkles, Clock3, CheckCircle2, Target } from 'lucide-react'
import { useState } from 'react'
import { localized } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import { useVersionedAssessment } from '../hooks/useVersionedAssessment.js'
import { useAssessmentScroll } from '../hooks/useAssessmentScroll.js'
import AuthPromptDialog from '../../../shared/ui/AuthPromptDialog.jsx'
import Dialog from '../../../shared/ui/Dialog.jsx'
import Button from '../../../shared/ui/Button.jsx'
import AssessmentForm from '../components/AssessmentForm.jsx'
import AssessmentResult from '../components/AssessmentResult.jsx'
import ProfileAssessmentResult from '../components/ProfileAssessmentResult.jsx'
import { assessmentInstructions, assessmentTitle } from '../data/assessmentInstructions.js'
import { getQuizActivitySummary } from '../data/quizInterpretations.js'
import '../assessment.css'

function formatHistorySummary(row, locale) {
  if (!row?.resultSummary) return ''
  if (typeof row.resultSummary === 'string') return row.resultSummary
  if (typeof row.resultSummary === 'object') {
    const summary = getQuizActivitySummary(
      { assessmentTypeCode: row.assessmentTypeCode, resultData: row.resultSummary },
      locale,
    )
    return summary?.headline || ''
  }
  return ''
}

const quizCards = {
  RIASEC: [Compass, 'See which of six work styles draws you in, then explore roles that put those interests to use.', '~5 min · 6 dimensions'],
  INTERESTS: [Heart, 'Do you enjoy analysing, creating, collaborating, or organising? See which activities you want more of.', '~4 min · Activity fit'],
  ABILITIES: [Lightbulb, 'Map the skills you feel confident using today and choose one to practise next.', '~4 min · Skill confidence'],
  WORK_ACTIVITIES: [Layers, 'People, information, or hands-on work? Find out which tasks you would choose on a typical workday.', '~3 min · Daily focus'],
}

export default function VersionedAssessmentPage() {
  const { assessmentType } = useParams()
  return <AssessmentWorkflow key={assessmentType ?? ''} assessmentType={assessmentType} />
}

function AssessmentWorkflow({ assessmentType }) {
  const { t, locale } = useI18n()
  const [historyType, setHistoryType] = useState(null)
  const [authDialog, setAuthDialog] = useState(null)
  const [query, setQuery] = useSearchParams()
  const requestedId = query.get('attempt')
  const quiz = useVersionedAssessment(assessmentType, requestedId)
  const { attempt, answers, result, busy } = quiz
  const type = quiz.types.find(row => row.activeVersionId === (attempt?.assessmentVersionId ?? quiz.selected))
  const code = result?.assessmentTypeCode ?? quiz.history.find(row => row.id === attempt?.id)?.assessmentTypeCode ?? type?.code
  const instructions = assessmentInstructions(code)
  const history = quiz.history.filter(row => row.assessmentTypeCode === historyType?.code)
  const pendingView = quiz.canTakeAssessment && requestedId && requestedId !== attempt?.id
  const typeHistory = quiz.history
    .filter(row => row.assessmentTypeCode === code && row.status === 'SUBMITTED')
    .sort((a, b) => Date.parse(b.submittedAt ?? b.startedAt ?? 0) - Date.parse(a.submittedAt ?? a.startedAt ?? 0))
  const latestSubmittedId = typeHistory[0]?.id ?? typeHistory[0]?.attemptId ?? null
  const isViewingPast = Boolean(result && latestSubmittedId && String(result.attemptId) !== String(latestSubmittedId))
  const view = quiz.loading || pendingView ? 'loading' : result ? `result:${result.attemptId}` : attempt ? `questions:${attempt.id}:${attempt.status}` : 'selection'
  const heading = useAssessmentScroll(view)
  const projected = result?.resultData.dimensions && {
    attemptId: result.attemptId,
    scores: result.resultData.dimensions.map(d => ({ dimension: d.code, score: d.raw, min: d.min, max: d.max })),
    topDimensions: result.resultData.topDimensions,
  }
  function showAttempt(id) {
    setHistoryType(null)
    const next = new URLSearchParams(query)
    next.set('attempt', id)
    setQuery(next)
  }
  async function start(version, draftId) {
    if (!quiz.canTakeAssessment) {
      setAuthDialog(quiz.isAuthenticated
        ? {
            title: t('Sign in as a candidate'),
            description: t('Career quizzes save results to candidate profiles. Sign in with a candidate account to take this quiz or review saved attempts.'),
          }
        : {
            title: t('Sign in to take Career Quizzes'),
            description: t('Sign in or create a free candidate account to start this career quiz and save your personalized results.'),
          })
      return
    }
    if (draftId) { showAttempt(draftId); return }
    quiz.setSelected(version)
    const id = await quiz.start(version)
    if (id) showAttempt(id)
  }
  function openHistory(row, title) {
    if (!quiz.canTakeAssessment) {
      setAuthDialog(quiz.isAuthenticated
        ? {
            title: t('Sign in as a candidate'),
            description: t('Career quizzes save results to candidate profiles. Sign in with a candidate account to take this quiz or review saved attempts.'),
          }
        : {
            title: t('Sign in to view your quiz history'),
            description: t('Sign in or create a free candidate account to access your saved drafts and past quiz results.'),
          })
      return
    }
    setHistoryType({ code: row.code, title })
  }
  function selection(retake = false) {
    setHistoryType(null)
    quiz.selection(retake)
    const next = new URLSearchParams(query)
    next.delete('attempt')
    setQuery(next)
  }
  return (
    <div className="assessment-page-shell">
      {!attempt && (
        <section className="assessment-hero-band" aria-labelledby="assessment-hero-title">
          <div className="assessment-hero-inner">
            <span className="assessment-hero-badge">
              <Sparkles size={14} aria-hidden="true" />
              <span>{t('Optional self-discovery')}</span>
            </span>
            <h1 id="assessment-hero-title" ref={heading} tabIndex={-1}>{t('Career quizzes')}</h1>
            <p className="assessment-hero-subtitle">
              {t('Understand your strengths and work preferences in 3–5 minutes to discover fitting IT paths and Job Explore tasks.')}
            </p>
            <div className="assessment-hero-points">
              <span><Clock3 size={15} aria-hidden="true" />{t('Free · 3–5 min')}</span>
              <span><Target size={15} aria-hidden="true" />{t('IT direction suggestions')}</span>
              <span><CheckCircle2 size={15} aria-hidden="true" />{t('Saved to profile')}</span>
            </div>
            {quiz.ready && !quiz.isAuthenticated && (
              <p className="assessment-guest-hint">
                {t('Browse quiz details freely below — sign in when you are ready to start or view saved results.')}
              </p>
            )}
          </div>
        </section>
      )}

      <section className="feature-page section-shell assessment-workflow browse-page cs-ui" aria-busy={quiz.loading || busy}>
        {attempt && (
          <header className="assessment-workflow__header browse-heading">
            <h1 ref={heading} tabIndex={-1}>{t(assessmentTitle(code))}</h1>
          </header>
        )}
        {quiz.error && <p className="assessment-api-error" role="alert">{t(quiz.error)}</p>}
        {quiz.storageError && <p role="alert">{t(quiz.storageError)}</p>}
        {quiz.notice && <p className="assessment-workflow__notice" role="status">{t(quiz.notice)}</p>}
        {query.has('demo') && <p role="status">{t('Quick demo profiles belong to the legacy quizzes. Published version questions require your own reviewed answers.')}</p>}
        {quiz.loading || pendingView ? quiz.error && pendingView ? (
          <div className="assessment-workflow__actions">
            <button disabled={busy} onClick={() => quiz.open(requestedId)}>{t('Try again')}</button>
            <button disabled={busy} onClick={() => selection()}>{t('Back to assessment selection')}</button>
          </div>
        ) : <p role="status">{t('Loading assessments…')}</p> : (
          <>
            {quiz.error && !attempt && (
              <button type="button" disabled={busy} onClick={requestedId ? () => quiz.open(requestedId) : quiz.initialize}>
                {t('Try again')}
              </button>
            )}
            {quiz.ready && (
              <>
                {!attempt && (
                  <>
                    <div className="assessment-choice-grid assessment-library" aria-label={t('Career quizzes')}>
                      {quiz.types.map(row => {
                        const guide = assessmentInstructions(row.code)
                        const [Icon, description, quickMeta] = quizCards[row.code] ?? [Compass, guide.description, '~4 min']
                        const title = assessmentTitle(row.code, row.name)
                        const draft = quiz.history.find(entry => entry.assessmentTypeCode === row.code && entry.status === 'IN_PROGRESS')
                        return (
                          <article key={row.id} className="assessment-choice-card assessment-choice-card--available" data-quiz={row.code}>
                            <header className="quiz-card-heading">
                              <span className="assessment-choice-card__icon"><Icon size={21} aria-hidden="true" /></span>
                              <div className="quiz-card-heading-copy">
                                <h2>{t(title)}</h2>
                                <span className="quiz-card-meta-line">{t(quickMeta)}</span>
                              </div>
                            </header>
                            <p className="quiz-card-pitch">{t(description)}</p>
                            <p className="quiz-card-guide"><strong>{t('How to answer')}</strong> {t(guide.description)}</p>
                            <div className="quiz-card-actions">
                              <Button
                                variant="primary"
                                icon={<ArrowRight size={17} />}
                                disabled={busy || !row.activeVersionId}
                                aria-label={t(draft ? 'Resume quiz' : 'Start quiz') + ' · ' + t(title)}
                                onClick={() => start(row.activeVersionId, draft?.id)}
                              >
                                {t(draft ? 'Resume quiz' : 'Start quiz')}
                              </Button>
                              <Button
                                icon={<History size={16} />}
                                aria-haspopup="dialog"
                                disabled={busy}
                                aria-label={t('Quiz history') + ' · ' + t(title)}
                                onClick={() => openHistory(row, title)}
                              >
                                {t('Quiz history')}
                              </Button>
                            </div>
                          </article>
                        )
                      })}
                    </div>

                    {!quiz.types.length && <p>{t('No reviewed assessment version is published yet.')}</p>}
                    {quiz.types.length > 0 && assessmentType && !quiz.selected && <p role="status">{t('The requested assessment type has no published version.')}</p>}
                  </>
                )}
                {attempt && (
                  <div className="assessment-workflow__meta">
                    <div className="assessment-meta-summary">
                      <span className="assessment-status">{t(attempt.status === 'SUBMITTED' ? 'Submitted' : 'In progress')}</span>
                      <span className="cs-caption">
                        {t('Version')} {attempt.versionNumber ?? attempt.assessmentVersionId}
                      </span>
                      {result && (
                        <span className="assessment-saved-tag">
                          <span>{t('Saved result')}</span> · <time dateTime={result.calculatedAt}>{new Date(result.calculatedAt).toLocaleString(locale)}</time>
                        </span>
                      )}
                    </div>
                    <div className="assessment-meta-controls">
                      <button
                        type="button"
                        className="assessment-icon-btn"
                        disabled={busy}
                        aria-label={t('Reload')}
                        title={t('Reload')}
                        onClick={() => quiz.open(attempt.id)}
                      >
                        <RefreshCw size={16} className={busy ? 'assessment-spin' : undefined} aria-hidden="true" />
                      </button>
                      <Button
                        icon={<History size={16} />}
                        disabled={busy}
                        onClick={() => setHistoryType({ code, title: assessmentTitle(code) })}
                      >
                        {t('Quiz history')}
                      </Button>
                    </div>
                  </div>
                )}
                {attempt?.status === 'IN_PROGRESS' && (
                  <>
                    <div className="assessment-workflow__instructions"><h2>{t('Instructions')}</h2><p>{t(instructions.description)}</p><p>{t('Choose one response for every required question. You can change your answers before submitting.')}</p></div>
                    {quiz.conflict && (
                      <div className="assessment-workflow__panel" role="alert">
                        <p>{t('The server has a different draft revision. Review your answers and choose which draft to keep before saving.')}</p>
                        <div className="assessment-workflow__actions">
                          <button disabled={busy} onClick={() => quiz.resolveConflict(false)}>{t('Use saved server answers')}</button>
                          <button disabled={busy} onClick={() => quiz.resolveConflict(true)}>{t('Keep my local answers')}</button>
                        </div>
                      </div>
                    )}
                    <AssessmentForm
                      key={attempt.id}
                      showDemo={false}
                      questions={attempt.questions.map(q => ({ ...q, prompt: localized(q, locale, 'prompt') }))}
                      answers={answers}
                      setAnswer={(id, value) => quiz.update({ ...answers, [id]: value })}
                      onSubmit={() => quiz.save(true)}
                      isLoading={busy || quiz.conflict}
                      scaleOptions={instructions.options}
                    />
                    <div className="assessment-workflow__actions">
                      <button disabled={busy || quiz.conflict} onClick={() => quiz.save(false)}>{t('Save draft')}</button>
                      <button disabled={busy} onClick={() => selection()}>{t('Postpone assessment')}</button>
                    </div>
                  </>
                )}
                {attempt?.status === 'SUBMITTED' && !result && (
                  <p role="status">{t('Your saved result could not be loaded. Use Reload to try again.')}</p>
                )}
                {isViewingPast && (
                  <div className="assessment-past-banner" role="status">
                    <span>
                      {t('Viewing past attempt')} ({new Date(result.calculatedAt).toLocaleString(locale)})
                    </span>
                    <Button type="button" variant="quiet" onClick={() => showAttempt(latestSubmittedId)}>
                      {t('Return to latest')}
                    </Button>
                  </div>
                )}
                {projected && <AssessmentResult result={projected} disabled={busy} titleAs="h2" onRestart={() => selection(true)} onBrowseAll={() => selection(false)} />}
                {result?.resultData.categories && <ProfileAssessmentResult result={result} disabled={busy} onRestart={() => selection(true)} onBrowseAll={() => selection(false)} />}
                {historyType && (
                  <Dialog
                    className="assessment-history-modal"
                    title={t('Quiz history') + ' · ' + t(historyType.title)}
                    closeLabel={t('Close')}
                    description={t('Open a saved result or continue a draft.')}
                    onRequestClose={() => setHistoryType(null)}
                  >
                    <section className="assessment-workflow__history">
                      {quiz.historyError && <p role="alert">{t(quiz.historyError)}</p>}
                      <button disabled={busy} onClick={quiz.refreshHistory}>{t('Refresh history')}</button>
                      {!history.length && !quiz.historyError && <p>{t('No assessment attempts yet.')}</p>}
                      <ul>
                        {history.map(row => {
                          const rowId = row.id ?? row.attemptId
                          const isCurrent = String(rowId) === String(attempt?.id)
                          const historySummary = formatHistorySummary(row, locale)
                          return (
                            <li key={rowId} className={isCurrent ? 'assessment-history-current' : undefined}>
                              <div>
                                <strong>{row.assessmentTitle || t(assessmentTitle(row.assessmentTypeCode))}</strong>
                                <p>
                                  {t('Version')} {row.versionNumber ?? row.assessmentVersionId} · <time dateTime={row.submittedAt ?? row.startedAt}>{new Date(row.submittedAt ?? row.startedAt).toLocaleString(locale)}</time>
                                </p>
                                {historySummary && <p className="assessment-history-summary">{historySummary}</p>}
                                <span className="assessment-status">{t(row.status === 'SUBMITTED' ? 'Submitted' : 'In progress')}</span>
                              </div>
                              <button disabled={busy} onClick={() => showAttempt(rowId)}>
                                {t(row.status === 'SUBMITTED' ? 'View saved result' : 'Resume draft')} · #{rowId}
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </section>
                  </Dialog>
                )}
              </>
            )}
          </>
        )}
        {!attempt && (
          <div className="quiz-next-step-wrap">
            <Link className="text-link quiz-next-step" to="/simulations">
              <span>{t('Explore IT Jobs')}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      <AuthPromptDialog
        open={Boolean(authDialog)}
        title={authDialog?.title}
        description={authDialog?.description}
        onClose={() => setAuthDialog(null)}
      />
    </div>
  )
}
