import { useEffect, useId, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Award,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  Compass,
  Info,
  Lightbulb,
  MapPin,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import Dialog from '../../../shared/ui/Dialog.jsx'
import {
  BREAKDOWN_FACTORS,
  formatRecommendationMeta,
  getFitTierMeta,
  normalizeBreakdownValue,
  normalizeScore,
} from '../utils/recommendationFormat.js'
import './recommendations.css'

export default function RecommendedJobsSection({
  enabled = false,
  limit = 4,
  variant = 'catalog',
}) {
  const { t, locale } = useI18n()
  const headingId = useId()
  const [collapsed, setCollapsed] = useState(false)
  const [refreshingAi, setRefreshingAi] = useState(false)
  const [aiError, setAiError] = useState('')
  const [modalSlug, setModalSlug] = useState('')
  const [reloadNonce, setReloadNonce] = useState(0)
  const [state, setState] = useState({ requestKey: '', status: 'idle', feed: null, errorMessage: '' })

  const requestKey = enabled ? `${limit}:${reloadNonce}` : ''

  useEffect(() => {
    if (!enabled) return
    let active = true

    apiRequest(`/v2/me/recommendations?limit=${encodeURIComponent(limit)}&refreshAi=false`)
      .then(result => {
        if (!active) return
        setState({ requestKey, status: 'ready', feed: result, errorMessage: '' })
        setAiError('')
      })
      .catch(failure => {
        if (!active) return
        setState(current => ({
          requestKey,
          status: 'error',
          feed: current.feed,
          errorMessage: failure?.status === 429
            ? 'Daily AI usage quota reached. Please try again later.'
            : 'Could not load personalized job recommendations right now.',
        }))
      })

    return () => {
      active = false
    }
  }, [enabled, limit, requestKey])

  if (!enabled) return null

  const loading = state.requestKey !== requestKey
  const feed = state.feed
  const loadError = state.requestKey === requestKey && state.status === 'error'
    ? (state.errorMessage || 'Could not load personalized job recommendations right now.')
    : ''
  const error = aiError || loadError

  async function refreshWithAi() {
    if (refreshingAi) return
    setRefreshingAi(true)
    setAiError('')
    try {
      const result = await apiRequest(`/v2/me/recommendations?limit=${encodeURIComponent(limit)}&refreshAi=true`)
      setState({ requestKey, status: 'ready', feed: result, errorMessage: '' })
    } catch (failure) {
      setAiError(
        failure?.status === 429
          ? 'Daily AI usage quota reached. Deterministic job matches remain available.'
          : 'Could not generate AI coaching insights right now. Showing your latest matches.',
      )
    } finally {
      setRefreshingAi(false)
    }
  }

  const items = Array.isArray(feed?.items) ? feed.items : []
  const compactVertical = variant === 'compact-vertical' || variant === 'profile'
  const horizontalLayout = variant === 'horizontal' || variant === 'catalog'
  const selectedItem = modalSlug ? (items.find(item => (item.slug || String(item.scenarioId)) === modalSlug) ?? null) : null
  const selectedMeta = selectedItem ? formatRecommendationMeta(selectedItem, t, locale) : null
  const selectedTier = selectedItem ? getFitTierMeta(selectedItem.fitTier) : null
  const selectedMatched = Array.isArray(selectedItem?.matchedSkills) ? selectedItem.matchedSkills : []
  const selectedMissing = Array.isArray(selectedItem?.missingSkills) ? selectedItem.missingSkills : []
  const selectedReasons = Array.isArray(selectedItem?.reasons) ? selectedItem.reasons : []
  const selectedSummary = selectedItem ? (selectedItem.aiReason || selectedReasons[0] || '') : ''
  const selectedBreakdown = selectedItem?.breakdown ?? null
  const selectedBreakdownVals = selectedBreakdown ? BREAKDOWN_FACTORS.map(([key]) => selectedBreakdown[key]) : []
  const selectedJobUrl = selectedItem ? `/simulations/${encodeURIComponent(selectedItem.slug)}` : ''

  return (
    <section
      className={[
        'reco-section',
        variant === 'dashboard' ? 'reco-section--dashboard' : '',
        compactVertical ? 'reco-section--compact-vertical' : '',
        horizontalLayout ? 'reco-section--horizontal' : '',
      ].filter(Boolean).join(' ')}
      aria-labelledby={headingId}
    >
      <div className="reco-section__header">
        <div className="reco-section__title-group">
          <span className="reco-section__icon" aria-hidden="true">
            <Sparkles size={18} />
          </span>
          <div className="reco-section__heading-copy">
            <h2 id={headingId}>{t('Recommended for you')}</h2>
            {!compactVertical && (
              <p className="reco-section__caption">
                {t('Match scores reflect your profile skills, preferences, activity and optional quiz signals. You decide what to explore.')}
              </p>
            )}
          </div>
        </div>

        <div className="reco-section__controls">
          <button
            type="button"
            className="reco-icon-btn"
            disabled={loading || refreshingAi}
            aria-busy={refreshingAi || undefined}
            aria-label={t('Refresh AI recommendations')}
            title={t('Refresh AI recommendations')}
            onClick={refreshWithAi}
          >
            <RefreshCw size={15} className={refreshingAi ? 'reco-spin' : undefined} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="reco-icon-btn reco-collapse-btn"
            aria-expanded={!collapsed}
            aria-label={t(collapsed ? 'Expand recommendations' : 'Collapse recommendations')}
            title={t(collapsed ? 'Expand recommendations' : 'Collapse recommendations')}
            onClick={() => setCollapsed(prev => !prev)}
          >
            <ChevronDown size={17} className={`reco-chevron ${collapsed ? 'reco-chevron--collapsed' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {error && (
            <div className="core-feedback core-feedback--error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <div>
                <p style={{ margin: 0 }}>{t(error)}</p>
              </div>
              {!feed && (
                <Button type="button" variant="secondary" onClick={() => setReloadNonce(n => n + 1)}>
                  {t('Try again')}
                </Button>
              )}
            </div>
          )}

          {loading && !feed && (
            <div role="status" aria-label={t('Finding IT jobs matched to your profile…')}>
              <p className="reco-section__caption" style={{ marginBottom: 10 }}>
                {t('Finding IT jobs matched to your profile…')}
              </p>
              <div className="reco-skeleton-grid" aria-hidden="true">
                <div className="reco-skeleton-card" />
                {!compactVertical && (
                  <>
                    <div className="reco-skeleton-card" />
                    <div className="reco-skeleton-card" />
                  </>
                )}
              </div>
            </div>
          )}

          {feed && (feed.coldStart || items.length === 0) && (
            <div className="reco-cold-start">
              <div className="reco-cold-start__copy">
                <strong>
                  {t(items.length === 0
                    ? 'Build your skill signals to unlock tailored IT matches'
                    : 'Add a few more skills to sharpen your fit rankings')}
                </strong>
                <p>
                  {t('Add your target skills in your profile or take the optional Career Quiz so JobVibe can highlight why each role fits.')}
                </p>
              </div>
              <div className="reco-cold-start__actions">
                <Link className="cs-button cs-button--secondary" to="/dashboard">
                  {t('Add skills in profile')}
                </Link>
                <Link className="cs-button cs-button--ghost" to="/assessment">
                  {t('Take Career Quiz (optional)')}
                </Link>
              </div>
            </div>
          )}

          {items.length > 0 && (
            <div className="reco-grid">
              {items.map(item => {
                const itemKey = item.slug || String(item.scenarioId)
                const score = normalizeScore(item.matchScore)
                const tierMeta = getFitTierMeta(item.fitTier)
                const meta = formatRecommendationMeta(item, t, locale)
                const matched = Array.isArray(item.matchedSkills) ? item.matchedSkills : []
                const reasons = Array.isArray(item.reasons) ? item.reasons : []
                const summaryReason = item.aiReason || reasons[0] || ''
                const jobUrl = `/simulations/${encodeURIComponent(item.slug)}`
                const skillLimit = compactVertical ? 2 : 3

                return (
                  <article key={itemKey} className="reco-card">
                    <div className="reco-card__top">
                      <span className={`reco-badge reco-badge--${tierMeta.tone}`}>
                        {tierMeta.tone === 'strong' ? (
                          <CheckCircle2 size={13} aria-hidden="true" />
                        ) : tierMeta.tone === 'good' ? (
                          <Award size={13} aria-hidden="true" />
                        ) : (
                          <Compass size={13} aria-hidden="true" />
                        )}
                        <span>{score}% · {t(tierMeta.label)}</span>
                      </span>
                      {item.alreadyApplied && (
                        <span className="reco-applied-pill">{t('Applied')}</span>
                      )}
                    </div>

                    <div className="reco-card__headline">
                      <h3 className="reco-card__title">
                        <Link to={jobUrl}>{meta.title}</Link>
                      </h3>
                      {meta.company && <p className="reco-card__company">{meta.company}</p>}
                    </div>

                    <div className="reco-card__meta">
                      {meta.location && (
                        <span>
                          <MapPin size={13} aria-hidden="true" />
                          <span>{meta.location}</span>
                        </span>
                      )}
                      {meta.workMode && meta.workMode.toLowerCase() !== meta.location.toLowerCase() && (
                        <span>
                          <BriefcaseBusiness size={13} aria-hidden="true" />
                          <span>{meta.workMode}</span>
                        </span>
                      )}
                      {meta.salary && <strong>{meta.salary}</strong>}
                    </div>

                    {matched.length > 0 && (
                      <div className="reco-card__skills" aria-label={t('Matched skills')}>
                        {matched.slice(0, skillLimit).map(skill => (
                          <span key={skill} className="reco-skill-chip">{skill}</span>
                        ))}
                        {matched.length > skillLimit && (
                          <span className="reco-signal-pill">+{matched.length - skillLimit}</span>
                        )}
                      </div>
                    )}

                    {summaryReason && (
                      <p className="reco-card__reason">{summaryReason}</p>
                    )}

                    {!compactVertical && item.exploreTip && (
                      <p className="reco-card__tip">
                        <Lightbulb size={13} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 5 }} />
                        {item.exploreTip}
                      </p>
                    )}

                    <div className="reco-card__footer">
                      <button
                        type="button"
                        className="reco-why-btn"
                        aria-haspopup="dialog"
                        onClick={() => setModalSlug(itemKey)}
                      >
                        <Info size={14} aria-hidden="true" />
                        <span>{t('Why this job?')}</span>
                      </button>

                      <Link className="cs-button cs-button--secondary" to={jobUrl}>
                        <span>{t('View job')}</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}

      {selectedItem && selectedMeta && selectedTier && (
        <Dialog
          title={selectedMeta.title}
          description={[selectedMeta.company, selectedMeta.location, selectedMeta.salary].filter(Boolean).join(' · ') || t('Match breakdown')}
          closeLabel={t('Close')}
          onRequestClose={() => setModalSlug('')}
          className="reco-why-dialog"
          wide
          footer={(
            <>
              <Button type="button" variant="quiet" onClick={() => setModalSlug('')}>
                {t('Close')}
              </Button>
              <Link className="cs-button cs-button--primary" to={selectedJobUrl} onClick={() => setModalSlug('')}>
                <span>{t('View job')}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </>
          )}
        >
          <div className="reco-breakdown">
            <div className="reco-card__top">
              <span className={`reco-badge reco-badge--${selectedTier.tone}`}>
                {selectedTier.tone === 'strong' ? (
                  <CheckCircle2 size={13} aria-hidden="true" />
                ) : selectedTier.tone === 'good' ? (
                  <Award size={13} aria-hidden="true" />
                ) : (
                  <Compass size={13} aria-hidden="true" />
                )}
                <span>{normalizeScore(selectedItem.matchScore)}% · {t(selectedTier.label)}</span>
              </span>
              {selectedItem.alreadyApplied && (
                <span className="reco-applied-pill">{t('Applied')}</span>
              )}
            </div>

            {selectedSummary && (
              <p className="reco-card__reason">{selectedSummary}</p>
            )}

            {selectedItem.exploreTip && (
              <p className="reco-card__tip">
                <Lightbulb size={13} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 5 }} />
                {selectedItem.exploreTip}
              </p>
            )}

            {selectedMatched.length > 0 && (
              <div className="reco-breakdown__group">
                <p className="reco-breakdown__group-title">{t('Matched skills')}</p>
                <div className="reco-card__skills">
                  {selectedMatched.map(skill => (
                    <span key={skill} className="reco-skill-chip">{skill}</span>
                  ))}
                </div>
              </div>
            )}

            {selectedMissing.length > 0 && (
              <div className="reco-breakdown__group">
                <p className="reco-breakdown__group-title">{t('Skills to build or prove')}</p>
                <div className="reco-card__skills">
                  {selectedMissing.map(skill => (
                    <span key={skill} className="reco-skill-chip reco-skill-chip--missing">{skill}</span>
                  ))}
                </div>
              </div>
            )}

            {selectedReasons.length > 0 && (
              <div className="reco-breakdown__group">
                <p className="reco-breakdown__group-title">{t('Key match signals')}</p>
                <ul className="reco-reasons-list">
                  {selectedReasons.map((reason, idx) => (
                    <li key={`${idx}_${reason}`}>{reason}</li>
                  ))}
                </ul>
              </div>
            )}

            {selectedBreakdown && (
              <div className="reco-breakdown__group">
                <p className="reco-breakdown__group-title">{t('Score breakdown')}</p>
                <div className="reco-bars">
                  {BREAKDOWN_FACTORS.map(([key, label]) => {
                    const pct = normalizeBreakdownValue(selectedBreakdown[key], selectedBreakdownVals)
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
        </Dialog>
      )}
    </section>
  )
}
