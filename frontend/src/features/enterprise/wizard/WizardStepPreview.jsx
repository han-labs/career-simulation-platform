import { useState } from 'react'
import { AlertTriangle, ArrowLeft, CheckCircle2, Copy, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import FormattedJobDescription from '../../simulations/components/FormattedJobDescription.jsx'
import { normalizeSkills, rubricTotalWeight, sanitizeResourceUrl } from './wizardUtils.js'

export default function WizardStepPreview({
  state,
  publishedInfo,
  savedDraftInfo,
  busy,
  onChange,
  onBack,
  onSaveDraft,
  onContinueEditing,
  onPublish,
}) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  const totalWeight = rubricTotalWeight(state.experienceRubric?.criteria)

  if (savedDraftInfo && !publishedInfo) {
    return (
      <div className="wizard-card" style={{ textAlign: 'center', justifyItems: 'center', padding: 40 }}>
        <CheckCircle2 size={44} color="#0072bd" aria-hidden="true" />
        <h2>{t('Job post saved!')}</h2>
        <p className="profile-muted" style={{ maxWidth: '52ch' }}>
          {t('Your job draft is saved in Job Posts. It stays private until you publish it for candidates.')}
        </p>
        <div className="wizard-footer-actions">
          <Button type="button" onClick={onContinueEditing}>
            {t('Continue editing')}
          </Button>
          <Link className="cs-button cs-button--primary" to="/enterprise">
            {t('Back to Job Posts')}
          </Link>
        </div>
      </div>
    )
  }

  if (publishedInfo) {
    const publicUrl = `${window.location.origin}/simulations/${encodeURIComponent(publishedInfo.slug)}`
    return (
      <div className="wizard-card" style={{ textAlign: 'center', justifyItems: 'center', padding: 40 }}>
        <CheckCircle2 size={44} color="#15803d" aria-hidden="true" />
        <h2>{t('Job post published!')}</h2>
        <p className="profile-muted" style={{ maxWidth: '52ch' }}>
          {t('Candidates can now view the job post, apply with their CV, and complete the practical job experience.')}
        </p>
        <div className="wizard-footer-actions">
          <Button
            type="button"
            icon={<Copy size={16} />}
            onClick={() => {
              navigator.clipboard?.writeText(publicUrl)
              setCopied(true)
            }}
          >
            {copied ? t('Link copied') : t('Copy job link')}
          </Button>
          <Link className="cs-button cs-button--secondary" to={`/simulations/${encodeURIComponent(publishedInfo.slug)}`}>
            <ExternalLink size={16} aria-hidden="true" />
            <span>{t('View public post')}</span>
          </Link>
          <Link className="cs-button cs-button--primary" to="/enterprise">
            {t('Back to Job Posts')}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="wizard-card">
      <div>
        <h2>{t('4. Preview & publish')}</h2>
        <p className="profile-muted">{t('Review the public job post and confirm publication rights before making it visible to candidates.')}</p>
      </div>

      <article className="wizard-task-card" style={{ background: '#ffffff' }}>
        <div className="wizard-pill-row">
          <span className="wizard-pill">{state.careerTrack}</span>
          {state.experienceLevel && <span className="wizard-pill">{state.experienceLevel}</span>}
          {state.workMode && <span className="wizard-pill">{state.workMode}</span>}
          {state.includeExperience !== false && (
            <span className="wizard-pill">{state.estimatedMinutes} {t('min')}</span>
          )}
        </div>
        <h3 style={{ margin: 0, color: '#103458', fontSize: '1.35rem' }}>{state.targetRole}</h3>
        <p style={{ margin: 0, color: '#475569' }}>
          {state.includeExperience === false ? (
            <strong>{t('CV Application · Direct HR review')}</strong>
          ) : (
            <>
              {t('Paired job experience')}: <strong>{state.experienceTitle || state.targetRole}</strong>
              {' · '}
              {state.tasks.length} {t('practical task(s)')}
              {state.screeningQuestions.length > 0 ? ` + ${t('Quick screening quiz')}` : ''}
            </>
          )}
        </p>
        <div>
          <strong>{t('Job description (JD)')}</strong>
          <div style={{ marginTop: 8 }}>
            <FormattedJobDescription value={state.jobDescription} />
          </div>
        </div>
        {normalizeSkills(state.skills).length > 0 && (
          <div>
            <strong>{t('Tech stack & skills')}</strong>
            <div className="wizard-pill-row" style={{ marginTop: 6 }}>
              {normalizeSkills(state.skills).map(skill => (
                <span key={skill} className="wizard-pill">{skill}</span>
              ))}
            </div>
          </div>
        )}
        {state.includeExperience !== false && state.tasks?.length > 0 && (
          <div>
            <strong>{t('Tasks & reference sources')}</strong>
            {state.researchAllowed === false && (
              <div className="wizard-warning-box" style={{ marginTop: 8 }}>
                <AlertTriangle size={16} aria-hidden="true" />
                <span>{t('Closed-book mode is active: external HTTPS links will stay hidden when candidates start the attempt.')}</span>
              </div>
            )}
            <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
              {state.tasks.map((tk, idx) => (
                <div key={tk.id || idx} className="wizard-task-card">
                  <strong>{idx + 1}. {tk.title}</strong>
                  {tk.workplaceContext && (
                    <p style={{ margin: 0, color: '#334155', fontSize: '0.875rem', whiteSpace: 'pre-wrap' }}>
                      {tk.workplaceContext}
                    </p>
                  )}
                  {tk.resources?.some(r => r.externalUrl || r.title) && (
                    <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '0.85rem' }}>
                      {tk.resources
                        .filter(r => r.externalUrl || r.title)
                        .map((r, rIdx) => (
                          <li key={r.id || rIdx}>
                            {r.externalUrl ? (
                              <a href={sanitizeResourceUrl(r.externalUrl) || r.externalUrl} target="_blank" rel="noreferrer">
                                {r.title || r.externalUrl}
                              </a>
                            ) : (
                              <span>{r.title}</span>
                            )}
                          </li>
                        ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        {state.includeExperience !== false && (
          <div>
            <strong>{t('Evaluation rubric')} ({totalWeight}%)</strong>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {(state.experienceRubric?.criteria || []).map((c, idx) => (
                <li key={idx}>{c.name} — {c.weightPercent}%</li>
              ))}
            </ul>
          </div>
        )}
      </article>

      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', fontWeight: 500 }}>
        <input
          type="checkbox"
          checked={state.provenanceReviewed}
          onChange={e => onChange({ ...state, provenanceReviewed: e.target.checked })}
        />
        <span>
          {t('I have reviewed the JD, experience content, assumptions, and publication rights.')}
          <span className="text-rose-500"> *</span>
        </span>
      </label>

      <div className="wizard-footer">
        <Button type="button" icon={<ArrowLeft size={16} />} onClick={onBack}>
          {t('Back')}
        </Button>
        <div className="wizard-footer-actions">
          {onSaveDraft && (
            <Button type="button" busy={busy} onClick={onSaveDraft}>
              {t('Save draft')}
            </Button>
          )}
          <Button
            type="button"
            variant="primary"
            busy={busy}
            disabled={!state.provenanceReviewed || (state.includeExperience !== false && totalWeight !== 100)}
            onClick={onPublish}
          >
            {t('Save & Publish')}
          </Button>
        </div>
      </div>
    </div>
  )
}
