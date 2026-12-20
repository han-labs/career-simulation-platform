import { ArrowRight, Sparkles } from 'lucide-react'
import { Link, useInRouterContext } from 'react-router-dom'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import { quizLabels } from '../data/profileMetadata.js'
import { buildQuizNarrative } from '../data/quizInterpretations.js'

function CareerQuizResult({ quizType, result, onRetake }) {
  const { t, locale } = useI18n()
  const inRouter = useInRouterContext()
  const quiz = quizLabels[quizType]
  const expectedCategories = quiz ? Object.keys(quiz.categories).sort().join('|') : ''
  const receivedCategories = Array.isArray(result?.scores) ? result.scores.map((item) => item?.category).sort().join('|') : ''
  const validScores = Array.isArray(result?.scores) && result.scores.every((item) => Number.isInteger(item?.score) && item.score >= 3 && item.score <= 15)
  if (!quiz || !result || result.quizType !== quizType || !validScores || receivedCategories !== expectedCategories) {
    return <section className="assessment-result assessment-result--empty"><h1>{t('Your results are unavailable')}</h1><p>{t('The saved result could not be read. You can take this quiz again.')}</p><button className="button button--primary" type="button" onClick={onRetake}>{t('Retake quiz')}</button></section>
  }
  const narrative = buildQuizNarrative({ quizType, scores: result.scores, topCategories: result.topCategories }, locale)
  return (
    <section className="assessment-result" aria-labelledby="career-quiz-result-title">
      <div className="assessment-result__summary">
        <span className="eyebrow">{t(quiz.title)}</span>
        <h1 id="career-quiz-result-title">
          {quizType === 'WORK_ACTIVITIES'
            ? t('Your work activity preference signals')
            : quizType === 'INTERESTS'
              ? t('Your interest signals')
              : t('Your self-reported strength signals')}
        </h1>
        <p className="assessment-result__interpretation">{t(quiz.statement)}</p>
        {narrative && (
          <div className="assessment-narrative-panel">
            <h2>{narrative.headline}</h2>
            <p>{narrative.narrative}</p>
            {narrative.suggestedRoles?.length > 0 && (
              <ul className="assessment-result__directions">
                {narrative.suggestedRoles.map(role => {
                  const target = `/simulations?q=${encodeURIComponent(role.query)}`
                  return (
                    <li key={role.label}>
                      {inRouter ? (
                        <Link className="assessment-direction-link" to={target}>
                          <span>{role.label}</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      ) : (
                        <a className="assessment-direction-link" href={target}>
                          <span>{role.label}</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </a>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="assessment-narrative-next">
              <Sparkles size={15} aria-hidden="true" />
              <span>{narrative.nextStep}</span>
            </p>
          </div>
        )}
        <div className="assessment-result__scores">
          <p>{t('Each category score is the sum of three responses on a 1–5 scale (3–15). Equal highest scores are shared signals.')}</p>
          <ul className="assessment-score-list">
            {result.scores.map(({ category, score }) => {
              const details = quiz.categories[category]
              if (!details || !Number.isInteger(score)) return null
              const isTop = result.topCategories?.includes(category)
              return <li className="assessment-score" key={category}>
                <div className="assessment-score__label"><span>{t(details[0])}{isTop ? ` · ${t('Highest signal')}` : ''}</span><strong>{score} / 15</strong></div>
                <p>{t(details[1])}</p>
                <div className="assessment-score__track" role="progressbar" aria-label={`${t(details[0])}: ${score} / 15`} aria-valuemin={0} aria-valuemax={15} aria-valuenow={score}><span style={{ width: `${Math.max(0, Math.min(100, score / 15 * 100))}%` }} /></div>
              </li>
            })}
          </ul>
        </div>
      </div>
      <div className="assessment-result__limitations">
        <h2>{t('Use this as a starting point')}</h2>
        <p>{t('This JobVibe self-reflection quiz is not a validated aptitude test, certification, or prediction of career success. Ratings reflect your answers today. Try a related task and decide what you want to explore further.')}</p>
      </div>
      <div className="assessment-result__actions"><button className="button button--primary" type="button" onClick={onRetake}>{t('Retake quiz')}</button></div>
    </section>
  )
}

export default CareerQuizResult
