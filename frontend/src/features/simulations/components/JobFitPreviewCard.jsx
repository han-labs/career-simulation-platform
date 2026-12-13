import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import {
  BREAKDOWN_FACTORS,
  getFitTierMeta,
  normalizeBreakdownValue,
  normalizeScore,
} from '../utils/recommendationFormat.js'
import './recommendations.css'

export default function JobFitPreviewCard({ slug, role }) {
  const { t } = useI18n()
  const isStudent = role === 'STUDENT'
  const isOtherSignedIn = Boolean(role) && !isStudent
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)
  const [state, setState] = useState({ requestKey: '', status: 'idle', preview: null })

  const requestKey = isStudent && slug ? `${slug}:${retryNonce}` : ''

  useEffect(() => {
    if (!requestKey) return
    let active = true

    apiRequest(`/v2/scenarios/${encodeURIComponent(slug)}/fit-preview`)
      .then(data => {
        if (!active) return
        setState({ requestKey, status: 'ready', preview: data })
      })
      .catch(() => {
        if (!active) return
        setState({ requestKey, status: 'error', preview: null })
      })

    return () => {
      active = false
    }
  }, [slug, requestKey])

  if (isOtherSignedIn) return null

  if (!isStudent) {
    return (
      <section className="job-sidebar-card fit-preview-card" aria-label={t('Your quick fit preview')}>
        <div className="fit-preview-header">
          <h2>
            <Sparkles size={16} aria-hidden="true" />
            <span>{t('Your quick fit preview')}</span>
          </h2>
        </div>
        <p className="reco-section__caption">
          {t('Sign in as a candidate to see how your skills, preferences, and quiz profile align with this role.')}
        </p>
        <Link className="cs-button cs-button--secondary" to="/account">
          {t('Sign in to preview fit')}
        </Link>
      </section>
    )
  }

  const loading = state.requestKey !== requestKey
  const error = state.requestKey === requestKey && state.status === 'error'
  const preview = state.requestKey === requestKey && state.status === 'ready' ? state.preview : null

  const score = normalizeScore(preview?.matchScore)
  const tierMeta = getFitTierMeta(preview?.fitTier)
  const matched = Array.isArray(preview?.matchedSkills) ? preview.matchedSkills : []
  const missing = Array.isArray(preview?.missingSkills) ? preview.missingSkills : []
  const reasons = Array.isArray(preview?.reasons) ? preview.reasons : []
  const breakdown = preview?.breakdown ?? null
  const allBreakdownVals = breakdown ? BREAKDOWN_FACTORS.map(([key]) => breakdown[key]) : []

  return (
    <section className="job-sidebar-card fit-preview-card" aria-label={t('Your quick fit preview')}>
      <div className="fit-preview-header">
        <h2>
          <Sparkles size={16} aria-hidden="true" />
          <span>{t('Your quick fit preview')}</span>
        </h2>
        {preview?.alreadyApplied && (
          <span className="reco-applied-pill">{t('Applied')}</span>
        )}
      </div>

      {loading && (
        <p className="reco-section__caption" role="status">
          {t('Calculating your quick fit preview…')}
        </p>
      )}

      {error && (
        <div className="fit-preview-section" role="alert">
          <p className="reco-section__caption" style={{ color: '#991b1b', display: 'flex', alignItems: 'center', gap: 6 }}>
            <AlertCircle size={15} aria-hidden="true" />
            <span>{t('Could not load your fit preview.')}</span>
          </p>
          <Button type="button" variant="secondary" onClick={() => setRetryNonce(n => n + 1)}>
            {t('Try again')}
          </Button>
        </div>
      )}

      {preview && (
        <>
          <div className="fit-preview-score-row">
            <span className="fit-preview-score-value">{score}%</span>
            <span className={`reco-badge reco-badge--${tierMeta.tone}`}>
              {tierMeta.tone === 'strong' ? (
                <CheckCircle2 size={13} aria-hidden="true" />
              ) : tierMeta.tone === 'good' ? (
                <Award size={13} aria-hidden="true" />
              ) : (
                <Compass size={13} aria-hidden="true" />
              )}
              <span>{t(tierMeta.label)}</span>
            </span>
          </div>

          {preview.coldStart && (
            <p className="reco-section__caption">
              {t('Add technical skills in your profile to make this fit estimate more specific.')}{' '}
              <Link to="/dashboard">{t('Edit skills')}</Link>
            </p>
          )}

          {matched.length > 0 && (
            <div className="fit-preview-section">
              <h3>{t('Matched skills')}</h3>
              <div className="reco-card__skills">
                {matched.map(skill => (
                  <span key={skill} className="reco-skill-chip">{skill}</span>
                ))}
              </div>
            </div>
          )}

          {missing.length > 0 && (
            <div className="fit-preview-section">
              <h3>{t('Skills you can demonstrate in Job Explore')}</h3>
              <div className="reco-card__skills">
                {missing.map(skill => (
                  <span key={skill} className="reco-skill-chip reco-skill-chip--missing">{skill}</span>
                ))}
              </div>
            </div>
          )}

          {reasons.length > 0 && (
            <ul className="reco-reasons-list">
              {reasons.slice(0, 3).map((reason, idx) => (
                <li key={`${idx}_${reason}`}>{reason}</li>
              ))}
            </ul>
          )}

          {breakdown && (
            <div>
              <button
                type="button"
                className="reco-why-btn"
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen(prev => !prev)}
              >
                <span>{t('Score breakdown')}</span>
                {detailsOpen ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
              </button>

              {detailsOpen && (
                <div className="reco-breakdown" style={{ marginTop: 10 }}>
                  <div className="reco-bars">
                    {BREAKDOWN_FACTORS.map(([key, label]) => {
                      const pct = normalizeBreakdownValue(breakdown[key], allBreakdownVals)
                      return (
                        <div key={key} className="reco-bar-row">
                          <div className="reco-bar-label">
                            <span>{t(label)}</span>
                            <strong>{pct}%</strong>
                          </div>
                          <div className="reco-bar-track" aria-hidden="true">
                            <div
                              className={`reco-bar-fill ${pct >= 75 ? 'reco-bar-fill--strong' : ''}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
