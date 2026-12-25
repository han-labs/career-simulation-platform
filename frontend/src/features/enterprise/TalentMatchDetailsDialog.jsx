import { useState } from 'react'
import {
  BarChart3,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileCheck2,
  FileSearch,
  FileText,
  Info,
  MailPlus,
  Sparkles,
} from 'lucide-react'
import { API_BASE_URL } from '../../shared/api/httpClient.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import HighlightedSnippet from './HighlightedSnippet.jsx'
import {
  FIT_TIER_CONFIG,
  isCandidateInvitedForJob,
  resolveMatchProvenance,
} from './talentMatchPresentation.js'

function barFillRatio(score, max) {
  if (!max || max <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((score / max) * 100)))
}

function buildPillars(breakdown, t) {
  if (!breakdown) return []
  if (typeof breakdown.qualificationMax === 'number' && breakdown.qualificationMax > 0) {
    return [
      {
        key: 'core-capability',
        label: t('Core Job Capability & Skills'),
        score: breakdown.skillScore ?? 0,
        max: breakdown.skillMax ?? 50,
      },
      {
        key: 'projects-nice',
        label: t('Projects, Experience & Nice-to-Have'),
        score: breakdown.contextScore ?? 0,
        max: breakdown.contextMax ?? 25,
      },
      {
        key: 'education-gpa',
        label: t('Education & GPA'),
        score: breakdown.qualificationScore ?? 0,
        max: breakdown.qualificationMax ?? 15,
      },
      {
        key: 'certifications-badges',
        label: t('Certifications, Awards & Badges'),
        score: breakdown.distinctionsScore ?? 0,
        max: breakdown.distinctionsMax ?? 10,
      },
    ]
  }
  return [
    {
      key: 'cv-fit',
      label: t('CV ↔ JD Core Fit'),
      score: breakdown.skillScore ?? 0,
      max: breakdown.skillMax ?? 0,
    },
    {
      key: 'profile-complement',
      label: t('Profile & Projects Complement'),
      score: breakdown.contextScore ?? 0,
      max: breakdown.contextMax ?? 0,
    },
    {
      key: 'readiness',
      label: t('Readiness & Badges'),
      score: breakdown.readinessScore ?? 0,
      max: breakdown.readinessMax ?? 0,
    },
  ]
}

/**
 * Displays holistic HR 4-dimension breakdown, standout signals, skill provenance,
 * and visual side-by-side CV <-> JD highlighted evidence comparison.
 */
