import { Download, ExternalLink, FileText } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Dialog from '../../shared/ui/Dialog.jsx'
import { getCandidateCvHref, getCandidateCvInlineHref } from './recruitmentApi.js'

export default function CvPreviewModal({ candidateRow, candidateName, onClose }) {
  const { t } = useI18n()
  if (!candidateRow) return null

  const inlineHref = getCandidateCvInlineHref(candidateRow)
  const downloadHref = getCandidateCvHref(candidateRow)

  return (
    <Dialog
      className="enterprise-modal--lg cv-preview-modal"
      title={`${t('Candidate CV')} · ${candidateName || candidateRow.reference}`}
      description={candidateRow.applicantEmail || undefined}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      <div className="cv-preview-shell">
        <div className="cv-preview-toolbar">
          <div className="cv-preview-meta">
            <FileText size={16} aria-hidden="true" />
            <span>#{candidateRow.reference}</span>
          </div>
          {downloadHref && (
            <div className="cv-preview-actions">
              <a
                className="cs-button cs-button--secondary"
                href={inlineHref || downloadHref}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>{t('Open in new tab')}</span>
              </a>
              <a className="cs-button cs-button--primary" href={downloadHref} download>
                <Download size={14} aria-hidden="true" />
                <span>{t('Download PDF')}</span>
              </a>
            </div>
          )}
        </div>

        {inlineHref ? (
          <iframe
            className="cv-preview-frame"
            title={`${t('Candidate CV')} · ${candidateName || candidateRow.reference}`}
            src={inlineHref}
          />
        ) : (
          <p className="cs-feedback" role="status">
            {t('No PDF CV is available for this candidate.')}
          </p>
        )}

        <p className="cs-caption" style={{ margin: 0 }}>
          {t('If the browser does not render PDF inline, open it in a new tab or download the file.')}
        </p>
      </div>
    </Dialog>
  )
}
