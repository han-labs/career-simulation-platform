import { useEffect, useState } from 'react'
import { ExternalLink, FileText, MailPlus, ShieldCheck, Sparkles } from 'lucide-react'
import { apiRequest, API_BASE_URL } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Dialog from '../../shared/ui/Dialog.jsx'
import Button from '../../shared/ui/Button.jsx'
import './evidenceDrawer.css'

export default function EvidenceEvaluationDrawer({
  candidateRow,
  candidateName,
  onClose,
  onInvite,
  integritySection,
}) {
  const { t, locale } = useI18n()
  const [loading, setLoading] = useState(true)
  const [evaluation, setEvaluation] = useState(null)
  const [error, setError] = useState('')
  const [hrDecision, setHrDecision] = useState('PENDING')
  const [feedbackText, setFeedbackText] = useState('')
  const [sendEmail, setSendEmail] = useState(true)
  const [busy, setBusy] = useState(false)
  const [saveNotice, setSaveNotice] = useState('')

  useEffect(() => {
    if (!candidateRow?.reference) return
    const controller = new AbortController()
    apiRequest(`/v2/enterprise/applications/${encodeURIComponent(candidateRow.reference)}/evaluation`, {
      signal: controller.signal,
    })
      .then(data => {
        if (controller.signal.aborted) return
        setEvaluation(data)
        setHrDecision(data?.hrDecision || 'PENDING')
        setFeedbackText(data?.feedbackDraft || '')
      })
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure.message || t('Could not load evaluation.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [candidateRow?.reference, t])

  if (!candidateRow) return null

  async function handleDraftWithAi() {
    setBusy(true)
    setSaveNotice('')
    try {
      const updated = await command(
        `/v2/enterprise/applications/${encodeURIComponent(candidateRow.reference)}/feedback-draft`,
        { hrDecision },
      )
      setEvaluation(updated)
      setFeedbackText(updated.feedbackDraft || '')
    } catch (failure) {
      setError(failure.message || t('Could not draft feedback.'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSaveFeedback() {
    if (!feedbackText.trim()) return
    setBusy(true)
    setSaveNotice('')
    try {
      const updated = await command(
        `/v2/enterprise/applications/${encodeURIComponent(candidateRow.reference)}/feedback`,
        { feedbackText, hrDecision, sendEmail },
      )
      setEvaluation(updated)
      setSaveNotice(sendEmail ? t('Feedback saved and queued for candidate.') : t('Feedback draft saved.'))
    } catch (failure) {
      setError(failure.message || t('Could not save feedback.'))
    } finally {
      setBusy(false)
    }
  }

  const submittedDate = candidateRow.completedAt
    ? new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'medium' }).format(
        new Date(candidateRow.completedAt),
      )
    : '—'

  return (
    <Dialog
      className="evidence-drawer"
      title={candidateName}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      <div style={{ display: 'grid', gap: 16 }}>
        <div className="evidence-drawer-header">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <span className="cs-caption">{t('Submitted')}: {submittedDate}</span>
            {candidateRow.cvSubmissionId && (
              <a
                className="cs-button cs-button--secondary"
                target="_blank"
                rel="noreferrer"
                href={`${API_BASE_URL}/v2/enterprise/submissions/${encodeURIComponent(candidateRow.cvSubmissionId)}/cv`}
              >
                <FileText size={15} aria-hidden="true" />
                <span>{t('View original CV (PDF)')}</span>
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <select
              aria-label={t('HR decision')}
              value={hrDecision}
              onChange={e => setHrDecision(e.target.value)}
              style={{ minHeight: 40, padding: '6px 10px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            >
              <option value="PENDING">{t('Reviewing')}</option>
              <option value="SHORTLISTED">{t('Invite to interview')}</option>
              <option value="NOT_SUITABLE">{t('Not suitable')}</option>
            </select>
            {candidateRow.canInvite && (
              <Button variant="primary" icon={<MailPlus size={16} />} onClick={() => onInvite(candidateRow)}>
                {t('Invite to interview')}
              </Button>
            )}
          </div>
        </div>

        <div className="evidence-drawer-banner">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>{t('AI analysis is for reference only based on submission evidence. HR reviews the original work and makes the interview decision.')}</span>
        </div>

        {error && <p role="alert" style={{ color: '#991b1b', margin: 0 }}>{error}</p>}

        <div className="evidence-drawer-grid">
          <div style={{ display: 'grid', gap: 14 }}>
            <section className="evidence-panel">
              <h3>{t('Candidate work sample (Original)')}</h3>
              <p className="cs-caption" style={{ margin: 0 }}>
                {t('Completed tasks')}: {candidateRow.finalizedTasks ?? 0} / {candidateRow.requiredTasks ?? 0}
              </p>
              <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155' }}>
                {t('Review the candidate submission directly alongside the original CV before checking AI reference notes.')}
              </p>
            </section>

            <section className="evidence-panel">
              <h3>{t('Quick screening quiz')}</h3>
              <p className="cs-caption" style={{ margin: 0 }}>
                {t('Availability, interview schedule preferences, and candidate questions for HR.')}
              </p>
            </section>

            {integritySection}
          </div>

          <div style={{ display: 'grid', gap: 14 }}>
            {loading ? (
              <div className="evidence-panel" role="status">{t('Loading AI reference analysis…')}</div>
            ) : (
              <>
                <section className="evidence-panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3>{t('CV–JD Match (Reference)')}</h3>
                    <strong>{evaluation?.cvMatchPercent != null ? `${evaluation.cvMatchPercent}%` : '—'}</strong>
                  </div>
                  {evaluation?.cvMatchPercent != null && (
                    <div className="evidence-match-bar">
                      <div className="evidence-match-fill" style={{ width: `${evaluation.cvMatchPercent}%` }} />
                    </div>
                  )}
                  {evaluation?.cvMatchBreakdown?.matchedOnCv?.length > 0 && (
                    <div>
                      <strong style={{ fontSize: '0.825rem' }}>{t('Matched on CV')}</strong>
                      <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '0.85rem' }}>
                        {evaluation.cvMatchBreakdown.matchedOnCv.map((item, idx) => <li key={idx}>{item}</li>)}
                      </ul>
                    </div>
                  )}
                  {evaluation?.cvMatchBreakdown?.missingOnCvOrVerifyInWorkSample?.length > 0 && (
                    <div>
                      <strong style={{ fontSize: '0.825rem' }}>{t('Verify in work sample / interview')}</strong>
                      <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '0.85rem' }}>
                        {evaluation.cvMatchBreakdown.missingOnCvOrVerifyInWorkSample.map((item, idx) => <li key={idx}>{item}</li>)}
                      </ul>
                    </div>
                  )}
                </section>

                <section className="evidence-panel">
                  <h3>{t('Objective summary & Rubric suggestions (AI)')}</h3>
                  {evaluation?.objectiveWorkSummary?.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.875rem' }}>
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
                  {evaluation?.suggestedInterviewQuestions?.length > 0 && (
                    <div>
                      <strong style={{ fontSize: '0.825rem' }}>{t('Suggested interview probes')}</strong>
                      <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '0.85rem' }}>
                        {evaluation.suggestedInterviewQuestions.map((q, idx) => <li key={idx}>{q}</li>)}
                      </ul>
                    </div>
                  )}
                </section>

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
                    onChange={e => setFeedbackText(e.target.value)}
                    placeholder={t('Write or generate a constructive feedback draft for HR review...')}
                    style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
                  />
                  {saveNotice && <p role="status" style={{ color: '#15803d', margin: 0, fontSize: '0.85rem' }}>{saveNotice}</p>}
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button type="button" variant="primary" busy={busy} disabled={!feedbackText.trim()} onClick={handleSaveFeedback}>
                      {t('Save & send feedback')}
                    </Button>
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
