import { useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, X } from 'lucide-react'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import FeedbackPanel from '../../../shared/ui/FeedbackPanel.jsx'
import { ModelConnectionDialog, SavedModelTest } from './AgentModelControls.jsx'

const PROVIDER_LABELS = { gemini: 'Gemini', openai: 'OpenAI', groq: 'Groq' }

export default function AgentModelPriority({ models, keys, onChange, onRegistered, error }) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(null)
  const secure = window.isSecureContext !== false
  const rows = keys.filter(Boolean)
  const primary = models.find(model => model.key === rows[0])

  function move(from, to) {
    const next = [...rows]
    next.splice(to, 0, next.splice(from, 1)[0])
    onChange(next)
  }

  return <fieldset className="agent-builder-fields agent-model-priority">
    <legend>{t('Model priority')}</legend>
    {rows.map((key, index) => {
      const model = models.find(item => item.key === key)
      const label = index === 0 ? t('Primary model') : t('Fallback model') + ' ' + index
      return <div className="agent-model-row" key={key}>
        <SavedModelTest key={model?.key} model={model} testLabel={index > 0 ? t('Test fallback model') + ' ' + index : t('Test model')}>
          {testButton => <div className="agent-model-row-heading">
            <div className="agentModelIdentity">
              <div className="agentModelRank">{label}<span>{t(model?.managed ? 'Stored key' : 'Server key')}</span></div>
              <strong>{model?.model ?? t('Unavailable')}</strong>
              {model?.provider && <span className="cs-caption">{PROVIDER_LABELS[model.provider] ?? model.provider}</span>}
            </div>
            <div className="agent-model-moves">
              {testButton}
              <Button icon={<Pencil size={16} />} variant="quiet" title={t('Edit connection')} aria-label={t('Edit connection') + ' · ' + label}
                disabled={!secure} onClick={() => setEditing({ index, model })} />
              {index > 0 && <Button icon={<ArrowUp size={16} />} variant="quiet" title={t('Move up')}
                aria-label={t('Move up') + ' · ' + label} onClick={() => move(index, index - 1)} />}
              {index < rows.length - 1 && <Button icon={<ArrowDown size={16} />} variant="quiet" title={t('Move down')}
                aria-label={t('Move down') + ' · ' + label} onClick={() => move(index, index + 1)} />}
              <Button icon={<X size={16} />} variant="quiet" title={t('Remove connection')}
                aria-label={index === 0 ? t('Remove primary model') : t('Remove fallback') + ' ' + index}
                onClick={() => onChange(rows.filter((_, i) => i !== index))} />
            </div>
          </div>}
        </SavedModelTest>
      </div>
    })}
    <div className="agent-model-add">
      <Button icon={<Plus size={16} />} disabled={!secure || rows.length >= 4}
        onClick={() => setEditing({ index: rows.length })}>{t('Add model')}</Button>
      <span className="cs-caption">{t('You can mix Gemini and OpenAI connections across primary and fallback models.')}</span>
    </div>
    {error && <FeedbackPanel kind="error">{t(error)}</FeedbackPanel>}
    {!secure && <p className="cs-caption">{t('Use HTTPS or localhost to enter model keys.')}</p>}
    {editing && <ModelConnectionDialog selection={editing.model} initialProvider={primary?.provider} existingModels={models}
      onClose={() => setEditing(null)} onSaved={model => {
        onRegistered(model)
        const next = [...rows]
        next[editing.index] = model.key
        onChange(next)
        setEditing(null)
      }} />}
  </fieldset>
}
