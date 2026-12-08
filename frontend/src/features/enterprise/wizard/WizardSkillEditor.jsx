import { useState } from 'react'
import { Plus, Sparkles, X } from 'lucide-react'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import { extractSuggestedSkillsFromText, normalizeSkills } from './wizardUtils.js'

export default function WizardSkillEditor({
  skills = [],
  jobDescription = '',
  targetRole = '',
  careerTrack = '',
  onChange,
  title,
  hint,
  inputId = 'wizard-skill-input',
}) {
  const { t } = useI18n()
  const [draftInput, setDraftInput] = useState('')
  const currentSkills = normalizeSkills(skills)

  function handleAddRaw(rawText) {
    const tokens = String(rawText || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
    if (!tokens.length) return
    onChange(normalizeSkills([...currentSkills, ...tokens]))
    setDraftInput('')
  }

  function handleRemove(skill) {
    const target = skill.toLowerCase()
    onChange(currentSkills.filter(item => item.toLowerCase() !== target))
  }

  function handleDetectFromJd() {
    const detected = extractSuggestedSkillsFromText(jobDescription, targetRole, careerTrack)
    if (!detected.length) return
    onChange(normalizeSkills([...currentSkills, ...detected]))
  }

  return (
    <div className="wizard-skills-box">
      <div className="wizard-skills-head">
        <div>
          <span className="wizard-field-label">{title || t('Tech stack & skills')}</span>
          <small className="profile-muted" style={{ display: 'block', marginTop: 2 }}>
            {hint || t('Confirm, add, or remove tech stack tools and role skills shown as bubbles on the public job post.')}
          </small>
        </div>
        {(jobDescription || targetRole) && (
          <Button
            type="button"
            icon={<Sparkles size={14} />}
            onClick={handleDetectFromJd}
          >
            {t('Suggest from JD')}
          </Button>
        )}
      </div>

      {currentSkills.length > 0 ? (
        <div className="wizard-skill-chips">
          {currentSkills.map(skill => (
            <span key={skill} className="wizard-skill-chip">
              <span>{skill}</span>
              <button
                type="button"
                aria-label={`${t('Remove skill')} ${skill}`}
                onClick={() => handleRemove(skill)}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <small className="profile-muted">
          {t('No skills confirmed yet. Add skills manually or extract suggestions from your JD.')}
        </small>
      )}

      <div className="wizard-skill-input-row">
        <input
          id={inputId}
          type="text"
          maxLength={120}
          aria-label={t('Add tech stack or skill')}
          placeholder={t('Type skills (e.g. Java 21, Spring Boot, Docker) and press Add')}
          value={draftInput}
          onChange={e => setDraftInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleAddRaw(draftInput)
            }
          }}
        />
        <Button
          type="button"
          icon={<Plus size={15} />}
          disabled={!draftInput.trim()}
          onClick={() => handleAddRaw(draftInput)}
        >
          {t('Add skill')}
        </Button>
      </div>
    </div>
  )
}
