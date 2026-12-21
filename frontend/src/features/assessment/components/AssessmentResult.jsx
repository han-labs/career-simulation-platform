import { ArrowRight, Compass, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import { riasecDescriptions } from '../data/mockQuestions.js'
import { buildQuizNarrative } from '../data/quizInterpretations.js'

const dimensionOrder = ['R', 'I', 'A', 'S', 'E', 'C']

const directionSearchTerms = {
  'Cloud Infrastructure': 'Cloud',
  'Hardware Engineering': 'Engineering',
  'Network Administration': 'Security',
  'Data Science': 'Data',
  'Cybersecurity Research': 'Security',
  'Algorithm Design': 'Backend',
  'UI/UX Design': 'Frontend',
  'Frontend Development': 'Frontend',
  'Game Design': 'Frontend',
  'Developer Advocacy': 'Software',
  'IT Teaching': 'Support',
  'User Research': 'Product',
  'Product Management': 'Product',
  'Tech Sales': 'Presales',
  'IT Leadership': 'Product',
  'Quality Assurance': 'QA',
  'Database Administration': 'Data',
  'DevOps Compliance': 'DevOps',
}

function RiasecRadarChart({ orderedScores, t }) {
  const size = 280
  const center = size / 2
  const radius = 92
  const ringLevels = [0.25, 0.5, 0.75, 1]

  function pointAt(index, scale) {
    const angle = (-Math.PI / 2) + (index * ((2 * Math.PI) / dimensionOrder.length))
    return [
      center + Math.cos(angle) * radius * scale,
      center + Math.sin(angle) * radius * scale,
    ]
  }

  const normalized = orderedScores.map(({ dimension, score, min, max }) => {
    const pct = Math.max(0.08, (score - min) / (max - min))
    return { dimension, score, min, max, pct }
  })

  const polygonPoints = normalized
    .map((item, idx) => pointAt(idx, item.pct).map(n => n.toFixed(1)).join(','))
    .join(' ')

  return (
    <div className="assessment-radar-wrap">
      <svg
        className="assessment-radar-svg"
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={t('RIASEC interest radar chart')}
      >
        <title>{t('RIASEC interest radar chart')}</title>
        {ringLevels.map(level => {
          const pts = dimensionOrder
            .map((_, idx) => pointAt(idx, level).map(n => n.toFixed(1)).join(','))
            .join(' ')
          return (
            <polygon
              key={level}
              points={pts}
              fill={level === 1 ? 'rgba(241, 245, 249, 0.55)' : 'none'}
              stroke="#cbd5e1"
              strokeWidth="1"
              strokeDasharray={level < 1 ? '3 3' : undefined}
            />
          )
        })}

        {dimensionOrder.map((dim, idx) => {
          const [vx, vy] = pointAt(idx, 1)
          const [lx, ly] = pointAt(idx, 1.24)
          return (
            <g key={dim}>
              <line x1={center} y1={center} x2={vx} y2={vy} stroke="#cbd5e1" strokeWidth="1" />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="central"
                className="assessment-radar-label"
              >
                {dim}
              </text>
            </g>
          )
        })}

        <polygon
          points={polygonPoints}
          fill="rgba(0, 114, 189, 0.20)"
          stroke="#0072bd"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {normalized.map((item, idx) => {
          const [px, py] = pointAt(idx, item.pct)
          return (
            <circle
              key={item.dimension}
              cx={px}
              cy={py}
              r="4.5"
              fill="#0072bd"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          )
        })}
      </svg>
    </div>
  )
}

function AssessmentResult({ result, onRestart, onBrowseAll = null, titleAs: Title = 'h1', disabled = false }) {
  const { t, locale } = useI18n()
  const scores = Array.isArray(result?.scores) ? result.scores : []
  // Legacy questionnaires have seven items per dimension; v2 supplies pinned ranges.
  const validScores = scores.map(s => ({ ...s, min: s.min ?? 7, max: s.max ?? 35 })).filter(
    ({ dimension, score, min, max }) => riasecDescriptions[dimension] &&
      [score, min, max].every(Number.isFinite) && max > min && score >= min && score <= max,
  )
  const hasSixUniqueDimensions =
    validScores.length === dimensionOrder.length &&
    new Set(validScores.map(({ dimension }) => dimension)).size === dimensionOrder.length

  if (!hasSixUniqueDimensions) {
    return (
      <section className="assessment-result assessment-result--empty" aria-labelledby="assessment-result-title">
        <Title id="assessment-result-title">{t('Your results are unavailable')}</Title>
        <p>{t('The result is incomplete. You can return and take the assessment again.')}</p>
        <button className="button button--secondary" type="button" disabled={disabled} onClick={onRestart}>{t('Retake assessment')}</button>
      </section>
    )
  }

  const orderedScores = [...validScores].sort(
    (left, right) => dimensionOrder.indexOf(left.dimension) - dimensionOrder.indexOf(right.dimension),
  )
  const topThree = [...orderedScores].sort((a, b) => b.score - a.score).slice(0, 3)
  const strongestScore = Math.max(...orderedScores.map(({ score }) => score))
  const strongestDimensions = orderedScores.filter(({ score }) => score === strongestScore)
  const explorationDirections = [...new Set(
    strongestDimensions.flatMap(({ dimension }) => riasecDescriptions[dimension].directions),
  )]
  const narrative = buildQuizNarrative({
    assessmentTypeCode: 'RIASEC',
    scores: orderedScores,
    resultData: { topDimensions: strongestDimensions.map(d => d.dimension) },
  }, locale)

  return (
    <section className="assessment-result assessment-result--enhanced" aria-labelledby="assessment-result-title">
      <div className="assessment-result__summary assessment-result__hero-card">
        <div className="assessment-result__hero-top">
          <div>
            <span className="eyebrow">{t('RIASEC results')}</span>
            <Title id="assessment-result-title" className="assessment-profile__title">
              {t(strongestDimensions.length > 1 ? 'Your strongest interest signals' : 'Your strongest interest signal')}
            </Title>
          </div>
          <div className="assessment-holland-box" aria-label={t('Top three interest code')}>
            <span className="assessment-holland-caption">{t('Top Holland profile')}</span>
            <strong className="assessment-holland-code">{topThree.map(item => item.dimension).join(' · ')}</strong>
          </div>
        </div>

        <div className="assessment-result__strongest" aria-label={t('Highest-scoring interest dimensions')}>
          {strongestDimensions.map(({ dimension }) => {
            const info = riasecDescriptions[dimension]
            return <span className="assessment-result__badge" key={dimension} style={{ color: info.color, backgroundColor: info.bgColor }}>{t(info.name)}</span>
          })}
        </div>
        <p className="assessment-result__interpretation">
          {strongestDimensions.map(({ dimension }) => t(riasecDescriptions[dimension].description)).join(' ')}
        </p>

        {narrative && (
          <div className="assessment-narrative-panel">
            <h3>{narrative.headline}</h3>
            <p>{narrative.narrative}</p>
            <p className="assessment-narrative-strengths">{narrative.strengthsNote}</p>
            <p className="assessment-narrative-next">
              <Sparkles size={15} aria-hidden="true" />
              <span>{narrative.nextStep}</span>
            </p>
          </div>
        )}

        <h2>
          <Compass size={18} aria-hidden="true" />
          <span>{t('Directions to explore')}</span>
        </h2>
        <ul className="assessment-result__directions">
          {explorationDirections.map(direction => {
            const queryTerm = directionSearchTerms[direction]
            const targetUrl = queryTerm ? `/simulations?q=${encodeURIComponent(queryTerm)}` : '/simulations'
            return (
              <li key={direction}>
                <Link className="assessment-direction-link" to={targetUrl}>
                  <span>{t(direction)}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </li>
            )
          })}
        </ul>
        <p className="assessment-result__next-step">
          <Sparkles size={15} aria-hidden="true" />
          <span>{t('Try an IT simulation to experience a sample task, then reflect on how it felt to you.')}</span>
        </p>
      </div>

      <div className="assessment-result__scores">
        <div className="assessment-result__scores-heading">
          <div>
            <h2>{t('Your six interest dimensions')}</h2>
            <p>{t('Each score is the sum of your answers. Ranges depend on the questions in this version.')}</p>
          </div>
          <Link className="button button--secondary" to="/simulations">{t('Explore IT simulations')}</Link>
        </div>

        <div className="assessment-visual-grid">
          <RiasecRadarChart orderedScores={orderedScores} t={t} />
          <ul className="assessment-score-list">
            {orderedScores.map(({ dimension, score, min, max }) => {
              const info = riasecDescriptions[dimension]
              const percentage = ((score - min) / (max - min)) * 100
              const pctRounded = Math.round(percentage)
              return (
                <li className="assessment-score" key={dimension}>
                  <div className="assessment-score__label">
                    <span className="assessment-score__name">
                      <em className="assessment-score__dim-code">{dimension}</em>
                      <span>{t(info.name)}</span>
                    </span>
                    <strong>{score} / {max} <small>({min}–{max} · {pctRounded}%)</small></strong>
                  </div>
                  <div className="assessment-score__track" role="progressbar" aria-label={t(info.name)} aria-valuemin={min} aria-valuemax={max} aria-valuenow={score}>
                    <span style={{ width: `${percentage}%`, backgroundColor: info.color }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      <div className="assessment-result__limitations">
        <h2>{t('Keep your results in perspective')}</h2>
        <p>{t('This is a self-reflection tool, not a psychological diagnosis or a measure of ability. The scores do not determine whether a career is right for you or predict your future. Your interests may change as you gain experience.')}</p>
      </div>

      <div className="assessment-result__actions">
        {onBrowseAll && (
          <button className="button button--secondary" type="button" disabled={disabled} onClick={onBrowseAll}>{t('All quizzes')}</button>
        )}
        <button className="button button--primary" type="button" disabled={disabled} onClick={onRestart}>{t('Retake assessment')}</button>
      </div>
    </section>
  )
}

export default AssessmentResult
