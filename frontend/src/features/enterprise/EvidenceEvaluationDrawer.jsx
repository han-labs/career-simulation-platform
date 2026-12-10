import { useEffect, useState } from 'react'
import { ExternalLink, FileText, MailPlus, ShieldCheck, Sparkles, XCircle } from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Dialog from '../../shared/ui/Dialog.jsx'
import Button from '../../shared/ui/Button.jsx'
import { OriginalWorkBlocks } from './WorkSampleModal.jsx'
import { getCandidateCvHref } from './recruitmentApi.js'
import './evidenceDrawer.css'

const FIT_SIGNAL_LABELS = {
  HIGH_FIT: 'Strong match signals',
  MODERATE_FIT: 'Moderate match signals',
  NEEDS_REVIEW: 'Needs deeper review',
}

const STAGE_OPTIONS = [
  ['REVIEWING', 'Employer reviewing'],
  ['REVIEWED', 'Review completed'],
  ['INVITED', 'Invited to interview'],
  ['NOT_SUITABLE', 'Not suitable'],
]

export default function EvidenceEvaluationDrawer({
  candidateRow,
  candidateName,
  onClose,
  onInvite,
  onReject,
  onUpdated,
  integritySection,
}) {
  const { t, locale } = useI18n()
  const activeRef = candidateRow?.reference || null
  const [evalState, setEvalState] = useState({ ref: null, data: null, error: '' })
  const [draftState, setDraftState] = useState({ ref: null, feedback: null, stage: null })
  const [actionState, setActionState] = useState({ ref: null, error: '', notice: '' })
  const [sendEmail, setSendEmail] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!activeRef) return undefined
    const controller = new AbortController()
    apiRequest(`/v2/enterprise/applications/${encodeURIComponent(activeRef)}/evaluation`, {
      signal: controller.signal,
    })
      .then(data => {
        if (controller.signal.aborted) return
        setEvalState({ ref: activeRef, data, error: '' })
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

  async function handleDraftWithAi() {
    setBusy(true)
    setActionState({ ref: activeRef, error: '', notice: '' })
    try {
      const updated = await command(
        `/v2/enterprise/applications/${encodeURIComponent(activeRef)}/feedback-draft`,
        { hrDecision },
      )
      setEvalState({ ref: activeRef, data: updated, error: '' })
      setDraftState(prev => ({
        ref: activeRef,
        stage: prev.ref === activeRef ? prev.stage : null,
        feedback: updated.feedbackDraft || '',
      }))
    } catch (failure) {
      setActionState({ ref: activeRef, error: failure.message || t('Could not draft feedback.'), notice: '' })
    } finally {
      setBusy(false)
    }
  }

  async function handleSaveFeedback() {
    if (!feedbackText.trim()) return
    setBusy(true)
    setActionState({ ref: activeRef, error: '', notice: '' })
    try {
      const updated = await command(
        `/v2/enterprise/applications/${encodeURIComponent(activeRef)}/feedback`,
        { feedbackText, hrDecision, sendEmail },
      )
      setEvalState({ ref: activeRef, data: updated, error: '' })
      setActionState({
        ref: activeRef,
        error: '',
        notice: sendEmail ? t('Feedback saved and queued for candidate.') : t('Feedback draft saved.'),
      })
      onUpdated?.()
    } catch (failure) {
      setActionState({ ref: activeRef, error: failure.message || t('Could not save feedback.'), notice: '' })
    } finally {
      setBusy(false)
    }
  }

  const submittedDate = candidateRow.completedAt || candidateRow.appliedAt || candidateRow.enrolledAt
    ? new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'medium' }).format(
        new Date(candidateRow.completedAt || candidateRow.appliedAt || candidateRow.enrolledAt),
      )
    : '—'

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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            {resubmitted && (
              <span className="evidence-attempt-badge">
                {t('Re-applied')} #{attemptNum}
              </span>
            )}
            <span className="cs-caption">{t('Submitted')}: {submittedDate}</span>
            {cvHref && (
              <a
                className="cs-button cs-button--secondary"
                target="_blank"
                rel="noreferrer"
                href={cvHref}
              >
                <FileText size={15} aria-hidden="true" />
                <span>{t('View original CV (PDF)')}</span>
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <select
              aria-label={t('Application status')}
              value={reviewStage}
              onChange={e => handleStageChange(e.target.value)}
              style={{ minHeight: 40, padding: '6px 10px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            >
              {STAGE_OPTIONS.map(([val, lbl]) => (
                <option key={val} value={val}>{t(lbl)}</option>
              ))}
            </select>
            {(candidateRow.canInvite !== false) && (
              <Button variant="primary" icon={<MailPlus size={16} />} onClick={() => onInvite(candidateRow, feedbackText)}>
                {t('Invite to interview')}
              </Button>
            )}
            {onReject && (
              <Button icon={<XCircle size={16} />} onClick={() => onReject(candidateRow, feedbackText)}>
                {t('Polite rejection')}
              </Button>
            )}
          </div>
        </div>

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
                <p>{evaluation.workTakeaway || (evaluation.objectiveWorkSummary?.[0] || t('Review candidate original submission below.'))}</p>
              </article>
              <article className="evidence-pillar-card">
                <span className="evidence-pillar-kicker">{t('Pillar 3 · Quick Quiz')}</span>
                <p>{evaluation.quizTakeaway || (evaluation.quizAnswers?.length ? `${evaluation.quizAnswers.length} ${t('answered questions')}` : t('No screening quiz answers recorded.'))}</p>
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3>{t('1. CV–JD Match (Reference)')}</h3>
                <strong>{evaluation?.cvMatchPercent != null ? `${evaluation.cvMatchPercent}%` : '—'}</strong>
              </div>
              {evaluation?.cvMatchPercent != null && (
                <div className="evidence-match-bar">
                  <div className="evidence-match-fill" style={{ width: `${evaluation.cvMatchPercent}%` }} />
                </div>
              )}
              <div className="evidence-skills-split">
                {evaluation?.cvMatchBreakdown?.matchedOnCv?.length > 0 && (
                  <div>
                    <strong style={{ fontSize: '0.825rem' }}>{t('Matched on CV')}</strong>
                    <div className="evidence-chip-list">
                      {evaluation.cvMatchBreakdown.matchedOnCv.map((item, idx) => (
                        <span key={idx} className="evidence-chip evidence-chip--match">{item}</span>
                      ))}
                    </div>
                  </div>
                )}
                {evaluation?.cvMatchBreakdown?.missingOnCvOrVerifyInWorkSample?.length > 0 && (
                  <div>
                    <strong style={{ fontSize: '0.825rem' }}>{t('Verify in work sample / interview')}</strong>
                    <div className="evidence-chip-list">
                      {evaluation.cvMatchBreakdown.missingOnCvOrVerifyInWorkSample.map((item, idx) => (
                        <span key={idx} className="evidence-chip evidence-chip--gap">{item}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Pillar 2: Job Explore Summary + Verbatim Original Candidate Work Right Underneath */}
          <section className="evidence-panel">
            <h3>{t('2. Candidate work sample (Original)')}</h3>
            <p className="cs-caption" style={{ margin: 0 }}>
              {t('Completed tasks')}: {candidateRow.finalizedTasks ?? 0} / {candidateRow.requiredTasks ?? 0}
            </p>
            {evaluation?.objectiveWorkSummary?.length > 0 && (
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.875rem', color: '#1e293b' }}>
                {evaluation.objectiveWorkSummary.map((line, idx) => <li key={idx}>{line}</li>)}
              </ul>
            )}
            {evaluation?.rubricAssessment?.map((item, idx) => (
              <div key={idx} style={{ borderTop: '1px solid #f1f5f9', paddingTop: 8 }}>
                <strong>{item.criterionName} ({item.weightPercent}%)</strong>
                {item.suggestedScore && <span className="cs-caption"> · {item.suggestedScore}</span>}
                {item.evidenceQuote && <blockquote className="evidence-quote">{item.evidenceQuote}</blockquote>}
                {item.gapNote && <p className="cs-caption" style={{ margin: '4px 0 0' }}>{item.gapNote}</p>}
              </div>
            ))}
            <OriginalWorkBlocks originalWorkSample={evaluation?.originalWorkSample || []} showQuiz={false} />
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
            <h3>{t('3. Quick screening quiz')}</h3>
            {evaluation?.quizTakeaway && (
              <p className="evidence-quiz-takeaway">{evaluation.quizTakeaway}</p>
            )}
            {evaluation?.quizAnswers?.length > 0 ? (
              <dl className="evidence-quiz-qa">
                {evaluation.quizAnswers.map((qa, idx) => (
                  <div key={idx} className="evidence-quiz-qa-row">
                    <dt>{qa.question}</dt>
                    <dd>{qa.answer || '—'}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="cs-caption" style={{ margin: 0 }}>
                {t('Availability, interview schedule preferences, and candidate questions for HR.')}
              </p>
            )}
          </section>

          {integritySection}

          {!loading && (
            <section className="evidence-panel">
              <h3>{t('Candidate feedback (Optional)')}</h3>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.875rem' }}>
                <input type="checkbox" checked={sendEmail} onChange={e => setSendEmail(e.target.checked)} />
                <span>{t('Send feedback email with learning suggestions')}</span>
              </label>
              <div>
                <Button type="button" icon={<Sparkles size={15} />} busy={busy} onClick={handleDraftWithAi}>
                  {t('Draft feedback with AI')}
                </Button>
              </div>
              <textarea
                rows={4}
                aria-label={t('Feedback draft')}
                value={feedbackText}
                onChange={e => setDraftState(prev => ({
                  ref: activeRef,
                  stage: prev.ref === activeRef ? prev.stage : null,
                  feedback: e.target.value,
                }))}
                placeholder={t('Write or generate a constructive feedback draft for HR review...')}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
              {saveNotice && <p role="status" style={{ color: '#15803d', margin: 0, fontSize: '0.85rem' }}>{saveNotice}</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                <Button type="button" busy={busy} disabled={!feedbackText.trim()} onClick={handleSaveFeedback}>
                  {t('Save & send feedback')}
                </Button>
              </div>
            </section>
          )}
        </div>
      </div>
    </Dialog>
  )
}
