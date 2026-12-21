import { useMemo, useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, ArrowRight, BookOpen, ExternalLink, Eye, FileUp, LayoutTemplate, Link2, Lock, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { command } from '../../../shared/api/coreApi.js'
import Button from '../../../shared/ui/Button.jsx'
import Dialog from '../../../shared/ui/Dialog.jsx'
import { getExploreFrameworks } from './exploreTemplates.js'
import { defaultRubric, defaultScreeningQuestions, normalizeSkills, rubricTotalWeight, sanitizeResourceUrl } from './wizardUtils.js'

export default function WizardStepExperience({
  state,
  validation,
  libraryVersions,
  onChange,
  onEditJd,
  onBack,
  onSaveDraft,
  onContinue,
  busy,
}) {
  const { t, locale } = useI18n()
  const refDocInputRef = useRef(null)
  const [sourceMode, setSourceMode] = useState(state.experienceTitle ? 'editor' : 'existing')
  const [libSearch, setLibSearch] = useState('')
  const [selectedLibId, setSelectedLibId] = useState('')
  const [taskCount, setTaskCount] = useState(2)
  const [generating, setGenerating] = useState(false)
  const [genNotice, setGenNotice] = useState('')
  const [uploadingRefDoc, setUploadingRefDoc] = useState(false)
  const [refDocError, setRefDocError] = useState('')
  const [refDocName, setRefDocName] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const frameworks = useMemo(() => getExploreFrameworks(locale), [locale])

  const filteredLibrary = useMemo(() => {
    const q = libSearch.trim().toLowerCase()
    return (libraryVersions || []).filter(v => {
      if (!q) return true
      const m = v.metadata || {}
      return [m.title, m.targetRole, m.careerTrack]
        .filter(Boolean)
        .some(x => x.toLowerCase().includes(q))
    })
  }, [libraryVersions, libSearch])

  const selectedLib = useMemo(() => {
    if (!filteredLibrary.length) return null
    return filteredLibrary.find(v => v.id === selectedLibId) || filteredLibrary[0]
  }, [filteredLibrary, selectedLibId])

  const totalWeight = rubricTotalWeight(state.experienceRubric?.criteria)

  function applyLibraryVersion(version) {
    if (!version) return
    const m = version.metadata || {}
    const practicalTasks = (version.tasks || [])
      .filter(tk => tk.taskType !== 'SCREENING_QUIZ')
      .map((tk, idx) => ({
        id: null,
        position: idx + 1,
        title: tk.title || '',
        workplaceContext: tk.workplaceContext || '',
        instructions: tk.instructions || '',
        deliverableName: tk.definitions?.[0]?.name || 'Work sample response',
        deliverableFormat: tk.definitions?.[0]?.format || 'TEXT',
        resources: (tk.resources || []).map(r => ({ ...r, id: null })),
      }))
    onChange({
      ...state,
      skills: normalizeSkills([...(state.skills || []), ...(m.skills || [])]),
      experienceTitle: m.title || '',
      summary: m.summary || '',
      introduction: m.introduction || '',
      learningObjectives: m.learningObjectives || '',
      difficulty: m.difficulty || 'INTERMEDIATE',
      estimatedMinutes: m.estimatedMinutes || 30,
      tasks: practicalTasks.length ? practicalTasks : state.tasks,
      experienceRubric: version.experienceRubric || defaultRubric(),
    })
    setSourceMode('editor')
  }

  function applyFrameworkTemplate(tpl) {
    if (!tpl) return
    onChange({
      ...state,
      skills: normalizeSkills([...(state.skills || []), ...(tpl.skills || [])]),
      experienceTitle: tpl.experienceTitle,
      summary: tpl.summary,
      introduction: tpl.introduction,
      learningObjectives: tpl.learningObjectives,
      difficulty: tpl.difficulty,
      estimatedMinutes: tpl.estimatedMinutes,
      tasks: tpl.tasks.map((tk, idx) => ({ ...tk, id: null, position: idx + 1, resources: [] })),
      experienceRubric: tpl.experienceRubric,
    })
    setGenNotice(t('Loaded system framework template. Customize tasks, rubric, or exam mode below before continuing.'))
    setSourceMode('editor')
  }

  async function handleReferenceDocUpload(file) {
    if (!file) return
    setUploadingRefDoc(true)
    setRefDocError('')
    try {
      let text = ''
      if (file.name.toLowerCase().endsWith('.txt') || file.name.toLowerCase().endsWith('.md')) {
        text = (await file.text()).slice(0, 8000)
      } else {
        const body = new FormData()
        body.set('file', file)
        const result = await apiRequest('/v2/enterprise/experiences/extract-jd', { method: 'POST', body })
        text = (result.text || '').slice(0, 8000)
      }
      if (!text.trim()) {
        setRefDocError(t('No readable text found in the uploaded file.'))
      } else {
        const header = `[${file.name}]`
        const combined = state.sampleContext?.trim()
          ? `${state.sampleContext.trimEnd()}\n\n${header}\n${text.trim()}`
          : `${header}\n${text.trim()}`
        onChange({ ...state, sampleContext: combined.slice(0, 10000) })
        setRefDocName(file.name)
      }
    } catch (failure) {
      setRefDocError(failure.message || t('Could not extract text from reference document.'))
    } finally {
      setUploadingRefDoc(false)
    }
  }

  async function handleGenerateWithGemini() {
    setGenerating(true)
    setGenNotice('')
    try {
      const result = await command('/v2/enterprise/experiences/generate-draft', {
        jobDescription: state.jobDescription,
        targetRole: state.targetRole,
        careerTrack: state.careerTrack,
        experienceLevel: state.experienceLevel,
        difficulty: state.difficulty,
        estimatedMinutes: Number(state.estimatedMinutes) || 30,
        taskCount: Number(taskCount) || 2,
        sampleContext: state.sampleContext || null,
      })
      onChange({
        ...state,
        skills: result.suggestedSkills?.length
          ? normalizeSkills([...(state.skills || []), ...result.suggestedSkills])
          : state.skills,
        experienceTitle: result.title || state.experienceTitle,
        summary: result.summary || state.summary,
        introduction: result.introduction || state.introduction,
        learningObjectives: result.learningObjectives || state.learningObjectives,
        tasks: (result.tasks || []).map((tk, idx) => ({
          id: null,
          position: idx + 1,
          title: tk.title || '',
          workplaceContext: tk.workplaceContext || '',
          instructions: tk.instructions || '',
          deliverableName: tk.deliverableName || 'Work sample response',
          deliverableFormat: tk.deliverableFormat || 'TEXT',
          resources: (tk.resources || []).map((r, rIdx) => ({
            id: null,
            position: r.position || rIdx + 1,
            title: r.title || 'Reference source',
            fileAssetId: null,
            externalUrl: r.externalUrl || '',
            releasePolicy: r.releasePolicy || 'TASK_ACCESS',
          })),
        })),
        screeningQuestions: result.screeningQuestions?.length
          ? result.screeningQuestions
          : defaultScreeningQuestions(),
        experienceRubric: result.experienceRubric || defaultRubric(),
      })
      if (result.status === 'FALLBACK') {
        setGenNotice(t('AI generator is currently unavailable; a structured template was loaded for you to customize.'))
      } else {
        setGenNotice(t('Draft generated with Gemini, including task context, step-by-step instructions, and focused reference links. Review below before publishing.'))
      }
      setSourceMode('editor')
    } catch (failure) {
      setGenNotice(failure.message || t('Could not generate draft. You can edit manually below.'))
      setSourceMode('editor')
    } finally {
      setGenerating(false)
    }
  }

  function updateTask(index, patch) {
    const nextTasks = state.tasks.map((tk, idx) => (idx === index ? { ...tk, ...patch } : tk))
    onChange({ ...state, tasks: nextTasks })
  }

  function addTaskResource(taskIndex) {
    const task = state.tasks[taskIndex]
    const current = task?.resources || []
    updateTask(taskIndex, {
      resources: [
        ...current,
        {
          id: null,
          position: current.length + 1,
          title: '',
          fileAssetId: null,
          externalUrl: '',
          releasePolicy: 'TASK_ACCESS',
        },
      ],
    })
  }

  function updateTaskResource(taskIndex, resIndex, patch) {
    const task = state.tasks[taskIndex]
    const current = task?.resources || []
    updateTask(taskIndex, {
      resources: current.map((r, i) => (i === resIndex ? { ...r, ...patch } : r)),
    })
  }

  function removeTaskResource(taskIndex, resIndex) {
    const task = state.tasks[taskIndex]
    const current = task?.resources || []
    updateTask(taskIndex, {
      resources: current
        .filter((_, i) => i !== resIndex)
        .map((r, i) => ({ ...r, position: i + 1 })),
    })
  }

  function addTask() {
    onChange({
      ...state,
      tasks: [
        ...state.tasks,
        {
          id: null,
          position: state.tasks.length + 1,
          title: '',
          workplaceContext: '',
          instructions: '',
          deliverableName: 'Work sample response',
          deliverableFormat: 'TEXT',
          resources: [],
        },
      ],
    })
  }

  function removeTask(index) {
    if (state.tasks.length <= 1) return
    onChange({
      ...state,
      tasks: state.tasks.filter((_, i) => i !== index).map((tk, i) => ({ ...tk, position: i + 1 })),
    })
  }

  function updateCriterion(index, patch) {
    const criteria = (state.experienceRubric?.criteria || []).map((c, i) =>
      i === index ? { ...c, ...patch } : c,
    )
    onChange({ ...state, experienceRubric: { ...state.experienceRubric, criteria } })
  }

  function addCriterion() {
    const criteria = [
      ...(state.experienceRubric?.criteria || []),
      { name: '', description: '', weightPercent: 0 },
    ]
    onChange({ ...state, experienceRubric: { ...state.experienceRubric, criteria } })
  }

  function removeCriterion(index) {
    const current = state.experienceRubric?.criteria || []
    if (current.length <= 1) return
    onChange({
      ...state,
      experienceRubric: {
        ...state.experienceRubric,
        criteria: current.filter((_, i) => i !== index),
      },
    })
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div className="wizard-jd-banner">
        <span>
          <strong>{state.targetRole}</strong>
          {' · '}
          {[state.experienceLevel, state.workMode, state.location].filter(Boolean).join(' · ')}
          {state.applicationDeadline ? ` · ${t('Deadline')}: ${state.applicationDeadline}` : ''}
        </span>
        <Button type="button" onClick={onEditJd}>{t('Edit JD')}</Button>
      </div>

      {sourceMode !== 'editor' ? (
        <div className="wizard-card">
          <h2 style={{ margin: 0 }}>{t('Which job experience would you like to use for this role?')}</h2>
          <div className="wizard-radio-grid wizard-radio-grid--3" role="radiogroup" aria-label={t('Experience source')}>
            <button
              type="button"
              role="radio"
              aria-checked={sourceMode === 'existing'}
              className={`wizard-radio-card ${sourceMode === 'existing' ? 'wizard-radio-card--selected' : ''}`}
              onClick={() => setSourceMode('existing')}
            >
              <div>
                <strong>{t('Use existing experience')}</strong>
                <span>{t('Reuse an approved experience and rubric without calling AI again.')}</span>
              </div>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={sourceMode === 'frameworks'}
              className={`wizard-radio-card ${sourceMode === 'frameworks' ? 'wizard-radio-card--selected' : ''}`}
              onClick={() => setSourceMode('frameworks')}
            >
              <div>
                <strong>{t('System explore templates (5)')}</strong>
                <span>{t('Start from 5 ready-to-use IT frameworks with tasks and 100% rubrics.')}</span>
              </div>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={sourceMode === 'gemini'}
              className={`wizard-radio-card ${sourceMode === 'gemini' ? 'wizard-radio-card--selected' : ''}`}
              onClick={() => setSourceMode('gemini')}
            >
              <div>
                <strong>{t('Create new with Gemini')}</strong>
                <span>{t('Generate draft tasks, sample context, and a 100% rubric from your JD.')}</span>
              </div>
            </button>
          </div>

          {sourceMode === 'frameworks' ? (
            <div className="wizard-framework-grid">
              {frameworks.map(fw => (
                <article key={fw.id} className="wizard-framework-card">
                  <div className="wizard-framework-top">
                    <span className="wizard-pill wizard-pill--match">
                      <LayoutTemplate size={12} style={{ marginRight: 4 }} aria-hidden="true" />
                      {fw.badge}
                    </span>
                  </div>
                  <h3>{fw.name}</h3>
                  <p>{fw.description}</p>
                  <Button type="button" variant="secondary" onClick={() => applyFrameworkTemplate(fw)}>
                    {t('Use template')}
                  </Button>
                </article>
              ))}
            </div>
          ) : sourceMode === 'existing' ? (
            <div className="wizard-split">
              <div style={{ display: 'grid', gap: 12 }}>
                <div className="wizard-field">
                  <label htmlFor="lib-search">{t('Choose from experience library')}</label>
                  <input
                    id="lib-search"
                    type="search"
                    value={libSearch}
                    onChange={e => setLibSearch(e.target.value)}
                    placeholder={t('Search by title, role, or track...')}
                  />
                </div>
                {filteredLibrary.length === 0 ? (
                  <div className="wizard-empty-alt">
                    <p className="profile-empty">{t('No existing experiences found. Choose a 5-template framework, generate with Gemini, or edit manually.')}</p>
                    <Button type="button" onClick={() => setSourceMode('frameworks')}>
                      {t('Browse 5 system frameworks')}
                    </Button>
                  </div>
                ) : (
                  <div className="wizard-library-list">
                    {filteredLibrary.map(item => {
                      const m = item.metadata || {}
                      const matchesTrack =
                        m.careerTrack &&
                        state.careerTrack &&
                        m.careerTrack.toLowerCase() === state.careerTrack.toLowerCase()
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`wizard-library-item ${selectedLib?.id === item.id ? 'wizard-library-item--selected' : ''}`}
                          onClick={() => setSelectedLibId(item.id)}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <strong>{m.title}</strong>
                            {matchesTrack && <span className="wizard-pill wizard-pill--match">{t('JD match')}</span>}
                          </div>
                          <span className="profile-muted" style={{ fontSize: '0.825rem' }}>
                            V{item.versionNumber} · {m.estimatedMinutes || 30} {t('min')} · {m.careerTrack}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="wizard-task-card" style={{ background: '#ffffff' }}>
                {selectedLib ? (
                  <>
                    <h3 style={{ margin: 0, color: '#103458' }}>{selectedLib.metadata?.title}</h3>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155' }}>
                      {selectedLib.metadata?.summary}
                    </p>
                    <div>
                      <strong style={{ fontSize: '0.875rem' }}>{t('Evaluation rubric')}</strong>
                      <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                        {(selectedLib.experienceRubric?.criteria || defaultRubric().criteria).map((c, idx) => (
                          <div key={idx} className="wizard-rubric-bar">
                            <span style={{ fontSize: '0.85rem' }}>{c.name}</span>
                            <div className="wizard-progress-track">
                              <div className="wizard-progress-fill" style={{ width: `${c.weightPercent}%` }} />
                            </div>
                            <span style={{ fontSize: '0.85rem', fontWeight: 600, textAlign: 'right' }}>{c.weightPercent}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    {selectedLib.status === 'PUBLISHED' && (
                      <div className="wizard-warning-box">
                        <AlertTriangle size={16} aria-hidden="true" />
                        <span>{t('This experience has been used in previous campaigns. Consider light edits to avoid duplicate prompts.')}</span>
                      </div>
                    )}
                    <div className="wizard-footer-actions" style={{ justifyContent: 'flex-end' }}>
                      <Button
                        type="button"
                        variant="primary"
                        icon={<ArrowRight size={16} />}
                        onClick={() => applyLibraryVersion(selectedLib)}
                      >
                        {t('Use this experience & customize')}
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="profile-muted">{t('Select an experience to preview its summary and rubric.')}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="wizard-task-card" style={{ background: '#ffffff' }}>
              <div className="wizard-grid-2">
                <div className="wizard-field">
                  <label htmlFor="gen-difficulty">{t('Difficulty')}</label>
                  <select
                    id="gen-difficulty"
                    value={state.difficulty}
                    onChange={e => onChange({ ...state, difficulty: e.target.value })}
                  >
                    <option value="INTRODUCTORY">{t('Introductory')}</option>
                    <option value="INTERMEDIATE">{t('Intermediate')}</option>
                    <option value="ADVANCED">{t('Advanced')}</option>
                  </select>
                </div>
                <div className="wizard-field">
                  <label htmlFor="gen-minutes">{t('Estimated minutes')}</label>
                  <input
                    id="gen-minutes"
                    type="number"
                    min="10"
                    max="240"
                    value={state.estimatedMinutes}
                    onChange={e => onChange({ ...state, estimatedMinutes: Number(e.target.value) })}
                  />
                </div>
                <div className="wizard-field">
                  <label htmlFor="gen-tasks">{t('Number of tasks')}</label>
                  <select
                    id="gen-tasks"
                    value={taskCount}
                    onChange={e => setTaskCount(Number(e.target.value))}
                  >
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                    <option value={4}>4</option>
                  </select>
                </div>
              </div>
              <div className="wizard-refdoc-box">
                <div>
                  <strong>{t('Upload reference brief or material (optional)')}</strong>
                  <p className="profile-muted" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>
                    {t('PDF, DOCX, TXT, or MD appended cleanly to sample context so Gemini grounds tasks in your real specs.')}
                    {refDocName ? ` (${t('Loaded')}: ${refDocName})` : ''}
                  </p>
                </div>
                <div>
                  <input
                    ref={refDocInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    style={{ display: 'none' }}
                    onChange={e => handleReferenceDocUpload(e.target.files?.[0])}
                  />
                  <Button type="button" icon={<FileUp size={15} />} busy={uploadingRefDoc} onClick={() => refDocInputRef.current?.click()}>
                    {t('Upload brief / doc')}
                  </Button>
                </div>
              </div>
              {refDocError && <p role="alert" className="wizard-warning-box">{refDocError}</p>}
              {state.sampleContext?.trim() && (
                <div className="wizard-field">
                  <label htmlFor="gen-sample-context">{t('Reference context sent to Gemini')}</label>
                  <textarea
                    id="gen-sample-context"
                    rows={3}
                    value={state.sampleContext}
                    onChange={e => onChange({ ...state, sampleContext: e.target.value })}
                  />
                </div>
              )}
              <div className="wizard-footer-actions">
                <Button
                  type="button"
                  variant="primary"
                  icon={<Sparkles size={16} />}
                  busy={generating}
                  onClick={handleGenerateWithGemini}
                >
                  {generating ? t('Generating with Gemini...') : t('Generate draft with Gemini')}
                </Button>
                <Button type="button" onClick={() => setSourceMode('editor')}>
                  {t('Write manually instead')}
                </Button>
              </div>
            </div>
          )}

          <div className="wizard-footer">
            <Button type="button" icon={<ArrowLeft size={16} />} onClick={onBack}>
              {t('Back')}
            </Button>
            <span />
          </div>
        </div>
      ) : (
        <>
          {genNotice && <div role="status" className="wizard-info-box">{genNotice}</div>}

          <div className="wizard-split">
            <div className="wizard-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <h2 style={{ margin: 0 }}>{t('Candidate-facing content')}</h2>
                <Button type="button" onClick={() => setSourceMode('existing')}>
                  {t('Switch source')}
                </Button>
              </div>

              <div className="wizard-field">
                <span className="wizard-field-label">{t('Experience mode')}</span>
                <div className="wizard-integrity-cards" role="radiogroup" aria-label={t('Experience mode')}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={state.researchAllowed}
                    className={`wizard-integrity-card${state.researchAllowed ? ' is-selected' : ''}`}
                    onClick={() => onChange({ ...state, researchAllowed: true })}
                  >
                    <BookOpen size={16} aria-hidden="true" />
                    <div>
                      <strong>{t('Open-book')}</strong>
                      <span>{t('Allows AI Jobi guidance and reference docs so candidates work like on the real job.')}</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!state.researchAllowed}
                    className={`wizard-integrity-card${!state.researchAllowed ? ' is-selected' : ''}`}
                    onClick={() => onChange({ ...state, researchAllowed: false })}
                  >
                    <Lock size={16} aria-hidden="true" />
                    <div>
                      <strong>{t('Closed-book')}</strong>
                      <span>{t('Hides AI Jobi & external reference links and monitors tab switches & fullscreen exits.')}</span>
                    </div>
                  </button>
                </div>
                {!state.researchAllowed && (
                  <div className="wizard-closed-book-policy" role="group" aria-label={t('Closed-Book policy')}>
                    <div className="wizard-field">
                      <label htmlFor="cb-time-limit">{t('Time limit (min)')}</label>
                      <input
                        id="cb-time-limit"
                        type="number"
                        min={5}
                        max={240}
                        value={state.closedBookTimeLimitMinutes ?? 45}
                        onChange={e => onChange({ ...state, closedBookTimeLimitMinutes: e.target.value === '' ? '' : Number(e.target.value) })}
                      />
                    </div>
                    <div className="wizard-field">
                      <label htmlFor="cb-max-interruptions">{t('Max interruptions before alert')}</label>
                      <input
                        id="cb-max-interruptions"
                        type="number"
                        min={1}
                        max={20}
                        value={state.closedBookMaxInterruptions ?? 3}
                        onChange={e => onChange({ ...state, closedBookMaxInterruptions: e.target.value === '' ? '' : Number(e.target.value) })}
                      />
                    </div>
                    <div className="wizard-field">
                      <label htmlFor="cb-max-attempts">{t('Max attempts')}</label>
                      <input
                        id="cb-max-attempts"
                        type="number"
                        min={1}
                        max={5}
                        value={state.closedBookMaxAttempts ?? 1}
                        onChange={e => onChange({ ...state, closedBookMaxAttempts: e.target.value === '' ? '' : Number(e.target.value) })}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="wizard-field">
                <label htmlFor="exp-title">{t('Experience title')} <span className="text-rose-500">*</span></label>
                <input
                  id="exp-title"
                  required
                  maxLength={180}
                  value={state.experienceTitle}
                  onChange={e => onChange({ ...state, experienceTitle: e.target.value })}
                />
              </div>

              <div className="wizard-field">
                <label htmlFor="exp-summary">{t('Short summary')} <span className="text-rose-500">*</span></label>
                <textarea
                  id="exp-summary"
                  rows={2}
                  maxLength={600}
                  value={state.summary}
                  onChange={e => onChange({ ...state, summary: e.target.value })}
                />
              </div>

              <div className="wizard-field">
                <label htmlFor="exp-intro">{t('Workplace introduction')} <span className="text-rose-500">*</span></label>
                <textarea
                  id="exp-intro"
                  rows={3}
                  value={state.introduction}
                  onChange={e => onChange({ ...state, introduction: e.target.value })}
                />
              </div>

              {state.tasks.map((task, idx) => (
                <section key={idx} className="wizard-task-card" aria-label={`${t('Task')} ${idx + 1}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{t('Task')} {idx + 1}</strong>
                    {state.tasks.length > 1 && (
                      <Button type="button" icon={<Trash2 size={14} />} onClick={() => removeTask(idx)}>
                        {t('Remove')}
                      </Button>
                    )}
                  </div>
                  <div className="wizard-field">
                    <label htmlFor={`task-title-${idx}`}>{t('Task title')} <span className="text-rose-500">*</span></label>
                    <input
                      id={`task-title-${idx}`}
                      value={task.title}
                      onChange={e => updateTask(idx, { title: e.target.value })}
                    />
                  </div>
                  <div className="wizard-field">
                    <label htmlFor={`task-ctx-${idx}`}>{t('Workplace context')} <span className="text-rose-500">*</span></label>
                    <textarea
                      id={`task-ctx-${idx}`}
                      rows={3}
                      placeholder={t('Describe the team role, business situation, system issue, and constraints candidates need to know...')}
                      value={task.workplaceContext}
                      onChange={e => updateTask(idx, { workplaceContext: e.target.value })}
                    />
                  </div>
                  <div className="wizard-field">
                    <label htmlFor={`task-inst-${idx}`}>{t('Instructions & sample data')} <span className="text-rose-500">*</span></label>
                    <textarea
                      id={`task-inst-${idx}`}
                      rows={6}
                      placeholder={t('Include objective, realistic sample data (payload/log/SQL), numbered steps, and deliverable expectations...')}
                      value={task.instructions}
                      onChange={e => updateTask(idx, { instructions: e.target.value })}
                    />
                  </div>
                  <div className="wizard-grid-2">
                    <div className="wizard-field">
                      <label htmlFor={`task-deliv-${idx}`}>{t('Deliverable name')} <span className="text-rose-500">*</span></label>
                      <input
                        id={`task-deliv-${idx}`}
                        value={task.deliverableName}
                        onChange={e => updateTask(idx, { deliverableName: e.target.value })}
                      />
                    </div>
                    <div className="wizard-field">
                      <label htmlFor={`task-fmt-${idx}`}>{t('Submission format')} <span className="text-rose-500">*</span></label>
                      <select
                        id={`task-fmt-${idx}`}
                        value={task.deliverableFormat}
                        onChange={e => updateTask(idx, { deliverableFormat: e.target.value })}
                      >
                        <option value="TEXT">{t('Text response')}</option>
                        <option value="URL">{t('Web link')}</option>
                        <option value="FILE">{t('File upload')}</option>
                        <option value="JSON">{t('JSON structured data')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="wizard-resources-box">
                    <div className="wizard-resources-head">
                      <span className="wizard-resources-title">
                        <Link2 size={15} aria-hidden="true" />
                        <span>{t('Reference sources')}</span>
                      </span>
                      <Button type="button" icon={<Plus size={14} />} onClick={() => addTaskResource(idx)}>
                        {t('Add reference')}
                      </Button>
                    </div>
                    <small className="profile-muted">
                      {t('Focused official documentation or trusted guides directly relevant to this task. Candidates can open these links as reference sources.')}
                    </small>
                    {!state.researchAllowed && (task.resources || []).length > 0 && (
                      <div className="wizard-warning-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <AlertTriangle size={15} aria-hidden="true" />
                          <span>{t('Closed-book mode hides external reference links during candidate attempts.')}</span>
                        </span>
                        <Button
                          type="button"
                          onClick={() => onChange({ ...state, researchAllowed: true })}
                        >
                          {t('Switch to Open-book')}
                        </Button>
                      </div>
                    )}
                    {(task.resources || []).length === 0 ? (
                      <small className="profile-muted">{t('No reference sources attached yet.')}</small>
                    ) : (
                      (task.resources || []).map((res, rIdx) => {
                        const validUrl = sanitizeResourceUrl(res.externalUrl)
                        return (
                          <div key={res.id || rIdx} className="wizard-resource-row">
                            <input
                              type="text"
                              maxLength={180}
                              aria-label={`${t('Reference title')} ${idx + 1}-${rIdx + 1}`}
                              placeholder={t('Reference title (e.g. Spring REST Guide)')}
                              value={res.title || ''}
                              onChange={e => updateTaskResource(idx, rIdx, { title: e.target.value })}
                            />
                            <input
                              type="url"
                              aria-label={`${t('Reference URL')} ${idx + 1}-${rIdx + 1}`}
                              placeholder="https://..."
                              value={res.externalUrl || ''}
                              onChange={e => updateTaskResource(idx, rIdx, { externalUrl: e.target.value })}
                              onBlur={e => {
                                const cleaned = sanitizeResourceUrl(e.target.value)
                                if (cleaned && cleaned !== e.target.value) {
                                  updateTaskResource(idx, rIdx, { externalUrl: cleaned })
                                }
                              }}
                            />
                            <div className="wizard-resource-actions">
                              {validUrl && (
                                <a
                                  className="wizard-resource-link-btn"
                                  href={validUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  title={t('Open reference link')}
                                  aria-label={`${t('Open reference link')} ${idx + 1}-${rIdx + 1}`}
                                >
                                  <ExternalLink size={15} aria-hidden="true" />
                                </a>
                              )}
                              <Button
                                type="button"
                                aria-label={`${t('Remove reference')} ${idx + 1}-${rIdx + 1}`}
                                icon={<Trash2 size={14} />}
                                onClick={() => removeTaskResource(idx, rIdx)}
                              />
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </section>
              ))}

              <div>
                <Button type="button" icon={<Plus size={16} />} onClick={addTask}>
                  {t('Add task')}
                </Button>
              </div>
            </div>

            <div className="wizard-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <h2 style={{ margin: 0 }}>{t('HR internal rubric')}</h2>
                <span className={`wizard-weight-badge ${totalWeight === 100 ? 'wizard-weight-badge--valid' : 'wizard-weight-badge--invalid'}`}>
                  {t('Total')}: {totalWeight}%
                </span>
              </div>
              {totalWeight !== 100 && (
                <div role="alert" className="wizard-warning-box">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>{t('Rubric criteria weights must total 100% before continuing.')}</span>
                </div>
              )}

              {(state.experienceRubric?.criteria || []).map((criterion, cIdx) => (
                <div key={cIdx} className="wizard-rubric-card">
                  <div className="wizard-rubric-grid">
                    <div className="wizard-field">
                      <label htmlFor={`rubric-name-${cIdx}`}>{t('Criterion name')}</label>
                      <input
                        id={`rubric-name-${cIdx}`}
                        aria-label={`${t('Criterion name')} ${cIdx + 1}`}
                        placeholder={t('Criterion name')}
                        value={criterion.name}
                        onChange={e => updateCriterion(cIdx, { name: e.target.value })}
                      />
                    </div>
                    <div className="wizard-field">
                      <label htmlFor={`rubric-weight-${cIdx}`}>{t('Weight %')}</label>
                      <input
                        id={`rubric-weight-${cIdx}`}
                        aria-label={`${t('Weight %')} ${cIdx + 1}`}
                        type="number"
                        min="0"
                        max="100"
                        value={criterion.weightPercent}
                        onChange={e => updateCriterion(cIdx, { weightPercent: Number(e.target.value) })}
                      />
                    </div>
                    {(state.experienceRubric?.criteria?.length || 0) > 1 && (
                      <Button
                        type="button"
                        aria-label={t('Remove criterion')}
                        icon={<Trash2 size={14} />}
                        onClick={() => removeCriterion(cIdx)}
                      />
                    )}
                  </div>
                  <div className="wizard-field">
                    <label htmlFor={`rubric-desc-${cIdx}`}>{t('Evaluation notes / guide')}</label>
                    <textarea
                      id={`rubric-desc-${cIdx}`}
                      aria-label={`${t('Criterion description')} ${cIdx + 1}`}
                      rows={2}
                      placeholder={t('What HR should look for in the work sample...')}
                      value={criterion.description}
                      onChange={e => updateCriterion(cIdx, { description: e.target.value })}
                    />
                  </div>
                </div>
              ))}

              <Button type="button" icon={<Plus size={16} />} onClick={addCriterion}>
                {t('Add criterion')}
              </Button>

              {state.experienceRubric?.jdMapping?.length > 0 && (
                <div>
                  <strong style={{ fontSize: '0.875rem' }}>{t('JD mapping')}</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.875rem', color: '#334155' }}>
                    {state.experienceRubric.jdMapping.map((item, idx) => (
                      <li key={idx}><strong>{item.jdRequirement}</strong> → {item.taskOrDeliverable}</li>
                    ))}
                  </ul>
                </div>
              )}

              {state.experienceRubric?.assumptions?.length > 0 && (
                <div>
                  <strong style={{ fontSize: '0.875rem' }}>{t('AI assumptions')}</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.875rem', color: '#475569' }}>
                    {state.experienceRubric.assumptions.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {validation && !validation.valid && (
            <div role="alert" className="wizard-warning-box" style={{ display: 'grid', gap: 4 }}>
              {validation.errors.map((err, idx) => (
                <span key={idx}>{t(err)}</span>
              ))}
            </div>
          )}

          <div className="wizard-footer">
            <Button type="button" icon={<ArrowLeft size={16} />} onClick={onBack}>
              {t('Back')}
            </Button>
            <div className="wizard-footer-actions">
              <Button type="button" busy={busy} onClick={onSaveDraft}>
                {t('Save draft')}
              </Button>
              <Button type="button" icon={<Eye size={16} />} onClick={() => setPreviewOpen(true)}>
                {t('Preview as candidate')}
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={validation ? !validation.valid : (totalWeight !== 100 || !state.experienceTitle.trim())}
                icon={<ArrowRight size={16} />}
                onClick={onContinue}
              >
                {t('Continue to screening quiz')}
              </Button>
            </div>
          </div>
        </>
      )}

      {previewOpen && (
        <Dialog
          title={t('Candidate preview')}
          closeLabel={t('Close preview')}
          onRequestClose={() => setPreviewOpen(false)}
        >
          <div style={{ display: 'grid', gap: 14 }}>
            <h3 style={{ margin: 0 }}>{state.experienceTitle || state.targetRole}</h3>
            <p style={{ margin: 0 }}>{state.introduction}</p>
            {state.tasks.map((tk, idx) => (
              <div key={idx} className="wizard-task-card">
                <strong>{idx + 1}. {tk.title}</strong>
                {tk.workplaceContext && (
                  <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{tk.workplaceContext}</p>
                )}
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{tk.instructions}</p>
                {tk.resources?.some(r => r.externalUrl || r.title) && (
                  <div>
                    <strong style={{ fontSize: '0.85rem' }}>{t('Reference sources')}:</strong>
                    <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '0.875rem' }}>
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
                  </div>
                )}
              </div>
            ))}
          </div>
        </Dialog>
      )}
    </div>
  )
}
