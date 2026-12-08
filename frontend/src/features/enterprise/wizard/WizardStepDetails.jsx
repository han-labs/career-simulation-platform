import { useRef, useState } from 'react'
import { ArrowRight, FileUp, ShieldAlert } from 'lucide-react'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import { apiRequest } from '../../../shared/api/httpClient.js'
import Button from '../../../shared/ui/Button.jsx'
import WizardSkillEditor from './WizardSkillEditor.jsx'
import { extractSuggestedSkillsFromText, normalizeSkills, slugify } from './wizardUtils.js'

const EXPERIENCE_LEVELS = ['Intern', 'Fresher', 'Junior', 'Mid-level', 'Senior', 'Lead']
const CAREER_TRACKS = ['Backend', 'Frontend', 'Fullstack', 'Data', 'QA / Testing', 'Cybersecurity', 'DevOps', 'Product']

export default function WizardStepDetails({ state, validation, onChange, onSaveDraft, onContinue, busy }) {
  const { t } = useI18n()
  const fileInputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState('')
  const [extractedFile, setExtractedFile] = useState('')

  function updateField(field, value) {
    const next = { ...state, [field]: value }
    if (field === 'targetRole' && !state.slugTouched) {
      next.slug = slugify(value)
    }
    onChange(next)
  }

  async function handleJdFile(file) {
    if (!file) return
    setExtracting(true)
    setExtractError('')
    try {
      if (file.name.toLowerCase().endsWith('.txt') || file.name.toLowerCase().endsWith('.md')) {
        const text = await file.text()
        const sliced = text.slice(0, 50000)
        const nextSkills = state.skills?.length
          ? state.skills
          : extractSuggestedSkillsFromText(sliced, state.targetRole, state.careerTrack)
        onChange({ ...state, jobDescription: sliced, skills: normalizeSkills(nextSkills) })
        setExtractedFile(file.name)
      } else {
        const body = new FormData()
        body.set('file', file)
        const result = await apiRequest('/v2/enterprise/experiences/extract-jd', { method: 'POST', body })
        const extracted = result.text || ''
        const nextSkills = state.skills?.length
          ? state.skills
          : extractSuggestedSkillsFromText(extracted, state.targetRole, state.careerTrack)
        onChange({ ...state, jobDescription: extracted, skills: normalizeSkills(nextSkills) })
        setExtractedFile(result.fileName || file.name)
      }
    } catch (failure) {
      setExtractError(failure.message || t('Could not extract text from this JD file.'))
    } finally {
      setExtracting(false)
    }
  }

  return (
    <div className="wizard-card">
      <div>
        <h2>{t('1. Job details (JD)')}</h2>
        <p className="profile-muted">{t('Enter the recruitment details and job description. You can upload a PDF, DOCX, or TXT file to prefill.')}</p>
      </div>

      <div className="wizard-grid-2">
        <div className="wizard-field">
          <label htmlFor="wizard-role">{t('Position title')} <span className="text-rose-500">*</span></label>
          <input
            id="wizard-role"
            required
            maxLength={120}
            value={state.targetRole}
            onChange={e => updateField('targetRole', e.target.value)}
            placeholder={t('e.g. Backend Java Engineer')}
          />
        </div>

        <div className="wizard-field">
          <label htmlFor="wizard-track">{t('Career track')} <span className="text-rose-500">*</span></label>
          <select
            id="wizard-track"
            value={state.careerTrack}
            onChange={e => updateField('careerTrack', e.target.value)}
          >
            {CAREER_TRACKS.map(track => (
              <option key={track} value={track}>{track}</option>
            ))}
          </select>
        </div>

        <div className="wizard-field">
          <label htmlFor="wizard-level">{t('Experience level')} <span className="text-rose-500">*</span></label>
          <select
            id="wizard-level"
            value={state.experienceLevel}
            onChange={e => updateField('experienceLevel', e.target.value)}
          >
            {EXPERIENCE_LEVELS.map(lvl => (
              <option key={lvl} value={lvl}>{lvl}</option>
            ))}
          </select>
        </div>

        <div className="wizard-field">
          <label htmlFor="wizard-work-mode">{t('Work mode')} <span className="text-rose-500">*</span></label>
          <select
            id="wizard-work-mode"
            value={state.workMode}
            onChange={e => updateField('workMode', e.target.value)}
          >
            <option value="ONSITE">{t('Onsite')}</option>
            <option value="HYBRID">{t('Hybrid')}</option>
            <option value="REMOTE">{t('Remote')}</option>
          </select>
        </div>

        <div className="wizard-field">
          <label htmlFor="wizard-location">
            {t('Location')}
            {state.workMode !== 'REMOTE' && <span className="text-rose-500"> *</span>}
          </label>
          <input
            id="wizard-location"
            maxLength={160}
            value={state.location}
            onChange={e => updateField('location', e.target.value)}
            placeholder={t('e.g. Ho Chi Minh City')}
          />
        </div>

        <div className="wizard-field">
          <label htmlFor="wizard-deadline">{t('Application deadline')} <span className="text-rose-500">*</span></label>
          <input
            id="wizard-deadline"
            type="date"
            value={state.applicationDeadline}
            onChange={e => updateField('applicationDeadline', e.target.value)}
          />
        </div>
      </div>

      <div className="wizard-grid-2">
        <div className="wizard-field">
          <span className="wizard-field-label">
            {t('Salary range')}
            {!state.salaryNegotiable && <span className="text-rose-500"> *</span>}
          </span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
            <input
              type="checkbox"
              style={{ width: 'auto', minHeight: 'auto' }}
              checked={state.salaryNegotiable}
              onChange={e => updateField('salaryNegotiable', e.target.checked)}
            />
            <span>{t('Negotiable')}</span>
          </label>
          {!state.salaryNegotiable && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 90px', gap: 8 }}>
              <input
                type="number"
                min="0"
                aria-label={t('Minimum salary')}
                placeholder={t('Min')}
                value={state.salaryMin}
                onChange={e => updateField('salaryMin', e.target.value)}
              />
              <input
                type="number"
                min="0"
                aria-label={t('Maximum salary')}
                placeholder={t('Max')}
                value={state.salaryMax}
                onChange={e => updateField('salaryMax', e.target.value)}
              />
              <select
                aria-label={t('Salary currency')}
                value={state.salaryCurrency}
                onChange={e => updateField('salaryCurrency', e.target.value)}
              >
                <option value="VND">VND</option>
                <option value="USD">USD</option>
              </select>
            </div>
          )}
        </div>

        <div className="wizard-field">
          <label htmlFor="wizard-include-exp">{t('Include a Job Experience with this job?')} <span className="text-rose-500">*</span></label>
          <select
            id="wizard-include-exp"
            value={state.includeExperience !== false ? 'yes' : 'no'}
            onChange={e => updateField('includeExperience', e.target.value === 'yes')}
          >
            <option value="yes">{t('Yes — attach a practical Job Experience')}</option>
            <option value="no">{t('No — standard CV-only application')}</option>
          </select>
          <small className="profile-muted">
            {t('Choose Yes to add practical tasks, rubric, and screening quiz, or No to publish a direct CV application.')}
          </small>
        </div>
      </div>

      <div
        className={`wizard-dropzone ${dragging ? 'wizard-dropzone--active' : ''}`}
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => {
          e.preventDefault()
          setDragging(false)
          handleJdFile(e.dataTransfer.files?.[0])
        }}
      >
        <div>
          <strong>{t('Upload JD file (PDF, DOCX, TXT)')}</strong>
          <p className="profile-muted" style={{ margin: '4px 0 0', fontSize: '0.85rem' }}>
            {t('Extracts plain text directly without OCR to populate the JD field below.')}
            {extractedFile ? ` (${t('Loaded')}: ${extractedFile})` : ''}
          </p>
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            style={{ display: 'none' }}
            onChange={e => handleJdFile(e.target.files?.[0])}
          />
          <Button
            type="button"
            icon={<FileUp size={16} />}
            busy={extracting}
            onClick={() => fileInputRef.current?.click()}
          >
            {t('Choose JD file')}
          </Button>
        </div>
      </div>

      {extractError && <p role="alert" className="wizard-warning-box">{t(extractError)}</p>}

      <div className="wizard-field">
        <label htmlFor="wizard-jd">{t('Job description (JD)')} <span className="text-rose-500">*</span></label>
        <textarea
          id="wizard-jd"
          required
          rows={7}
          value={state.jobDescription}
          onChange={e => updateField('jobDescription', e.target.value)}
          placeholder={t('Paste or upload the job description responsibilities, required skills, and context...')}
        />
      </div>

      <WizardSkillEditor
        skills={state.skills}
        jobDescription={state.jobDescription}
        targetRole={state.targetRole}
        careerTrack={state.careerTrack}
        inputId="wizard-step1-skills"
        onChange={nextSkills => onChange({ ...state, skills: nextSkills })}
      />

      <div className="wizard-field">
        <label htmlFor="wizard-context">{t('Optional sample context or data')}</label>
        <textarea
          id="wizard-context"
          rows={3}
          value={state.sampleContext}
          onChange={e => updateField('sampleContext', e.target.value)}
          placeholder={t('Optional: describe realistic scenarios or sample datasets to include in the job experience...')}
        />
        <small className="wizard-warning-box" style={{ padding: '8px 12px' }}>
          <ShieldAlert size={16} aria-hidden="true" />
          <span>{t('Do not include confidential company data, personal information, or production credentials.')}</span>
        </small>
      </div>

      <details>
        <summary style={{ cursor: 'pointer', fontSize: '0.875rem', color: '#475569' }}>
          {t('Advanced URL slug')}
        </summary>
        <div className="wizard-field" style={{ marginTop: 10 }}>
          <label htmlFor="wizard-slug">{t('Public job URL slug')} <span className="text-rose-500">*</span></label>
          <input
            id="wizard-slug"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={120}
            value={state.slug}
            onChange={e => onChange({ ...state, slug: e.target.value, slugTouched: true })}
          />
        </div>
      </details>

      {validation && !validation.valid && (state.targetRole || state.jobDescription || state.salaryMin || state.salaryMax) && (
        <div role="status" className="wizard-warning-box" style={{ display: 'grid', gap: 4 }}>
          {validation.errors.map((err, idx) => (
            <span key={idx}>{t(err)}</span>
          ))}
        </div>
      )}

      <div className="wizard-footer">
        <span />
        <div className="wizard-footer-actions">
          <Button type="button" busy={busy} disabled={validation ? !validation.valid : false} onClick={onSaveDraft}>
            {t('Save draft')}
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={validation ? !validation.valid : (!state.targetRole.trim() || !state.jobDescription.trim())}
            icon={<ArrowRight size={16} />}
            onClick={onContinue}
          >
            {t('Continue to experience')}
          </Button>
        </div>
      </div>
    </div>
  )
}