export default function TalentMatchDetailsDialog({
  candidate,
  selectedJob,
  effectiveJobId = '',
  openJobs = [],
  sessionInvited,
  onClose,
  onInvite,
}) {
  const { t } = useI18n()
  const [activeTab, setActiveTab] = useState('breakdown')
  const [showFullCv, setShowFullCv] = useState(false)

  if (!candidate || !candidate.match) return null

  const match = candidate.match
  const tierCfg = FIT_TIER_CONFIG[match.fitTier] || FIT_TIER_CONFIG.EXPLORING
  const provenance = resolveMatchProvenance(candidate, match, selectedJob, t)
  const pillars = buildPillars(match.breakdown, t)
  const isInvited = isCandidateInvitedForJob(candidate, effectiveJobId, sessionInvited)
  const reasons = Array.isArray(match.reasons) ? match.reasons.filter(Boolean) : []
  const standoutSignals = Array.isArray(match.standoutSignals) ? match.standoutSignals.filter(Boolean) : []
  const niceToHaveMatched = Array.isArray(match.niceToHaveMatched) ? match.niceToHaveMatched.filter(Boolean) : []
  const jdHighlights = Array.isArray(match.jdHighlights) ? match.jdHighlights : []
  const cvHighlights = Array.isArray(match.cvHighlights) ? match.cvHighlights : []
  const primaryCv = Array.isArray(candidate.sharedCvs) && candidate.sharedCvs.length > 0
    ? candidate.sharedCvs[0]
    : null
  const inlineCvHref = primaryCv
    ? `${API_BASE_URL}/v2/public/candidate-profiles/${encodeURIComponent(candidate.publicKey)}/cvs/${encodeURIComponent(primaryCv.id)}?inline=true`
    : ''
  const jobTitle = selectedJob?.targetRole || selectedJob?.title || t('Match details')
  const subtitle = [candidate.headline, candidate.schoolName, candidate.location]
    .filter(Boolean)
    .join(' · ')

  return (
    <Dialog
      title={`${candidate.displayName} — ${jobTitle}`}
      description={subtitle || undefined}
      closeLabel={t('Close')}
      onRequestClose={onClose}
      wide
      className="talent-match-dialog"
      footer={(
        <>
          <Button type="button" variant="quiet" onClick={onClose}>
            {t('Close')}
          </Button>
          <a
            className="cs-button cs-button--secondary talent-profile-link"
            href={`/profiles/${encodeURIComponent(candidate.publicKey)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={13} aria-hidden="true" />
            <span>{t('View profile')}</span>
          </a>
          <Button
            type="button"
            variant={isInvited ? 'secondary' : 'primary'}
            icon={isInvited ? <Check size={13} /> : <MailPlus size={13} />}
            disabled={isInvited || !openJobs.length}
            onClick={() => onInvite(candidate)}
          >
            {t(isInvited ? 'Invited' : 'Invite')}
          </Button>
        </>
      )}
    >
      <div className="talent-match-dialog__body">
        <div
          className="talent-match-tabs"
          role="tablist"
          aria-label={t('Match details sections')}
        >
          <button
            type="button"
            role="tab"
            id="talent-match-tab-breakdown"
            aria-selected={activeTab === 'breakdown'}
            aria-controls="talent-match-panel-breakdown"
            className={`talent-match-tab${activeTab === 'breakdown' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('breakdown')}
          >
            <BarChart3 size={14} aria-hidden="true" />
            <span>{t('Match breakdown')}</span>
          </button>
          <button
            type="button"
            role="tab"
            id="talent-match-tab-compare"
            aria-selected={activeTab === 'compare'}
            aria-controls="talent-match-panel-compare"
            className={`talent-match-tab${activeTab === 'compare' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('compare')}
          >
            <FileSearch size={14} aria-hidden="true" />
            <span>{t('Compare CV & JD')}</span>
          </button>
        </div>

        {activeTab === 'breakdown' ? (
          <div
            role="tabpanel"
            id="talent-match-panel-breakdown"
            aria-labelledby="talent-match-tab-breakdown"
            className="talent-match-tabpanel"
          >
            <div className="talent-match-dialog__status">
              <span className={`talent-match-badge talent-match-badge--inline talent-match-badge--${tierCfg.cls}`}>
                <span className="talent-match-pct">
                  {match.matchPercent}% {t('Match')} · {t(tierCfg.label)}
                </span>
              </span>
              <span
                className={`talent-cv-status-pill${provenance.cvAnalyzed ? ' is-analyzed' : ' is-profile-only'}`}
              >
                {provenance.cvAnalyzed ? (
                  <FileCheck2 size={14} aria-hidden="true" />
                ) : (
                  <Info size={14} aria-hidden="true" />
                )}
                <span>
                  {t(provenance.cvAnalyzed ? 'CV analyzed' : 'No shared CV (profile-only)')}
                </span>
              </span>
            </div>

            {provenance.summaryLine && (
              <p className="talent-match-dialog__summary">{provenance.summaryLine}</p>
            )}

            {pillars.length > 0 && (
              <section className="talent-match-dialog__group">
                <h3 className="talent-match-dialog__heading">
                  <BarChart3 size={14} aria-hidden="true" />
                  <span>{t('4-Pillar ATS Breakdown')}</span>
                </h3>
                <div className="talent-ats-bars">
                  {pillars.map(pillar => {
                    const ratio = barFillRatio(pillar.score, pillar.max)
                    return (
                      <div key={pillar.key} className="talent-ats-bar-row">
                        <div className="talent-ats-bar-label">
                          <span>{pillar.label}</span>
                          <strong>
                            {pillar.max > 0
                              ? `${pillar.score} / ${pillar.max}`
                              : t('No required skills listed for this job post.')}
                          </strong>
                        </div>
                        <div className="talent-ats-bar-track" aria-hidden="true">
                          <div
                            className={`talent-ats-bar-fill${ratio >= 75 ? ' is-strong' : ''}`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}

            {standoutSignals.length > 0 && (
              <section className="talent-match-dialog__group">
                <h3 className="talent-match-dialog__heading">
                  <Sparkles size={14} aria-hidden="true" />
                  <span>{t('HR Standout Signals')}</span>
                </h3>
                <div className="talent-chip-list">
                  {standoutSignals.map(sig => (
                    <span key={sig} className="talent-standout-pill">{sig}</span>
                  ))}
                </div>
              </section>
            )}

            {provenance.matchedFromCv.length > 0 && (
              <section className="talent-match-dialog__group">
                <h3 className="talent-match-dialog__heading">
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <span>{t('Verified in CV')}</span>
                </h3>
                <div className="talent-chip-list">
                  {provenance.matchedFromCv.map(sk => (
                    <span key={sk} className="talent-chip talent-chip--matched">{sk}</span>
                  ))}
                </div>
              </section>
            )}

            {niceToHaveMatched.length > 0 && (
              <section className="talent-match-dialog__group">
                <h3 className="talent-match-dialog__heading">{t('Nice-to-have matched')}</h3>
                <div className="talent-chip-list">
                  {niceToHaveMatched.map(sk => (
                    <span key={sk} className="talent-chip talent-chip--nice">{sk}</span>
                  ))}
                </div>
              </section>
            )}

            {provenance.matchedFromProfileOnly.length > 0 && (
              <section className="talent-match-dialog__group">
                <h3 className="talent-match-dialog__heading">{t('Listed on profile only')}</h3>
                <div className="talent-chip-list">
                  {provenance.matchedFromProfileOnly.map(sk => (
                    <span key={sk} className="talent-chip talent-chip--profile-only">{sk}</span>
                  ))}
                </div>
              </section>
            )}

            {provenance.missingSkills.length > 0 && (
              <section className="talent-match-dialog__group">
                <h3 className="talent-match-dialog__heading">{t('Missing / to probe in interview')}</h3>
                <div className="talent-chip-list">
                  {provenance.missingSkills.map(sk => (
                    <span key={sk} className="talent-chip talent-chip--probe">{sk}</span>
                  ))}
                </div>
              </section>
            )}

            {reasons.length > 0 && (
              <section className="talent-match-dialog__group">
                <h3 className="talent-match-dialog__heading">{t('Key match reasons')}</h3>
                <ul className="talent-match-reasons-list">
                  {reasons.map((reason, idx) => (
                    <li key={`${idx}-${reason}`}>{reason}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        ) : (
          <div
            role="tabpanel"
            id="talent-match-panel-compare"
            aria-labelledby="talent-match-tab-compare"
            className="talent-match-tabpanel"
          >
            {primaryCv && (
              <div className="talent-compare-cv-bar">
                <span className="talent-compare-cv-name" title={primaryCv.title}>
                  <FileText size={15} aria-hidden="true" />
                  <span>{primaryCv.title}</span>
                </span>
                <div className="talent-compare-cv-actions">
                  <Button
                    type="button"
                    variant="secondary"
                    icon={<Eye size={14} />}
                    onClick={() => setShowFullCv(v => !v)}
                  >
                    {t(showFullCv ? 'Hide full CV' : 'Preview full CV')}
                  </Button>
                  <a
                    className="cs-button cs-button--quiet"
                    href={inlineCvHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    <span>{t('Open in new tab')}</span>
                  </a>
                </div>
              </div>
            )}

            {showFullCv && inlineCvHref && (
              <iframe
                className="shared-cv-preview-frame talent-compare-cv-frame"
                title={primaryCv ? `${t('Preview full CV')} · ${primaryCv.title}` : t('Preview full CV')}
                src={inlineCvHref}
              />
            )}

            <div className="ats-highlights-grid">
              <section className="ats-highlight-col" aria-label={t('JD Requirements')}>
                <header className="ats-col-head">
                  <FileSearch size={16} aria-hidden="true" />
                  <h3>{t('JD Requirements')}</h3>
                </header>
                {jdHighlights.length > 0 ? (
                  <div className="ats-snippet-list">
                    {jdHighlights.map((snip, idx) => (
                      <article key={idx} className="ats-snippet-card">
                        <HighlightedSnippet text={snip.text} matchedTerms={snip.matchedTerms} />
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="cs-caption">{t('No highlighted JD lines available yet.')}</p>
                )}
              </section>

              <section className="ats-highlight-col" aria-label={t('Candidate CV Evidence')}>
                <header className="ats-col-head">
                  <FileText size={16} aria-hidden="true" />
                  <h3>{t('Candidate CV Evidence')}</h3>
                </header>
                {cvHighlights.length > 0 ? (
                  <div className="ats-snippet-list">
                    {cvHighlights.map((snip, idx) => (
                      <article key={idx} className="ats-snippet-card ats-snippet-card--cv">
                        <HighlightedSnippet text={snip.text} matchedTerms={snip.matchedTerms} />
                        {Array.isArray(snip.matchedTerms) && snip.matchedTerms.length > 0 && (
                          <div className="ats-snippet-tags">
                            <CheckCircle2 size={13} aria-hidden="true" />
                            <span>{snip.matchedTerms.join(' · ')}</span>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="cs-caption">
                    {t(
                      provenance.cvAnalyzed
                        ? 'No matching CV snippets extracted.'
                        : 'No readable shared CV uploaded yet.',
                    )}
                  </p>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  )
}
