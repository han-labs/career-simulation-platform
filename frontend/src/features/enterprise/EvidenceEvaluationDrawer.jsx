import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileSearch, FileText, Info, MailPlus, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Dialog from '../../shared/ui/Dialog.jsx'
import Button from '../../shared/ui/Button.jsx'
import CvJdCompareModal from './CvJdCompareModal.jsx'
import { OriginalWorkBlocks, QuizAnswersBlocks } from './WorkSampleModal.jsx'
import { flattenQuizQuestions, getCandidateCvHref } from './recruitmentApi.js'
import './evidenceDrawer.css'

const FIT_SIGNAL_LABELS = {
  HIGH_FIT: 'Strong match signals',
  MODERATE_FIT: 'Moderate match signals',
  NEEDS_REVIEW: 'Needs deeper review',
}

const RUBRIC_RATING_LABELS = {
  STRONG: 'Strong',
  ADEQUATE: 'Adequate',
  PARTIAL: 'Partial',
  MISSING: 'Missing',
}

const QUIZ_VERDICT_LABELS = {
  CORRECT: 'Correct',
  INCORRECT: 'Incorrect',
  HR_REVIEW: 'HR Info',
  INFO_ONLY: 'HR Info',
  ALIGNED: 'Aligned',
  NEEDS_VERIFY: 'Needs verification',
  MISALIGNED: 'Misaligned',
}

const STAGE_OPTIONS = [
  ['REVIEWING', 'Employer reviewing'],
  ['REVIEWED', 'Review completed'],
  ['INVITED', 'Invited to interview'],
  ['NOT_SUITABLE', 'Not suitable'],
]

function MatchDonut({ percent, label }) {
  const { t } = useI18n()
  const safePercent = Math.max(0, Math.min(100, Number(percent) || 0))
  const radius = 34
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (safePercent / 100) * circumference
  const toneClass =
    safePercent >= 70
      ? 'evidence-donut--high'
      : safePercent >= 45
        ? 'evidence-donut--medium'
        : 'evidence-donut--low'

  return (
    <div
      className={`evidence-donut ${toneClass}`}
      role="img"
      aria-label={`${label}: ${safePercent}%`}
    >
      <svg viewBox="0 0 88 88" className="evidence-donut-svg" aria-hidden="true">
        <circle className="evidence-donut-track" cx="44" cy="44" r={radius} />
        <circle
          className="evidence-donut-arc"
          cx="44"
          cy="44"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 44 44)"
        />
      </svg>
      <div className="evidence-donut-center">
        <strong>{safePercent}%</strong>
        <span>{t('CV match')}</span>
      </div>
    </div>
  )
}

