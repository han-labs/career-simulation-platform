import { useState } from 'react'
import { BookmarkPlus, Check, Square, Volume2, X } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import { saveAgentMemorySuggestion } from './ttsPlayer.js'

const MEMORY_FIELD_LABELS = {
  goal: 'Career goal',
  preferredRole: 'Preferred role',
  preferredLocation: 'Preferred location',
}

export default function StudentMessageExtras({
  agentId,
  messageId,
  text,
  suggestions = [],
  ttsMode = 'DISABLED',
  ttsState = { id: null, status: 'idle', error: '' },
  onSpeak,
  onStopSpeech,
  onMemorySaved,
}) {
  const { t } = useI18n()
  const [chipState, setChipState] = useState({})
  const hasTts = Boolean(text && (ttsMode === 'BROWSER' || ttsMode === 'OPENAI'))
  const validSuggestions = Array.isArray(suggestions)
    ? suggestions.filter(item => item && item.field && item.value)
    : []

  if (!hasTts && validSuggestions.length === 0) return null

  const activeForThis = ttsState.id === messageId
  const speaking = activeForThis && (ttsState.status === 'playing' || ttsState.status === 'loading')
  const loadingAudio = activeForThis && ttsState.status === 'loading'
  const ttsError = activeForThis && ttsState.status === 'error' ? ttsState.error : ''

  async function saveSuggestion(index, suggestion) {
    setChipState(prev => ({ ...prev, [index]: { status: 'saving', error: '' } }))
    try {
      const saved = await saveAgentMemorySuggestion(agentId, suggestion)
      setChipState(prev => ({ ...prev, [index]: { status: 'saved', error: '' } }))
      onMemorySaved?.(saved)
    } catch (failure) {
      setChipState(prev => ({
        ...prev,
        [index]: { status: 'error', error: failure?.message || 'Could not save this preference right now.' },
      }))
    }
  }

  return (
    <>
      {hasTts && (
        <div className="student-bubble-tools">
          <Button
            type="button"
            className="student-tts-button"
            aria-pressed={speaking}
            aria-label={t(speaking ? 'Stop reading response' : 'Read response aloud')}
            busy={loadingAudio}
            icon={speaking ? <Square size={12} fill="currentColor" /> : <Volume2 size={14} />}
            onClick={() => (speaking ? onStopSpeech?.() : onSpeak?.(messageId, text))}
          >
            {t(speaking ? 'Stop' : 'Listen')}
          </Button>
        </div>
      )}
      {ttsError && <p className="student-tts-error" role="status">{t(ttsError)}</p>}

      {validSuggestions.length > 0 && (
        <div className="student-memory-suggestions" aria-label={t('Memory suggestions')}>
          {validSuggestions.map((item, index) => {
            const state = chipState[index] ?? { status: 'idle', error: '' }
            if (state.status === 'dismissed') return null
            const fieldLabel = MEMORY_FIELD_LABELS[item.field] ?? 'Preference'
            return (
              <div key={`${item.field}_${item.value}_${index}`} className="student-memory-chip">
                <div className="student-memory-chip__copy">
                  <strong>
                    {t('Remember preference')}: {t(fieldLabel)} — {item.value}
                  </strong>
                  {item.reason && <span>{item.reason}</span>}
                  {state.error && <span style={{ color: '#991b1b' }} role="alert">{t(state.error)}</span>}
                </div>
                <div className="student-memory-chip__actions">
                  {state.status === 'saved' ? (
                    <span className="reco-skill-chip">
                      <Check size={12} aria-hidden="true" />
                      <span>{t('Saved')}</span>
                    </span>
                  ) : (
                    <>
                      <Button
                        type="button"
                        className="student-text-button"
                        busy={state.status === 'saving'}
                        disabled={state.status === 'saving' || !agentId}
                        icon={<BookmarkPlus size={13} />}
                        onClick={() => saveSuggestion(index, item)}
                      >
                        {t('Save to Jobi memory')}
                      </Button>
                      <Button
                        type="button"
                        className="student-icon-button"
                        aria-label={t('Dismiss preference suggestion')}
                        title={t('Dismiss')}
                        disabled={state.status === 'saving'}
                        icon={<X size={14} />}
                        onClick={() => setChipState(prev => ({ ...prev, [index]: { status: 'dismissed', error: '' } }))}
                      />
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
