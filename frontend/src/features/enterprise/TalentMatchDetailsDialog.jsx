import { BarChart3, Check, CheckCircle2, ExternalLink, FileCheck2, Info, MailPlus } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import {
  FIT_TIER_CONFIG,
  isCandidateInvitedForJob,
  resolveMatchProvenance,
} from './talentMatchPresentation.js'

function barFillRatio(score, max) {
  if (!max || max <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((score / max) * 100)))
}

/**
 * Displays deterministic 3-pillar ATS match breakdown, CV vs. profile skill provenance,
 * and key match reasons for a candidate against the selected open job post.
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
  if (!candidate || !candidate.match) return null

  const match = candidate.match
  const tierCfg = FIT_TIER_CONFIG[match.fitTier] || FIT_TIER_CONFIG.EXPLORING
  const provenance = resolveMatchProvenance(candidate, match, selectedJob, t)
  const breakdown = match.breakdown
  const isInvited = isCandidateInvitedForJob(candidate, effectiveJobId, sessionInvited)
  const reasons = Array.isArray(match.reasons) ? match.reasons.filter(Boolean) : []
  const jobTitle = selectedJob?.title || selectedJob?.targetRole || t('Match details')
  const subtitle = [candidate.headline, candidate.schoolName, candidate.location]
    .filter(Boolean)
    .join(' · ')

  const pillars = breakdown
    ? [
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
    : []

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
              <span>{t('3-Pillar ATS Breakdown')}</span>
            </h3>
            <div className="talent-ats-bars">
              {pillars.map(pillar => {
                const ratio = barFillRatio(pillar.score, pillar.max)
                return (
                  <div key={pillar.key} className="talent-ats-bar-row">
                    <div className="talent-ats-bar-label">
                      <span>{pillar.label}</span>
                      <strong>
                        {pillar.max > 0 ? `${pillar.score} / ${pillar.max}` : t('No required skills listed for this job post.')}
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
    </Dialog>
  )
}
