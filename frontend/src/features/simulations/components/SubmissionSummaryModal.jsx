import { useEffect, useState } from 'react'
import { Briefcase, CalendarClock, ClipboardCheck, ExternalLink, FileCheck2, FileText } from 'lucide-react'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Dialog from '../../../shared/ui/Dialog.jsx'
import Button from '../../../shared/ui/Button.jsx'
import { sanitizeHttpUrl } from '../../enterprise/recruitmentApi.js'

export default function SubmissionSummaryModal({ enrollmentId, onClose }) {
  const { t, locale } = useI18n()
  const [state, setState] = useState({ status: 'loading', data: null, error: '' })
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    if (!enrollmentId) return undefined
    const controller = new AbortController()
    let active = true
    apiRequest(`/v2/enrollments/${encodeURIComponent(enrollmentId)}/submission-summary`, {
      signal: controller.signal,
    })
      .then(data => {
        if (active) setState({ status: 'ready', data, error: '' })
      })
      .catch(failure => {
        if (active) {
          setState({
            status: 'error',
            data: null,
            error: failure.message || t('Could not load submitted work.'),
          })
        }
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [enrollmentId, reloadTick, t])

  const summary = state.data
  const submittedText = summary?.submittedAt
    ? new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(summary.submittedAt))
    : ''

  return (
    <Dialog
      className="enterprise-modal--lg submission-summary-dialog"
      title={t('Submitted work summary')}
      description={summary ? [summary.jobTitle, summary.companyName].filter(Boolean).join(' · ') : undefined}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      <div className="submission-summary-body">
        {state.status === 'loading' && (
          <p role="status">{t('Loading submitted work…')}</p>
        )}

        {state.status === 'error' && (
          <div role="alert" className="core-feedback core-feedback--error" style={{ padding: 14 }}>
            <div>
              <strong>{t('Could not load submitted work.')}</strong>
              <p>{state.error}</p>
              <div style={{ marginTop: 10 }}>
                <Button
                  type="button"
                  onClick={() => {
                    setState({ status: 'loading', data: null, error: '' })
                    setReloadTick(n => n + 1)
                  }}
                >
                  {t('Retry')}
                </Button>
              </div>
            </div>
          </div>
        )}

        {state.status === 'ready' && summary && (
          <>
            <div className="submission-summary-meta">
              {summary.companyName && (
                <span className="submission-summary-pill">
                  <Briefcase size={14} aria-hidden="true" />
                  <span>{summary.companyName}</span>
                </span>
              )}
              {submittedText && (
                <span className="submission-summary-pill">
                  <CalendarClock size={14} aria-hidden="true" />
                  <span>{t('Submitted at')}: {submittedText}</span>
                </span>
              )}
              <span className="submission-summary-pill">
                <FileCheck2 size={14} aria-hidden="true" />
                <span>{t('Attempt')} #{summary.attemptNumber || 1}</span>
              </span>
              {summary.cvFileName && (
                <span className="submission-summary-pill submission-summary-pill--cv">
                  <FileText size={14} aria-hidden="true" />
                  <span>{summary.cvFileName}</span>
                </span>
              )}
            </div>

            {Array.isArray(summary.tasks) && summary.tasks.length > 0 ? (
              <div className="submission-summary-tasks">
                {summary.tasks.map((task, idx) => {
                  const isQuiz = task.taskType === 'SCREENING_QUIZ'
                  return (
                    <article key={`${task.position || idx}-${task.taskTitle}`} className="submission-summary-card">
                      <header className="submission-summary-card-head">
                        {isQuiz ? <ClipboardCheck size={16} aria-hidden="true" /> : <FileCheck2 size={16} aria-hidden="true" />}
                        <strong>
                          {isQuiz ? t('Quick quiz for HR') : `${t('Task')} ${task.position ?? idx + 1}: ${task.taskTitle}`}
                        </strong>
                      </header>

                      {Array.isArray(task.deliverables) && task.deliverables.length > 0 && (
                        <div className="submission-summary-deliverables">
                          {task.deliverables.map((deliv, dIdx) => {
                            const safeHref = sanitizeHttpUrl(deliv.contentUrl)
                            return (
                              <div key={`${deliv.name}-${dIdx}`} className="submission-summary-item">
                                <span className="submission-summary-label">
                                  {deliv.name || t('Submission')} · {deliv.format}
                                </span>
                                {deliv.contentText && (
                                  <pre className="submission-summary-text">{deliv.contentText}</pre>
                                )}
                                {safeHref ? (
                                  <a className="submission-summary-link" href={safeHref} target="_blank" rel="noreferrer">
                                    <span>{safeHref}</span>
                                    <ExternalLink size={13} aria-hidden="true" />
                                  </a>
                                ) : deliv.contentUrl ? (
                                  <span className="cs-caption">{deliv.contentUrl}</span>
                                ) : null}
                                {deliv.fileName && (
                                  <span className="submission-summary-file">
                                    <FileText size={14} aria-hidden="true" />
                                    <span>{deliv.fileName}</span>
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}

                      {Array.isArray(task.quizAnswers) && task.quizAnswers.length > 0 && (
                        <dl className="submission-summary-quiz">
                          {task.quizAnswers.map((qa, qIdx) => (
                            <div key={`${qa.question}-${qIdx}`} className="submission-summary-quiz-row">
                              <dt>{qa.question || '—'}</dt>
                              <dd>{qa.answer || '—'}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </article>
                  )
                })}
              </div>
            ) : (
              <p className="cs-feedback" role="status">
                {t('CV application recorded for employer review.')}
              </p>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="button" variant="primary" onClick={onClose}>{t('Close')}</Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  )
}
