import { useRef, useState } from 'react'
import {
  ArrowRight,
  Bold,
  Eye,
  FileText,
  FileUp,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Pencil,
  ShieldAlert,
} from 'lucide-react'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import { apiRequest } from '../../../shared/api/httpClient.js'
import Button from '../../../shared/ui/Button.jsx'
import FormattedJobDescription from '../../simulations/components/FormattedJobDescription.jsx'
import WizardSkillEditor from './WizardSkillEditor.jsx'
import { getJdTemplate } from './exploreTemplates.js'
import { extractSuggestedSkillsFromText, normalizeSkills, slugify } from './wizardUtils.js'

const EXPERIENCE_LEVELS = ['Intern', 'Fresher', 'Junior', 'Mid-level', 'Senior', 'Lead']
const CAREER_TRACKS = ['Backend', 'Frontend', 'Fullstack', 'Data', 'QA / Testing', 'Cybersecurity', 'DevOps', 'Product']

export default function WizardStepDetails({ state, validation, onChange, onSaveDraft, onContinue, busy }) {
  const { t, locale } = useI18n()
  const fileInputRef = useRef(null)
  const jdTextareaRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState('')
  const [extractedFile, setExtractedFile] = useState('')
  const [expandedJd, setExpandedJd] = useState(false)
  const [previewJd, setPreviewJd] = useState(false)

  function updateField(field, value) {
    const next = { ...state, [field]: value }
    if (field === 'targetRole' && !state.slugTouched) {
      next.slug = slugify(value)
    }
    onChange(next)
  }

  function applyJdFormat(kind) {
    const current = state.jobDescription || ''
    if (kind === 'template') {
      const tpl = getJdTemplate(locale)
      const nextText = current.trim() ? `${current.trimEnd()}\n\n${tpl}` : tpl
      const nextSkills = state.skills?.length
        ? state.skills
        : extractSuggestedSkillsFromText(nextText, state.targetRole, state.careerTrack)
      onChange({ ...state, jobDescription: nextText, skills: normalizeSkills(nextSkills) })
      setPreviewJd(false)
      return
    }
    const el = jdTextareaRef.current
    const start = el ? el.selectionStart : current.length
    const end = el ? el.selectionEnd : current.length
    const selected = current.slice(start, end)
    let inserted = ''
    if (kind === 'h2') {
      const label = selected.trim() || t('Section heading')
      const prefix = start > 0 && current[start - 1] !== '\n' ? '\n\n' : ''
      inserted = `${prefix}## ${label}\n`
    } else if (kind === 'bold') {
      inserted = `**${selected || t('Key highlight')}**`
    } else if (kind === 'italic') {
      inserted = `*${selected || t('Emphasized note')}*`
    } else if (kind === 'ul') {
      const lines = (selected || t('Requirement or responsibility')).split('\n')
      inserted = lines.map(line => (line.trim().startsWith('- ') ? line : `- ${line.trim() || t('List item')}`)).join('\n')
      if (start > 0 && current[start - 1] !== '\n') inserted = `\n${inserted}`
    } else if (kind === 'ol') {
      const lines = (selected || t('Step or key milestone')).split('\n')
      inserted = lines.map((line, i) => `${i + 1}. ${line.trim() || t('Step')}`).join('\n')
      if (start > 0 && current[start - 1] !== '\n') inserted = `\n${inserted}`
    }
    const nextText = current.slice(0, start) + inserted + current.slice(end)
    updateField('jobDescription', nextText)
    setPreviewJd(false)
    window.requestAnimationFrame(() => {
      if (!jdTextareaRef.current) return
      jdTextareaRef.current.focus()
      const cursor = start + inserted.length
      jdTextareaRef.current.setSelectionRange(cursor, cursor)
    })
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
        <div className="wizard-jd-label-row">
          <label htmlFor="wizard-jd">{t('Job description (JD)')} <span className="text-rose-500">*</span></label>
          <span className="profile-muted" style={{ fontSize: '0.8rem' }}>
            {t('Supports ## Headings, **bold**, - bullet lists, and 1. numbered lists.')}
          </span>
        </div>
        <div className="wizard-jd-editor-box">
          <div className="wizard-jd-toolbar" role="toolbar" aria-label={t('Job description formatting toolbar')}>
            <div className="wizard-jd-toolbar-group">
              <button type="button" className="wizard-tool-btn" onClick={() => applyJdFormat('h2')} title={t('Insert section heading')}>
                <Heading2 size={15} aria-hidden="true" />
                <span>{t('Heading')}</span>
              </button>
              <button type="button" className="wizard-tool-btn" onClick={() => applyJdFormat('bold')} title={t('Bold text')}>
                <Bold size={15} aria-hidden="true" />
                <span>{t('Bold')}</span>
              </button>
              <button type="button" className="wizard-tool-btn" onClick={() => applyJdFormat('italic')} title={t('Italic text')}>
                <Italic size={15} aria-hidden="true" />
                <span>{t('Italic')}</span>
              </button>
              <button type="button" className="wizard-tool-btn" onClick={() => applyJdFormat('ul')} title={t('Bullet list')}>
                <List size={15} aria-hidden="true" />
                <span>{t('Bullets')}</span>
              </button>
              <button type="button" className="wizard-tool-btn" onClick={() => applyJdFormat('ol')} title={t('Numbered list')}>
                <ListOrdered size={15} aria-hidden="true" />
                <span>{t('Numbered')}</span>
              </button>
              <button type="button" className="wizard-tool-btn wizard-tool-btn--accent" onClick={() => applyJdFormat('template')}>
                <FileText size={15} aria-hidden="true" />
                <span>{t('Insert JD template')}</span>
              </button>
            </div>
            <div className="wizard-jd-toolbar-group">
              <button
                type="button"
                className="wizard-tool-btn"
                aria-pressed={expandedJd}
                onClick={() => setExpandedJd(val => !val)}
              >
                {expandedJd ? <Minimize2 size={15} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
                <span>{t(expandedJd ? 'Compact height' : 'Expand height')}</span>
              </button>
              <button
                type="button"
                className={`wizard-tool-btn${previewJd ? ' is-active' : ''}`}
                aria-pressed={previewJd}
                onClick={() => setPreviewJd(val => !val)}
              >
                {previewJd ? <Pencil size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                <span>{t(previewJd ? 'Edit Markdown' : 'Preview JD')}</span>
              </button>
            </div>
          </div>

          {previewJd ? (
            <div className="wizard-jd-preview-pane" aria-label={t('Job description preview')}>
              {state.jobDescription?.trim() ? (
                <FormattedJobDescription value={state.jobDescription} />
              ) : (
                <p className="profile-muted" style={{ margin: 0 }}>{t('Nothing to preview yet. Switch to Edit Markdown or insert a JD template.')}</p>
              )}
            </div>
          ) : (
            <textarea
              ref={jdTextareaRef}
              id="wizard-jd"
              required
              rows={expandedJd ? 16 : 10}
              className={expandedJd ? 'wizard-jd-textarea wizard-jd-textarea--expanded' : 'wizard-jd-textarea'}
              value={state.jobDescription}
              onChange={e => updateField('jobDescription', e.target.value)}
              placeholder={t('Paste or upload the job description responsibilities, required skills, and context...')}
            />
          )}
        </div>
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