export default function EvidenceEvaluationDrawer({
  candidateRow,
  candidateName,
  onClose,
  onEvaluated,
  onOpenCv,
  onOpenWorkSample,
  onInvite,
  onReject,
  onUpdated,
  integritySection,
  onOpenEmailSettings,
}) {
  const { t, locale } = useI18n()
  const activeRef = candidateRow?.reference || null
  const [evalState, setEvalState] = useState({ ref: null, data: null, error: '' })
  const [draftState, setDraftState] = useState({ ref: null, feedback: null, stage: null })
  const [actionState, setActionState] = useState({ ref: null, error: '', notice: '', noticeKind: 'success' })
  const [compareOpen, setCompareOpen] = useState(false)
  const [sendEmail, setSendEmail] = useState(true)
  const [busy, setBusy] = useState(false)
  const onEvaluatedRef = useRef(onEvaluated)
  useEffect(() => {
    onEvaluatedRef.current = onEvaluated
  }, [onEvaluated])

  useEffect(() => {
    if (!activeRef) return undefined
    const controller = new AbortController()
    apiRequest(`/v2/enterprise/applications/${encodeURIComponent(activeRef)}/evaluation`, {
      signal: controller.signal,
    })
      .then(data => {
        if (controller.signal.aborted) return
        setEvalState({ ref: activeRef, data, error: '' })
        onEvaluatedRef.current?.(activeRef, data)
      })
      .catch(failure => {
        if (!controller.signal.aborted) {
          setEvalState({ ref: activeRef, data: null, error: failure.message || t('Could not load evaluation.') })
        }
      })
    return () => controller.abort()
  }, [activeRef, t])

  if (!candidateRow) return null

  const loading = Boolean(activeRef && evalState.ref !== activeRef)
  const evaluation = evalState.ref === activeRef ? evalState.data : null
  const hrDecision = evaluation?.hrDecision || 'PENDING'
  const reviewStage = (draftState.ref === activeRef && draftState.stage != null)
    ? draftState.stage
    : (evaluation?.reviewStage || candidateRow.reviewStage || 'REVIEWING')
  const feedbackText = (draftState.ref === activeRef && draftState.feedback != null)
    ? draftState.feedback
    : (evaluation?.feedbackDraft || '')
  const error = (actionState.ref === activeRef && actionState.error) || (evalState.ref === activeRef ? evalState.error : '')
  const saveNotice = actionState.ref === activeRef ? actionState.notice : ''
  const saveNoticeKind = actionState.ref === activeRef ? (actionState.noticeKind || 'success') : 'success'

  const cvHref = getCandidateCvHref(candidateRow)
  const attemptNum = evaluation?.attemptNumber || candidateRow.attemptNumber || 1
  const resubmitted = Boolean(evaluation?.resubmittedAfterReview || candidateRow.resubmittedAfterReview || attemptNum > 1)
  const contactLine = [
    evaluation?.applicantEmail || candidateRow.applicantEmail,
    evaluation?.applicantPhone || candidateRow.applicantPhone,
  ].filter(Boolean).join(' · ')
  const applicantNote = evaluation?.applicantNote || candidateRow.applicantNote

  async function handleStageChange(nextStage) {
    setDraftState(prev => ({
      ref: activeRef,
      stage: nextStage,
      feedback: prev.ref === activeRef ? prev.feedback : null,
    }))
    setActionState({ ref: activeRef, error: '', notice: '' })
    try {
      await command(
        `/v2/enterprise/applications/${encodeURIComponent(activeRef)}/stage`,
        { stage: nextStage },
        undefined,
        'PATCH',
      )
      setActionState({ ref: activeRef, error: '', notice: t('Application stage updated.') })
      onUpdated?.()
    } catch (failure) {
      setActionState({ ref: activeRef, error: failure.message || t('Could not update application stage.'), notice: '' })
    }
  }

  async function handleSaveFeedback() {
    if (!feedbackText.trim()) return
    setBusy(true)
    setActionState({ ref: activeRef, error: '', notice: '', noticeKind: 'success' })
    try {
      const updated = await command(
        `/v2/enterprise/applications/${encodeURIComponent(activeRef)}/feedback`,
        { feedbackText, hrDecision, sendEmail },
      )
      setEvalState({ ref: activeRef, data: updated, error: '' })
      const deliveryStatus = updated?.emailDeliveryStatus
      const deliveryError = updated?.emailDeliveryError
      if (deliveryStatus === 'FAILED') {
        setActionState({
          ref: activeRef,
          error: '',
          noticeKind: 'warning',
          notice: deliveryError
            ? `${t('Feedback saved in-app, but email delivery failed:')} ${deliveryError}`
            : t('Feedback saved in-app, but email delivery failed.'),
        })
      } else if (deliveryStatus === 'SENT') {
        setActionState({
          ref: activeRef,
          error: '',
          noticeKind: 'success',
          notice: t('Feedback saved and email sent to candidate.'),
        })
      } else if (deliveryStatus === 'IN_APP_ONLY') {
        setActionState({
          ref: activeRef,
          error: '',
          noticeKind: 'info',
          notice: sendEmail
            ? t('Feedback saved in-app only (external email delivery is not configured).')
            : t('Feedback saved in-app only.'),
        })
      } else {
        setActionState({
          ref: activeRef,
          error: '',
          noticeKind: 'success',
          notice: sendEmail ? t('Feedback saved and queued for candidate.') : t('Feedback draft saved.'),
        })
      }
      onUpdated?.()
    } catch (failure) {
      setActionState({ ref: activeRef, error: failure.message || t('Could not save feedback.'), notice: '', noticeKind: 'success' })
    } finally {
      setBusy(false)
    }
  }

  const submittedDate = candidateRow.completedAt || candidateRow.appliedAt || candidateRow.enrolledAt
    ? new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'medium' }).format(
        new Date(candidateRow.completedAt || candidateRow.appliedAt || candidateRow.enrolledAt),
      )
    : '—'
  const integrityAlert = evaluation?.integrityAlert
  const totalInt = Number(integrityAlert?.totalInterruptions) || 0
  const maxInt = Number(integrityAlert?.maxInterruptions) || 3
  const tabInt = Number(integrityAlert?.tabHiddenCount) || 0
  const fsInt = Number(integrityAlert?.fullscreenExitCount) || 0
  const attInt = Number(integrityAlert?.attemptNumber) || attemptNum || 1
  const durInt = integrityAlert?.durationMinutes != null ? Number(integrityAlert.durationMinutes) : null
  const showTopIntegrityBanner = Boolean(integrityAlert?.closedBook && (totalInt > 0 || integrityAlert?.flaggedHighRisk))

  return (
    <Dialog
      className="evidence-drawer"
      title={candidateName}
      description={contactLine || undefined}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      <div style={{ display: 'grid', gap: 16 }}>
        <div className="evidence-drawer-header">
          <div className="evidence-drawer-toolbar">
            <div className="evidence-drawer-meta-row">
              <div className="evidence-drawer-meta-left">
                <span className="evidence-submitted-meta">{t('Submitted')}: {submittedDate}</span>
                {resubmitted && (
                  <span className="evidence-attempt-badge">
                    {t('Re-applied')} #{attemptNum}
                  </span>
                )}
              </div>
              {cvHref && (
                <Button
                  type="button"
                  variant="secondary"
                  className="evidence-cv-btn"
                  icon={<FileText size={14} />}
                  onClick={() => (onOpenCv ? onOpenCv(candidateRow) : window.open(cvHref, '_blank', 'noreferrer'))}
                >
                  {t('View CV')}
                </Button>
              )}
            </div>

            <div className="evidence-drawer-action-row">
              <select
                aria-label={t('Application status')}
                className="evidence-stage-select"
                value={reviewStage}
                onChange={e => handleStageChange(e.target.value)}
              >
                {STAGE_OPTIONS.map(([val, lbl]) => (
                  <option key={val} value={val}>{t(lbl)}</option>
                ))}
              </select>
              {((candidateRow.canInvite !== false) || onReject) && (
                <div className="evidence-drawer-decision-btns">
                  {(candidateRow.canInvite !== false) && (
                    <Button
                      variant="primary"
                      className="evidence-action-btn"
                      icon={<MailPlus size={14} />}
                      onClick={() => onInvite(candidateRow, feedbackText)}
                    >
                      {t('Invite to interview')}
                    </Button>
                  )}
                  {onReject && (
                    <Button
                      className="evidence-action-btn"
                      icon={<XCircle size={14} />}
                      onClick={() => onReject(candidateRow, feedbackText)}
                    >
                      {t('Polite rejection')}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {!loading && showTopIntegrityBanner && (
          <div
            role="alert"
            className={`evidence-integrity-top-banner evidence-integrity-top-banner--${integrityAlert.flaggedHighRisk ? 'danger' : 'warning'}`}
          >
            {integrityAlert.flaggedHighRisk ? (
              <ShieldAlert size={20} aria-hidden="true" />
            ) : (
              <AlertTriangle size={20} aria-hidden="true" />
            )}
            <div className="evidence-integrity-top-banner-body">
              <strong>
                {integrityAlert.flaggedHighRisk
                  ? `${t('High-risk Closed-Book alert')}: ${totalInt} ${t('interruptions exceeded threshold')} (${t('max')} ${maxInt}) — ${t('review submission carefully in interview.')}`
                  : `${t('Closed-Book integrity notice')}: ${totalInt} ${t('focus/screen interruption(s) recorded')} (${t('Tab/window')}: ${tabInt} · ${t('Fullscreen exit')}: ${fsInt}) · ${t('Attempt')} #${attInt}.`}
              </strong>
              {(integrityAlert.flaggedHighRisk || durInt != null) && (
                <span className="evidence-integrity-top-banner-meta">
                  {integrityAlert.flaggedHighRisk
                    ? `${t('Tab/window')}: ${tabInt} · ${t('Fullscreen exit')}: ${fsInt} · ${t('Attempt')} #${attInt}`
                    : ''}
                  {durInt != null ? `${integrityAlert.flaggedHighRisk ? ' · ' : ''}${t('Duration')}: ${durInt} ${t('min')}` : ''}
                </span>
              )}
            </div>
          </div>
        )}

        {applicantNote && (
          <div className="evidence-applicant-note">
            <strong>{t('Note from candidate')}:</strong> {applicantNote}
          </div>
        )}

        <div className="evidence-drawer-banner">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>{t('AI analysis is for reference only based on submission evidence. HR reviews the original work and makes the interview decision.')}</span>
        </div>

        {error && <p role="alert" style={{ color: '#991b1b', margin: 0 }}>{error}</p>}

        {!loading && evaluation && (
          <section className="evidence-snapshot" aria-label={t('3-Pillar Fit Snapshot')}>
            <div className="evidence-snapshot-cards">
              <article className="evidence-pillar-card">
                <span className="evidence-pillar-kicker">{t('Pillar 1 · CV vs JD')}</span>
                <strong>{evaluation.cvMatchPercent != null ? `${evaluation.cvMatchPercent} / 100%` : '—'}</strong>
                {evaluation.fitSignal && (
                  <span className={`evidence-signal-pill evidence-signal-pill--${String(evaluation.fitSignal).toLowerCase()}`}>
                    {t(FIT_SIGNAL_LABELS[evaluation.fitSignal] || evaluation.fitSignal)}
                  </span>
                )}
              </article>
              <article className="evidence-pillar-card">
                <span className="evidence-pillar-kicker">{t('Pillar 2 · Job Explore')}</span>
                <p>{evaluation.workExecutiveSummary || evaluation.workTakeaway || (evaluation.objectiveWorkSummary?.[0] || t('Review candidate original submission below.'))}</p>
              </article>
              <article className="evidence-pillar-card">
                <span className="evidence-pillar-kicker">{t('Pillar 3 · Quick Quiz')}</span>
                <p>{evaluation.quizSummary?.summary || evaluation.quizTakeaway || (() => {
                  const answeredCount = flattenQuizQuestions(evaluation.quizAnswers).length
                  return answeredCount ? `${answeredCount} ${t('answered questions')}` : t('No screening quiz answers recorded.')
                })()}</p>
              </article>
            </div>
            {evaluation.fitSummary && (
              <p className="evidence-fit-summary">{evaluation.fitSummary}</p>
            )}
          </section>
        )}

        <div className="evidence-drawer-pillars">
          {loading ? (
            <div className="evidence-panel" role="status">{t('Loading AI reference analysis…')}</div>
          ) : null}

          {/* Pillar 1: CV-JD Match */}
          {!loading && (
            <section className="evidence-panel">
              <div className="evidence-panel-head">
                <h3>{t('1. CV–JD Match (Reference)')}</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  {evaluation?.fitSignal && (
                    <span className={`evidence-signal-pill evidence-signal-pill--${String(evaluation.fitSignal).toLowerCase()}`}>
                      {t(FIT_SIGNAL_LABELS[evaluation.fitSignal] || evaluation.fitSignal)}
                    </span>
                  )}
                  {(evaluation?.cvMatchDetails || evaluation?.cvMatchPercent != null) && (
                    <Button
                      type="button"
                      variant="secondary"
                      icon={<FileSearch size={14} />}
                      onClick={() => setCompareOpen(true)}
                    >
                      {t('Compare CV & JD')}
                    </Button>
                  )}
                </div>
              </div>
              <div className="evidence-pillar1-layout">
                {evaluation?.cvMatchPercent != null ? (
                  <button
                    type="button"
                    className="evidence-donut-btn"
                    title={t('Compare CV & JD')}
                    aria-label={`${t('Compare CV & JD')} (${evaluation.cvMatchPercent}%)`}
                    onClick={() => setCompareOpen(true)}
                  >
                    <MatchDonut percent={evaluation.cvMatchPercent} label={t('1. CV–JD Match (Reference)')} />
                  </button>
                ) : (
                  <span className="cs-caption">—</span>
                )}
                <div className="evidence-pillar1-right">
                  {evaluation?.cvMatchDetails && (
                    <div className="evidence-ats-bars">
                      {[
                        [t('Core skills'), evaluation.cvMatchDetails.requiredSkillsScore],
                        [t('Stack & tools'), evaluation.cvMatchDetails.secondaryToolsScore],
                        [t('Role & level'), evaluation.cvMatchDetails.roleAlignmentScore],
                        [t('Project depth'), evaluation.cvMatchDetails.evidenceDepthScore],
                      ]
                        .filter(([, val]) => Number.isFinite(val))
                        .map(([lbl, val]) => (
                          <div key={lbl} className="evidence-ats-bar-item">
                            <div className="evidence-ats-bar-head">
                              <span>{lbl}</span>
                              <strong>{val}%</strong>
                            </div>
                            <div className="ats-factor-track" aria-hidden="true">
                              <div className="ats-factor-fill" style={{ width: `${Math.max(0, Math.min(100, val))}%` }} />
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                  <div className="evidence-skills-split">
                    {(evaluation?.cvMatchDetails?.matchedKeywords || evaluation?.cvMatchBreakdown?.matchedOnCv)?.length > 0 && (
                      <div>
                        <strong style={{ fontSize: '0.825rem' }}>{t('Matched on CV')}</strong>
                        <div className="evidence-chip-list">
                          {(evaluation?.cvMatchDetails?.matchedKeywords || evaluation.cvMatchBreakdown.matchedOnCv).map((item, idx) => (
                            <span key={idx} className="evidence-chip evidence-chip--match">{item}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {(evaluation?.cvMatchDetails?.missingKeywords || evaluation?.cvMatchBreakdown?.missingOnCvOrVerifyInWorkSample)?.length > 0 && (
                      <div>
                        <strong style={{ fontSize: '0.825rem' }}>{t('Verify in work sample / interview')}</strong>
                        <div className="evidence-chip-list">
                          {(evaluation?.cvMatchDetails?.missingKeywords || evaluation.cvMatchBreakdown.missingOnCvOrVerifyInWorkSample).map((item, idx) => (
                            <span key={idx} className="evidence-chip evidence-chip--gap">{item}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Pillar 2: Job Explore Summary + Rubric Cards + Collapsible Original Candidate Work */}
          <section className="evidence-panel">
            <div className="evidence-panel-head">
              <h3>{t('2. Candidate work sample (Original)')}</h3>
              {evaluation?.rubricWeightedScore != null && (
                <span className="evidence-rubric-weighted-badge">
                  {t('Weighted Rubric Fit')}: {evaluation.rubricWeightedScore}/100
                </span>
              )}
            </div>
            <p className="cs-caption" style={{ margin: 0 }}>
              {t('Completed tasks')}: {candidateRow.finalizedTasks ?? 0} / {candidateRow.requiredTasks ?? 0}
            </p>
            {(evaluation?.workExecutiveSummary || evaluation?.workTakeaway) && (
              <p className="evidence-quiz-takeaway">{evaluation.workExecutiveSummary || evaluation.workTakeaway}</p>
            )}
            {evaluation?.objectiveWorkSummary?.length > 0 && (
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.875rem', color: '#1e293b' }}>
                {evaluation.objectiveWorkSummary.map((line, idx) => <li key={idx}>{line}</li>)}
              </ul>
            )}
            {evaluation?.rubricAssessment?.length > 0 && (
              <div className="evidence-rubric-list">
                {evaluation.rubricAssessment.map((item, idx) => {
                  const ratingKey = item.rating ? String(item.rating).toUpperCase() : ''
                  const ratingText = ratingKey ? t(RUBRIC_RATING_LABELS[ratingKey] || ratingKey) : item.suggestedScore
                  return (
                    <article key={idx} className="evidence-rubric-item-v6">
                      <div className="evidence-rubric-item-head">
                        <strong>{item.criterionName} ({item.weightPercent}%)</strong>
                        {(item.scoreOutOf10 != null || ratingText) && (
                          <span className={`evidence-rating-pill${ratingKey ? ` evidence-rating-pill--${ratingKey.toLowerCase()}` : ''}`}>
                            {item.scoreOutOf10 != null ? `${item.scoreOutOf10}/10` : ''}
                            {item.scoreOutOf10 != null && ratingText ? ' · ' : ''}
                            {ratingText}
                          </span>
                        )}
                      </div>
                      {item.evidenceQuote && <blockquote className="evidence-quote">{item.evidenceQuote}</blockquote>}
                      {item.strengthNote && (
                        <p className="evidence-criterion-strength">
                          <strong>{t('Strength')}:</strong> {item.strengthNote}
                        </p>
                      )}
                      {item.gapNote && (
                        <p className="evidence-criterion-gap">
                          <strong>{t('Gap / Verify')}:</strong> {item.gapNote}
                        </p>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
            <details className="evidence-toggle">
              <summary>{t('View detailed candidate answers')}</summary>
              <div className="evidence-toggle-body">
                <OriginalWorkBlocks originalWorkSample={evaluation?.originalWorkSample || []} showQuiz={false} />
              </div>
            </details>
            {evaluation?.suggestedInterviewQuestions?.length > 0 && (
              <div>
                <strong style={{ fontSize: '0.825rem' }}>{t('Suggested interview probes')}</strong>
                <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '0.85rem' }}>
                  {evaluation.suggestedInterviewQuestions.map((q, idx) => <li key={idx}>{q}</li>)}
                </ul>
              </div>
            )}
          </section>

          {/* Pillar 3: Quick Screening Quiz */}
          <section className="evidence-panel">
            <div className="evidence-panel-head">
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <h3>{t('3. Quick screening quiz')}</h3>
                {evaluation?.quizSummary && evaluation.quizSummary.knowledgeTotal > 0 && (() => {
                  const usesStrictKey = (evaluation.quizSummary.knowledgeNotes || [])
                    .some(kn => ['CORRECT', 'INCORRECT'].includes(String(kn.verdict || '').toUpperCase()))
                  return (
                    <span className="evidence-knowledge-badge">
                      {t('Knowledge Check')}: {evaluation.quizSummary.knowledgePassed}/{evaluation.quizSummary.knowledgeTotal} {t(usesStrictKey ? 'correct' : 'aligned')}
                    </span>
                  )
                })()}
              </div>
              {onOpenWorkSample && candidateRow.hasExploreWork !== false && (
                <Button type="button" variant="quiet" onClick={() => onOpenWorkSample(candidateRow)}>
                  {t('Open work modal')}
                </Button>
              )}
            </div>
            {(evaluation?.quizSummary?.summary || evaluation?.quizTakeaway) && (
              <p className="evidence-quiz-takeaway">{evaluation?.quizSummary?.summary || evaluation.quizTakeaway}</p>
            )}
            {evaluation?.quizSummary?.quickFacts?.length > 0 && (
              <div className="evidence-quick-facts-box">
                <strong className="evidence-quick-facts-title">{t('HR Quick Facts')}</strong>
                <dl className="evidence-quick-facts-grid">
                  {evaluation.quizSummary.quickFacts.map((fact, idx) => (
                    <div key={`${fact.label}-${idx}`} className="evidence-quick-fact-card">
                      <dt>{fact.label}</dt>
                      <dd>{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {evaluation?.quizSummary?.knowledgeNotes?.length > 0 && (
              <div className="evidence-knowledge-notes">
                {evaluation.quizSummary.knowledgeNotes.map((kn, idx) => {
                  const vKey = String(kn.verdict || '').toUpperCase()
                  return (
                    <div key={idx} className="evidence-knowledge-row">
                      <div className="evidence-knowledge-head">
                        <strong>{kn.question}</strong>
                        <span className={`evidence-verdict-pill evidence-verdict-pill--${vKey.toLowerCase()}`}>
                          {t(QUIZ_VERDICT_LABELS[vKey] || vKey)}
                        </span>
                      </div>
                      <p className="cs-caption" style={{ margin: 0 }}>
                        {kn.selectedAnswer}{kn.note ? ` · ${kn.note}` : ''}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}
            <details className="evidence-toggle">
              <summary>{t('View detailed quiz responses')}</summary>
              <div className="evidence-toggle-body">
                <QuizAnswersBlocks
                  quizAnswers={evaluation?.quizAnswers}
                  emptyMessage={t('Availability, interview schedule preferences, and candidate questions for HR.')}
                />
              </div>
            </details>
          </section>

          {integritySection}

          {!loading && (
            <section className="evidence-panel">
              <h3>{t('Candidate feedback (Optional)')}</h3>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.875rem' }}>
                <input type="checkbox" checked={sendEmail} onChange={e => setSendEmail(e.target.checked)} />
                <span>{t('Send feedback email with learning suggestions')}</span>
              </label>
              <textarea
                rows={4}
                aria-label={t('Feedback draft')}
                value={feedbackText}
                onChange={e => setDraftState(prev => ({
                  ref: activeRef,
                  stage: prev.ref === activeRef ? prev.stage : null,
                  feedback: e.target.value,
                }))}
                placeholder={t('Write constructive feedback directly for this candidate...')}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
              {saveNotice && (
                <div role="status" className={`evidence-feedback-notice evidence-feedback-notice--${saveNoticeKind}`}>
                  <div className="evidence-feedback-notice-body">
                    {saveNoticeKind === 'warning' ? (
                      <AlertTriangle size={16} aria-hidden="true" />
                    ) : saveNoticeKind === 'info' ? (
                      <Info size={16} aria-hidden="true" />
                    ) : (
                      <CheckCircle2 size={16} aria-hidden="true" />
                    )}
                    <span>{saveNotice}</span>
                  </div>
                  {saveNoticeKind === 'warning' && (
                    onOpenEmailSettings ? (
                      <Button type="button" variant="secondary" onClick={() => onOpenEmailSettings()}>
                        {t('Open Email Settings')}
                      </Button>
                    ) : (
                      <small>{t('Open Email Settings from the Applicants toolbar to verify SMTP or Resend.')}</small>
                    )
                  )}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                <Button type="button" busy={busy} disabled={!feedbackText.trim()} onClick={handleSaveFeedback}>
                  {t('Save & send feedback')}
                </Button>
              </div>
            </section>
          )}
        </div>
      </div>

      {compareOpen && evaluation && (
        <CvJdCompareModal
          evaluation={evaluation}
          candidateName={candidateName}
          onClose={() => setCompareOpen(false)}
        />
      )}
    </Dialog>
  )
}
