import { ArrowLeft, ArrowRight, Check, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import { getQuizPresets } from './exploreTemplates.js'

function nextQuestionId(questions, prefix) {
  const used = new Set(questions.map(q => q.id))
  let idx = questions.length + 1
  while (used.has(`sq_${prefix}_${idx}`)) idx += 1
  return `sq_${prefix}_${idx}`
}

export default function WizardStepQuiz({
  state,
  onChange,
  stepError,
  onBack,
  onNext,
}) {
  const { t, locale } = useI18n()
  const questions = state.screeningQuestions || []
  const presets = getQuizPresets(locale)

  function addPreset(preset) {
    if (questions.some(q => q.question?.trim().toLowerCase() === preset.question.trim().toLowerCase())) {
      return
    }
    onChange({
      screeningQuestions: [
        ...questions,
        {
          id: nextQuestionId(questions, preset.key),
          question: preset.question,
          type: preset.type,
          options: [...(preset.options || [])],
          required: preset.required,
        },
      ],
    })
  }

  function updateQuestion(index, patch) {
    const next = questions.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    onChange({ screeningQuestions: next })
  }

  function addQuestion() {
    onChange({
      screeningQuestions: [
        ...questions,
        {
          id: nextQuestionId(questions, 'custom'),
          question: '',
          type: 'TEXT',
          options: [],
          required: true,
        },
      ],
    })
  }

  function removeQuestion(index) {
    onChange({
      screeningQuestions: questions.filter((_, idx) => idx !== index),
    })
  }

  function updateOption(qIndex, optIndex, value) {
    const target = questions[qIndex]
    const prevValue = (target.options || [])[optIndex]
    const nextOpts = [...(target.options || [])]
    nextOpts[optIndex] = value
    const patch = { options: nextOpts }
    if (target.correctOption && target.correctOption === prevValue) {
      patch.correctOption = value.trim() ? value : null
    }
    updateQuestion(qIndex, patch)
  }

  function addOption(qIndex) {
    const target = questions[qIndex]
    const nextOpts = [...(target.options || []), `${t('Option')} ${(target.options?.length || 0) + 1}`]
    updateQuestion(qIndex, { options: nextOpts })
  }

  function removeOption(qIndex, optIndex) {
    const target = questions[qIndex]
    const removedValue = (target.options || [])[optIndex]
    const nextOpts = (target.options || []).filter((_, idx) => idx !== optIndex)
    const patch = { options: nextOpts }
    if (target.correctOption && target.correctOption === removedValue) {
      patch.correctOption = null
    }
    updateQuestion(qIndex, patch)
  }

  return (
    <div className="wizard-card">
      <div className="wizard-quiz-header">
        <div>
          <h2>{t('Quick screening quiz')}</h2>
          <p className="profile-muted" style={{ margin: '4px 0 0' }}>
            {t('Optional answer key: mark a correct option for knowledge checks, or leave blank for HR logistics questions.')}
          </p>
        </div>
        <Button
          type="button"
          className="wizard-quiz-add-btn"
          icon={<Plus size={16} />}
          onClick={addQuestion}
        >
          {t('Add question')}
        </Button>
      </div>

      <div className="wizard-presets-box">
        <span className="wizard-presets-label">
          <Sparkles size={15} aria-hidden="true" />
          <span>{t('Quick question presets for HR')}</span>
        </span>
        <div className="wizard-preset-chips">
          {presets.map(preset => {
            const added = questions.some(q => q.question?.trim().toLowerCase() === preset.question.trim().toLowerCase())
            return (
              <button
                key={preset.key}
                type="button"
                className={`wizard-preset-chip${added ? ' is-added' : ''}`}
                disabled={added}
                onClick={() => addPreset(preset)}
              >
                {added ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                <span>{preset.chipLabel}</span>
              </button>
            )
          })}
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="wizard-task-card" style={{ textAlign: 'center' }}>
          <p className="profile-muted" style={{ margin: 0 }}>
            {t('No screening questions added yet. You can add questions or continue to Preview & publish.')}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {questions.map((question, qIndex) => (
            <section
              key={question.id || qIndex}
              className="wizard-task-card"
              aria-label={`${t('Question')} ${qIndex + 1}`}
            >
              <div className="wizard-quiz-question-top">
                <strong style={{ fontSize: '0.85rem', color: '#475569' }}>
                  {t('Question')} #{qIndex + 1}
                </strong>
                <Button
                  type="button"
                  aria-label={t('Remove question')}
                  icon={<Trash2 size={15} />}
                  onClick={() => removeQuestion(qIndex)}
                />
              </div>

              <div className="wizard-quiz-question-grid">
                <div className="wizard-field">
                  <label htmlFor={`quiz-question-${qIndex}`}>
                    {t('Question')} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id={`quiz-question-${qIndex}`}
                    type="text"
                    value={question.question || ''}
                    onChange={e => updateQuestion(qIndex, { question: e.target.value })}
                    placeholder={t('e.g. How many years of experience do you have with SQL?')}
                  />
                </div>

                <div className="wizard-field">
                  <label htmlFor={`quiz-type-${qIndex}`}>{t('Answer type')}</label>
                  <select
                    id={`quiz-type-${qIndex}`}
                    value={question.type || 'TEXT'}
                    onChange={e => {
                      const nextType = e.target.value
                      updateQuestion(qIndex, {
                        type: nextType,
                        correctOption: nextType === 'SINGLE_CHOICE' ? (question.correctOption ?? null) : null,
                        options:
                          nextType === 'SINGLE_CHOICE'
                            ? (question.options?.length ? question.options : [`${t('Option')} 1`, `${t('Option')} 2`])
                            : [],
                      })
                    }}
                  >
                    <option value="TEXT">{t('Short text')}</option>
                    <option value="SINGLE_CHOICE">{t('Single choice')}</option>
                  </select>
                </div>
              </div>

              {question.type === 'SINGLE_CHOICE' && (
                <div className="wizard-quiz-options">
                  <div className="wizard-quiz-options-head">
                    <span className="wizard-field-label">
                      {t('Choices')} <span className="text-rose-500">*</span>
                    </span>
                    <Button type="button" icon={<Plus size={14} />} onClick={() => addOption(qIndex)}>
                      {t('Add option')}
                    </Button>
                  </div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {(question.options || []).map((opt, optIdx) => {
                      const isCorrectKey = Boolean(opt.trim() && question.correctOption === opt)
                      return (
                        <div key={optIdx} className="wizard-quiz-option-row">
                          <input
                            type="text"
                            value={opt}
                            onChange={e => updateOption(qIndex, optIdx, e.target.value)}
                            placeholder={`${t('Option')} ${optIdx + 1}`}
                            aria-label={`${t('Option')} ${optIdx + 1}`}
                          />
                          <button
                            type="button"
                            className={`wizard-quiz-key-btn${isCorrectKey ? ' is-selected' : ''}`}
                            aria-pressed={isCorrectKey}
                            title={t('Mark correct answer (optional)')}
                            disabled={!opt.trim()}
                            onClick={() => updateQuestion(qIndex, { correctOption: isCorrectKey ? null : opt })}
                          >
                            <Check size={14} aria-hidden="true" />
                            <span>{isCorrectKey ? t('Correct') : t('Answer key')}</span>
                          </button>
                          {(question.options || []).length > 2 && (
                            <Button
                              type="button"
                              aria-label={t('Remove option')}
                              icon={<Trash2 size={14} />}
                              onClick={() => removeOption(qIndex, optIdx)}
                            />
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <label className="wizard-quiz-checkbox">
                <input
                  type="checkbox"
                  checked={question.required !== false}
                  onChange={e => updateQuestion(qIndex, { required: e.target.checked })}
                />
                <span>{t('Required')}</span>
              </label>
            </section>
          ))}
        </div>
      )}

      {stepError && (
        <div role="alert" className="wizard-warning-box">
          <span>{t(stepError)}</span>
        </div>
      )}

      <div className="wizard-footer">
        <Button type="button" icon={<ArrowLeft size={16} />} onClick={onBack}>
          {t('Back')}
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={Boolean(stepError)}
          icon={<ArrowRight size={16} />}
          onClick={onNext}
        >
          {t('Continue to preview')}
        </Button>
      </div>
    </div>
  )
}
