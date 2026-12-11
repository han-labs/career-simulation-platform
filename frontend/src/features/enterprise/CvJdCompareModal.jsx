import { useMemo } from 'react'
import { CheckCircle2, FileSearch, FileText, Info } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Dialog from '../../shared/ui/Dialog.jsx'
import Button from '../../shared/ui/Button.jsx'

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function HighlightedSnippet({ text, matchedTerms = [] }) {
  const segments = useMemo(() => {
    const source = String(text || '')
    const terms = Array.isArray(matchedTerms)
      ? [...new Set(matchedTerms.map(t => String(t || '').trim()).filter(Boolean))].sort((a, b) => b.length - a.length)
      : []
    if (!source || !terms.length) return [{ matched: false, value: source }]

    const regex = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi')
    const out = []
    let last = 0
    let match = regex.exec(source)
    while (match) {
      if (match.index > last) {
        out.push({ matched: false, value: source.slice(last, match.index) })
      }
      out.push({ matched: true, value: match[0] })
      last = match.index + match[0].length
      match = regex.exec(source)
    }
    if (last < source.length) {
      out.push({ matched: false, value: source.slice(last) })
    }
    return out.length ? out : [{ matched: false, value: source }]
  }, [text, matchedTerms])

  return (
    <p className="ats-snippet-text">
      {segments.map((seg, idx) =>
        seg.matched ? (
          <mark key={idx} className="ats-highlight">
            {seg.value}
          </mark>
        ) : (
          <span key={idx}>{seg.value}</span>
        ),
      )}
    </p>
  )
}

export default function CvJdCompareModal({ evaluation, candidateName, onClose }) {
  const { t } = useI18n()
  if (!evaluation) return null

  const details = evaluation.cvMatchDetails || null
  const overall = details?.overallScore ?? evaluation.cvMatchPercent ?? 0
  const matched = details?.matchedKeywords ?? evaluation.cvMatchBreakdown?.matchedOnCv ?? []
  const partial = details?.partialKeywords ?? []
  const missing = details?.missingKeywords ?? evaluation.cvMatchBreakdown?.missingOnCvOrVerifyInWorkSample ?? []
  const jdHighlights = details?.jdHighlights ?? []
  const cvHighlights = details?.cvHighlights ?? []

  const factorBars = details
    ? [
        { key: 'req', label: t('Core skills (50%)'), value: details.requiredSkillsScore },
        { key: 'tools', label: t('Stack & tools (15%)'), value: details.secondaryToolsScore },
        { key: 'role', label: t('Role & level (20%)'), value: details.roleAlignmentScore },
        { key: 'depth', label: t('Project depth (15%)'), value: details.evidenceDepthScore },
      ].filter(item => Number.isFinite(item.value))
    : []

  return (
    <Dialog
      className="enterprise-modal--lg cv-jd-compare-modal"
      title={`${t('Compare CV & JD')} · ${candidateName || ''}`}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      <div className="ats-compare-body">
        <div className="ats-compare-summary">
          <div className="ats-compare-overall">
            <span className="cs-caption">{t('Weighted ATS Score')}</span>
            <strong>{overall}%</strong>
          </div>
          {factorBars.length > 0 && (
            <div className="ats-factor-bars">
              {factorBars.map(bar => (
                <div key={bar.key} className="ats-factor-row">
                  <div className="ats-factor-meta">
                    <span>{bar.label}</span>
                    <strong>{bar.value}%</strong>
                  </div>
                  <div className="ats-factor-track" aria-hidden="true">
                    <div className="ats-factor-fill" style={{ width: `${Math.max(0, Math.min(100, bar.value))}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {details?.methodologyNote && (
          <div className="ats-methodology-note">
            <Info size={16} aria-hidden="true" />
            <span>{details.methodologyNote}</span>
          </div>
        )}

        <section className="ats-keyword-matrix" aria-label={t('Keyword match breakdown')}>
          {matched.length > 0 && (
            <div>
              <strong>{t('Matched keywords')} ({matched.length})</strong>
              <div className="evidence-chip-list">
                {matched.map((item, idx) => (
                  <span key={`${item}-${idx}`} className="evidence-chip evidence-chip--match">{item}</span>
                ))}
              </div>
            </div>
          )}
          {partial.length > 0 && (
            <div>
              <strong>{t('Partial keywords')} ({partial.length})</strong>
              <div className="evidence-chip-list">
                {partial.map((item, idx) => (
                  <span key={`${item}-${idx}`} className="evidence-chip evidence-chip--gap">{item}</span>
                ))}
              </div>
            </div>
          )}
          {missing.length > 0 && (
            <div>
              <strong>{t('Missing / Verify in interview')} ({missing.length})</strong>
              <div className="evidence-chip-list">
                {missing.map((item, idx) => (
                  <span key={`${item}-${idx}`} className="evidence-chip evidence-chip--missing">{item}</span>
                ))}
              </div>
            </div>
          )}
        </section>

        <div className="ats-highlights-grid">
          <section className="ats-highlight-col" aria-label={t('JD Requirements Snippets')}>
            <header className="ats-col-head">
              <FileSearch size={16} aria-hidden="true" />
              <h3>{t('JD Requirements Snippets')}</h3>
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

          <section className="ats-highlight-col" aria-label={t('Matched CV Evidence Snippets')}>
            <header className="ats-col-head">
              <FileText size={16} aria-hidden="true" />
              <h3>{t('Matched CV Evidence Snippets')}</h3>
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
              <p className="cs-caption">{t('No highlighted CV lines extracted from PDF yet.')}</p>
            )}
          </section>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button type="button" variant="primary" onClick={onClose}>{t('Close')}</Button>
        </div>
      </div>
    </Dialog>
  )
}
