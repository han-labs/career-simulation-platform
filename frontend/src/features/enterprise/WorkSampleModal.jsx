import { useEffect, useState } from 'react'
import { ExternalLink, FileText } from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Dialog from '../../shared/ui/Dialog.jsx'
import Button from '../../shared/ui/Button.jsx'
import { flattenQuizQuestions, sanitizeHttpUrl } from './recruitmentApi.js'

export function QuizAnswersBlocks({ quizAnswers = [], emptyMessage }) {
  const { t } = useI18n()
  const flattened = flattenQuizQuestions(quizAnswers)
  if (flattened.length === 0) {
    return (
      <p className="cs-caption" style={{ margin: 0 }}>
        {emptyMessage || t('No screening quiz answers recorded.')}
      </p>
    )
  }
  return (
    <dl className="evidence-quiz-qa">
      {flattened.map((qa, idx) => (
        <div key={`${qa.question}-${idx}`} className="evidence-quiz-qa-row">
          <dt>{qa.question || '—'}</dt>
          <dd>{qa.answer || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function OriginalWorkBlocks({ originalWorkSample = [], quizAnswers = [], showQuiz = false }) {
  const { t } = useI18n()
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'grid', gap: 10 }}>
        <h4 className="evidence-subhead">{t('Candidate Original Job Explore Work')}</h4>
        {originalWorkSample?.length > 0 ? (
          originalWorkSample.map((task, idx) => {
            const taskNumber = task.position ?? task.taskPosition ?? idx + 1
            return (
              <article key={`${task.taskId || taskNumber}-${task.taskTitle}`} className="evidence-original-task">
                <strong>
                  {t('Task')} {taskNumber}: {task.taskTitle}
                </strong>
                {(task.deliverables || []).length === 0 ? (
                  <p className="cs-caption" style={{ margin: 0 }}>{t('No deliverable saved.')}</p>
                ) : (
                  (task.deliverables || []).map((deliv, dIdx) => {
                    const delivName = deliv.definitionName || deliv.name || t('Submission')
                    const safeHref = sanitizeHttpUrl(deliv.contentUrl)
                    return (
                      <div key={`${delivName}-${dIdx}`} className="evidence-deliverable-block">
                        <div className="evidence-deliverable-head">
                          <span className="evidence-deliverable-label">
                            {delivName} · {deliv.format}
                          </span>
                          {deliv.inspectionStatus === 'EXTRACTED_TEXT' && (
                            <span className="evidence-inspection-badge evidence-inspection-badge--extracted">
                              {t('AI Read (Text/PDF)')}
                            </span>
                          )}
                          {deliv.inspectionStatus === 'BINARY_MANUAL_REVIEW' && (
                            <span className="evidence-inspection-badge evidence-inspection-badge--manual">
                              {t('Binary File — Manual HR Review')}
                            </span>
                          )}
                        </div>
                        {deliv.contentText && (
                          <pre className="evidence-verbatim-text">{deliv.contentText}</pre>
                        )}
                        {safeHref ? (
                          <a
                            className="evidence-deliverable-link"
                            href={safeHref}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <ExternalLink size={14} aria-hidden="true" />
                            <span>{deliv.contentUrl}</span>
                          </a>
                        ) : deliv.contentUrl ? (
                          <span className="evidence-deliverable-file">{deliv.contentUrl}</span>
                        ) : null}
                        {(deliv.fileName || deliv.fileAssetId) && (
                          <span className="evidence-deliverable-file">
                            <FileText size={14} aria-hidden="true" />
                            <span>{deliv.fileName || `${t('Uploaded file')} #${deliv.fileAssetId}`}</span>
                          </span>
                        )}
                      </div>
                    )
                  })
                )}
              </article>
            )
          })
        ) : (
          <p className="cs-caption" style={{ margin: 0 }}>{t('No practical Explore submission recorded yet.')}</p>
        )}
      </div>

      {showQuiz && (
        <div style={{ display: 'grid', gap: 8 }}>
          <h4 className="evidence-subhead">{t('Quick screening quiz responses')}</h4>
          <QuizAnswersBlocks quizAnswers={quizAnswers} />
        </div>
      )}
    </div>
  )
}

export default function WorkSampleModal({ candidateRow, candidateName, onClose, onOpenEvaluation }) {
  const { t } = useI18n()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [evaluation, setEvaluation] = useState(null)

  useEffect(() => {
    if (!candidateRow?.reference) return undefined
    const controller = new AbortController()
    apiRequest(`/v2/enterprise/applications/${encodeURIComponent(candidateRow.reference)}/evaluation`, {
      signal: controller.signal,
    })
      .then(data => {
        if (!controller.signal.aborted) setEvaluation(data)
      })
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure.message || t('Could not load submitted work.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [candidateRow?.reference, t])

  if (!candidateRow) return null

  return (
    <Dialog
      className="enterprise-modal enterprise-modal--md"
      title={`${t('Submitted work')} — ${candidateName}`}
      description={[candidateRow.applicantEmail, candidateRow.applicantPhone].filter(Boolean).join(' · ')}
      closeLabel={t('Close')}
      onRequestClose={onClose}
      footer={
        <>
          <Button type="button" onClick={onClose}>{t('Close')}</Button>
          {onOpenEvaluation && (
            <Button type="button" variant="primary" onClick={() => { onClose(); onOpenEvaluation(candidateRow) }}>
              {t('Open Fit assessment')}
            </Button>
          )}
        </>
      }
    >
      {loading ? (
        <p role="status">{t('Loading candidate work sample…')}</p>
      ) : error ? (
        <p role="alert" className="enterprise-form-alert">{error}</p>
      ) : (
        <OriginalWorkBlocks
          originalWorkSample={evaluation?.originalWorkSample}
          quizAnswers={evaluation?.quizAnswers}
          showQuiz
        />
      )}
    </Dialog>
  )
}
