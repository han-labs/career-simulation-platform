import { X } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'

export default function VoiceRecorderBanner({
  phase,
  formattedElapsed,
  formattedMax,
  onStop,
  onCancel,
  allowCancelDuringTranscribe = true,
}) {
  const { t } = useI18n()

  if (phase === 'recording') {
    return (
      <div className="jobi-voice-feedback jobi-voice-feedback--recording">
        <div className="jobi-voice-live">
          <span className="jobi-voice-pulse" aria-hidden="true" />
          <span className="jobi-voice-wave" aria-hidden="true"><i /><i /><i /><i /><i /></span>
          <span role="status">{t('Recording…')}</span>
          <span className="jobi-voice-timer">{formattedElapsed} / {formattedMax}</span>
        </div>
        <div className="jobi-voice-notice-actions">
          <Button type="button" variant="primary" onClick={onStop}>{t('Stop')}</Button>
          <Button type="button" aria-label={t('Cancel voice input')} onClick={onCancel}>{t('Cancel')}</Button>
        </div>
      </div>
    )
  }

  if (phase === 'transcribing') {
    return (
      <div className="jobi-voice-feedback jobi-voice-feedback--transcribing">
        <div className="jobi-voice-live">
          <span className="jobi-voice-spinner" aria-hidden="true" />
          <span role="status">{t('Transcribing speech…')}</span>
        </div>
        {allowCancelDuringTranscribe && onCancel && (
          <Button
            type="button"
            className="student-icon-button"
            aria-label={t('Cancel voice input')}
            title={t('Cancel voice input')}
            icon={<X size={16} />}
            onClick={onCancel}
          />
        )}
      </div>
    )
  }

  return null
}
