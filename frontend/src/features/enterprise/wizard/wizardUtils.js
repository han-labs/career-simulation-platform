export function slugify(text) {
  const base = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
  return base || `job-${Date.now().toString(36)}`
}

export function defaultScreeningQuestions() {
  return [
    {
      id: 'q1',
      question: 'When are you available to start if selected?',
      type: 'SINGLE_CHOICE',
      options: ['Immediately', 'Within 2 weeks', '1 month notice', 'Flexible'],
      required: true,
    },
    {
      id: 'q2',
      question: 'What days and time slots work best for an interview?',
      type: 'TEXT',
      options: [],
      required: true,
    },
    {
      id: 'q3',
      question: 'Do you have any questions about the role or team?',
      type: 'TEXT',
      options: [],
      required: false,
    },
  ]
}

export function defaultRubric() {
  return {
    criteria: [
      {
        name: 'Problem understanding & correctness',
        description: 'Addresses the core scenario requirements accurately.',
        weightPercent: 40,
      },
      {
        name: 'Solution design & trade-offs',
        description: 'Explains practical engineering or domain trade-offs clearly.',
        weightPercent: 35,
      },
      {
        name: 'Clarity & verification',
        description: 'Communicates steps and edge-case checks clearly.',
        weightPercent: 25,
      },
    ],
    jdMapping: [],
    assumptions: [],
    source: 'MANUAL',
    modelName: null,
    generatedAt: null,
  }
}

const SKILL_CATALOG = [
  'Java',
  'Spring Boot',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'Redis',
  'Kafka',
  'React',
  'TypeScript',
  'JavaScript',
  'Next.js',
  'Node.js',
  'Python',
  'FastAPI',
  'Docker',
  'Kubernetes',
  'AWS',
  'REST API',
  'GraphQL',
  'Microservices',
  'SQL',
  'Git',
  'CI/CD',
  'OWASP',
  'Cybersecurity',
  'QA Testing',
  'Playwright',
  'Data Analysis',
  'Power BI',
  'User Acquisition',
  'Google Ads',
  'Meta Ads',
  'TikTok Ads',
  'AppsFlyer',
  'Adjust',
  'ASO',
  'Google Analytics',
  'SEO/SEM',
]

export function normalizeSkills(list) {
  const seen = new Set()
  const out = []
  for (const item of Array.isArray(list) ? list : []) {
    const clean = String(item || '').replace(/\s+/g, ' ').trim().slice(0, 60)
    if (!clean) continue
    const key = clean.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(clean)
    if (out.length >= 30) break
  }
  return out
}

export function extractSuggestedSkillsFromText(jobDescription, targetRole, careerTrack) {
  const haystack = `${targetRole || ''}\n${careerTrack || ''}\n${jobDescription || ''}`
  const found = []
  for (const skill of SKILL_CATALOG) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, 'i')
    if (re.test(haystack)) found.push(skill)
    if (found.length >= 12) break
  }
  return found
}

function clampPolicyInt(value, min, max, fallback) {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.max(min, Math.min(max, Math.round(num)))
}

export function createBlankWizardState() {
  return {
    includeExperience: true,
    slug: '',
    slugTouched: false,
    targetRole: '',
    careerTrack: 'Backend',
    experienceLevel: 'Mid-level',
    workMode: 'HYBRID',
    location: 'Ho Chi Minh City',
    salaryMin: '',
    salaryMax: '',
    salaryCurrency: 'VND',
    salaryNegotiable: false,
    applicationDeadline: '',
    researchAllowed: true,
    closedBookTimeLimitMinutes: 45,
    closedBookMaxInterruptions: 3,
    closedBookMaxAttempts: 1,
    jobDescription: '',
    skills: [],
    sampleContext: '',
    experienceTitle: '',
    summary: '',
    introduction: '',
    learningObjectives: '',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 30,
    tasks: [
      {
        id: null,
        position: 1,
        title: '',
        workplaceContext: '',
        instructions: '',
        deliverableName: 'Work sample response',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    screeningQuestions: defaultScreeningQuestions(),
    experienceRubric: defaultRubric(),
    provenanceReviewed: false,
    provenanceOrigin: 'ORIGINAL',
    provenanceLicense: 'Internal enterprise recruitment content',
  }
}

export function sanitizeResourceUrl(value) {
  const raw = String(value || '').trim()
  if (!raw || raw.length > 2000) return ''
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:' || !parsed.hostname || parsed.username || parsed.password) {
      return ''
    }
    parsed.hash = ''
    const normalized = parsed.toString()
    return normalized.length <= 2000 ? normalized : ''
  } catch {
    return ''
  }
}

export function rubricTotalWeight(criteria) {
  return (criteria || []).reduce((sum, item) => sum + (Number(item?.weightPercent) || 0), 0)
}

export function validateStep1(state) {
  const errors = []
  if (!state?.targetRole?.trim()) {
    errors.push('Position title is required.')
  }
  if (!state?.careerTrack?.trim()) {
    errors.push('Career track is required.')
  }
  if (!state?.experienceLevel?.trim()) {
    errors.push('Experience level is required.')
  }
  if (!state?.workMode?.trim()) {
    errors.push('Work mode is required.')
  }
  if (state?.workMode !== 'REMOTE' && !state?.location?.trim()) {
    errors.push('Location is required for Onsite or Hybrid roles.')
  }
  if (!state?.applicationDeadline?.trim()) {
    errors.push('Application deadline is required.')
  }
  if (!state?.jobDescription?.trim()) {
    errors.push('Job description (JD) is required.')
  }
  const effectiveSlug = state?.slug?.trim() || (state?.targetRole?.trim() ? slugify(state.targetRole) : '')
  if (!effectiveSlug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(effectiveSlug) || effectiveSlug.length > 120) {
    errors.push('URL slug must contain only lowercase letters, numbers, and hyphens.')
  }
  if (!state?.salaryNegotiable) {
    const hasMin = state?.salaryMin !== '' && state?.salaryMin != null
    const hasMax = state?.salaryMax !== '' && state?.salaryMax != null
    if (!hasMin && !hasMax) {
      errors.push('Enter a salary range or select Negotiable.')
    } else {
      const minVal = hasMin ? Number(state.salaryMin) : null
      const maxVal = hasMax ? Number(state.salaryMax) : null
      if ((hasMin && (Number.isNaN(minVal) || minVal < 0)) || (hasMax && (Number.isNaN(maxVal) || maxVal < 0))) {
        errors.push('Salary values must be zero or positive.')
      } else if (hasMin && hasMax && minVal > maxVal) {
        errors.push('Minimum salary cannot exceed maximum salary.')
      }
    }
  }
  return { valid: errors.length === 0, errors }
}

export function validateStep2(state) {
  const step1 = validateStep1(state)
  if (!state?.includeExperience) {
    return step1
  }
  const errors = step1.valid ? [] : [...step1.errors]
  if (!state?.experienceTitle?.trim()) {
    errors.push('Experience title is required.')
  }
  if (!state?.summary?.trim()) {
    errors.push('Short summary is required.')
  }
  if (!state?.introduction?.trim()) {
    errors.push('Workplace introduction is required.')
  }
  if (!state?.estimatedMinutes || Number(state.estimatedMinutes) < 1) {
    errors.push('Estimated minutes must be at least 1.')
  }
  const criteria = state?.experienceRubric?.criteria || []
  if (!criteria.length || criteria.some(c => !c?.name?.trim() || !c?.description?.trim())) {
    errors.push('Every rubric criterion requires a name and description.')
  }
  if (rubricTotalWeight(criteria) !== 100) {
    errors.push('Rubric criteria weights must total 100% before continuing.')
  }
  const tasks = state?.tasks || []
  if (!tasks.length) {
    errors.push('At least one practical task is required.')
  } else {
    const incomplete = tasks.some(
      tk =>
        !tk?.title?.trim() ||
        !tk?.workplaceContext?.trim() ||
        !tk?.instructions?.trim() ||
        !tk?.deliverableName?.trim(),
    )
    if (incomplete) {
      errors.push('Each task requires a title, workplace context, instructions, and deliverable name.')
    }
    const invalidResource = tasks.some(tk =>
      (tk?.resources || []).some(r => {
        if (r?.fileAssetId) return false
        const hasTitle = Boolean(r?.title?.trim())
        const hasUrl = Boolean(r?.externalUrl?.trim())
        if (!hasTitle && !hasUrl) return false
        return !hasTitle || r.title.trim().length > 180 || !sanitizeResourceUrl(r.externalUrl)
      }),
    )
    if (invalidResource) {
      errors.push('Each reference source requires a title and a valid HTTPS URL.')
    }
  }
  return { valid: errors.length === 0, errors }
}

export function validateStep3(state) {
  const step2 = validateStep2(state)
  if (!state?.includeExperience) {
    return step2
  }
  const errors = step2.valid ? [] : [...step2.errors]
  const questions = state?.screeningQuestions || []
  for (const q of questions) {
    if (!q?.question?.trim()) {
      errors.push('Every screening question must have question text.')
      break
    }
    if (q.type === 'SINGLE_CHOICE') {
      const validOpts = (q.options || []).filter(o => o && o.trim())
      if (validOpts.length < 2) {
        errors.push('Single-choice screening questions require at least 2 options.')
        break
      }
    }
  }
  return { valid: errors.length === 0, errors }
}

const DELIVERABLE_VALIDATION_CONFIGS = {
  TEXT: { schemaVersion: 1, minLength: 1, maxLength: 10000 },
  URL: { schemaVersion: 1, schemes: ['https'], maxLength: 2000 },
  FILE: {
    schemaVersion: 1,
    maxBytes: 10485760,
    allowedMimeTypes: ['text/plain', 'application/pdf', 'application/zip'],
  },
  JSON: {
    schemaVersion: 1,
    jsonSchema: {
      type: 'object',
      properties: { summary: { type: 'string' } },
      required: ['summary'],
      additionalProperties: false,
    },
  },
}

export function isWizardDraftPopulated(state) {
  if (!state) return false
  return Boolean(
    state.targetRole?.trim() ||
    state.jobDescription?.trim() ||
    state.experienceTitle?.trim() ||
    state.summary?.trim() ||
    state.sampleContext?.trim() ||
    (state.skills && state.skills.length > 0),
  )
}

export function buildScenarioDraftPayload(state, userId, { resetTaskIds = false } = {}) {
  const practicalTasks = (state.tasks || []).map((task, idx) => {
    const format = ['TEXT', 'URL', 'FILE', 'JSON'].includes(task.deliverableFormat) ? task.deliverableFormat : 'TEXT'
    return {
      id: resetTaskIds ? null : (task.id || null),
      position: idx + 1,
      title: task.title?.trim() || '',
      workplaceContext: task.workplaceContext?.trim() || '',
      instructions: task.instructions?.trim() || '',
      required: true,
      taskType: 'PRACTICAL',
      rubric: null,
      translations: {},
      definitions: [
        {
          id: null,
          position: 1,
          name: task.deliverableName?.trim() || 'Response',
          format,
          required: true,
          validationConfig: DELIVERABLE_VALIDATION_CONFIGS[format],
        },
      ],
      resources: (task.resources || [])
        .filter(r => r?.fileAssetId || r?.title?.trim() || r?.externalUrl?.trim())
        .map((r, rIdx) => {
          const cleanUrl = r.fileAssetId ? null : sanitizeResourceUrl(r.externalUrl) || r.externalUrl?.trim() || null
          return {
            id: resetTaskIds ? null : (r.id || null),
            position: rIdx + 1,
            title: r.title?.trim().slice(0, 180) || 'Reference source',
            fileAssetId: r.fileAssetId || null,
            externalUrl: cleanUrl,
            releasePolicy: r.releasePolicy || 'TASK_ACCESS',
          }
        }),
      skillIds: [],
      modelAnswer: null,
    }
  })

  const screeningProperties = {}
  const screeningRequired = []
  ;(state.screeningQuestions || []).forEach((q, idx) => {
    const key = q.id || `q${idx + 1}`
    screeningProperties[key] =
      q.type === 'SINGLE_CHOICE' && q.options?.length
        ? { type: 'string', enum: q.options }
        : { type: 'string' }
    if (q.required) screeningRequired.push(key)
  })

  const normalizedScreeningQuestions = (state.screeningQuestions || []).map((q, idx) => {
    const type = q.type || 'TEXT'
    const options = type === 'SINGLE_CHOICE' ? (q.options || []) : []
    const hasKey = type === 'SINGLE_CHOICE' && typeof q.correctOption === 'string' && options.includes(q.correctOption)
    return {
      id: q.id || `q${idx + 1}`,
      question: q.question || '',
      type,
      options,
      required: q.required !== false,
      ...(hasKey ? { correctOption: q.correctOption } : {}),
    }
  })

  const tasks = !state.includeExperience
    ? []
    : [
        ...practicalTasks,
        ...(normalizedScreeningQuestions.length
          ? [
              {
                id: null,
                position: practicalTasks.length + 1,
                title: 'Quick screening quiz for HR',
                workplaceContext: 'Logistics, availability, and optional screening questions for the recruitment team.',
                instructions: JSON.stringify(normalizedScreeningQuestions),
                required: true,
                taskType: 'SCREENING_QUIZ',
                rubric: null,
                translations: {},
                definitions: [
                  {
                    id: null,
                    position: 1,
                    name: 'Screening responses',
                    format: 'JSON',
                    required: true,
                    validationConfig: {
                      schemaVersion: 1,
                      jsonSchema: {
                        type: 'object',
                        properties: screeningProperties,
                        required: screeningRequired,
                      },
                    },
                  },
                ],
                resources: [],
                skillIds: [],
                modelAnswer: null,
              },
            ]
          : []),
      ]

  const deadlineIso = state.applicationDeadline
    ? new Date(`${state.applicationDeadline}T23:59:59Z`).toISOString()
    : null

  return {
    metadata: {
      title: state.experienceTitle?.trim() || `${state.targetRole?.trim() || 'Role'} Job Post`,
      targetRole: state.targetRole?.trim() || 'Software Engineer',
      careerTrack: state.careerTrack?.trim() || 'Backend',
      summary: state.summary?.trim() || `Recruitment post for ${state.targetRole || 'this role'}.`,
      introduction: state.introduction?.trim() || state.jobDescription?.trim() || 'Apply with your CV.',
      learningObjectives: state.learningObjectives?.trim() || 'Practical role readiness.',
      difficulty: state.difficulty || 'INTERMEDIATE',
      estimatedMinutes: Number(state.estimatedMinutes) || 30,
      translations: {},
      provenance: {
        schemaVersion: 1,
        origin: state.provenanceOrigin || 'ORIGINAL',
        sourceUrl: '',
        license: state.provenanceLicense || 'Internal enterprise recruitment content',
        reviewedByUserId: state.provenanceReviewed && userId ? String(userId) : null,
        reviewedAt: state.provenanceReviewed ? new Date().toISOString() : null,
        notes: 'Recruitment job experience',
      },
      researchAllowed: Boolean(state.researchAllowed),
      closedBookPolicy: state.researchAllowed === false
        ? {
            timeLimitMinutes: clampPolicyInt(state.closedBookTimeLimitMinutes, 5, 240, 45),
            maxInterruptions: clampPolicyInt(state.closedBookMaxInterruptions, 1, 20, 3),
            maxAttempts: clampPolicyInt(state.closedBookMaxAttempts, 1, 5, 1),
          }
        : null,
      experienceLevel: state.experienceLevel || null,
      workMode: state.workMode || null,
      location: state.location?.trim() || null,
      salaryMin: state.salaryNegotiable || state.salaryMin === '' ? null : Number(state.salaryMin),
      salaryMax: state.salaryNegotiable || state.salaryMax === '' ? null : Number(state.salaryMax),
      salaryCurrency: state.salaryCurrency || 'VND',
      salaryNegotiable: Boolean(state.salaryNegotiable),
      applicationDeadline: deadlineIso,
      jobDescription: state.jobDescription?.trim() || null,
      experienceMode: state.includeExperience ? 'RECRUITMENT' : 'CV_ONLY',
      skills: normalizeSkills(state.skills),
    },
    tasks,
    experienceRubric: state.includeExperience ? state.experienceRubric : null,
  }
}

export function versionToWizardState(version) {
  const base = createBlankWizardState()
  if (!version) return base
  const isDraft = version.status === 'DRAFT'
  const m = version.metadata || {}
  const practicalTasks = (version.tasks || [])
    .filter(t => t.taskType !== 'SCREENING_QUIZ')
    .map((t, idx) => ({
      id: isDraft ? (t.id || null) : null,
      position: idx + 1,
      title: t.title || '',
      workplaceContext: t.workplaceContext || '',
      instructions: t.instructions || '',
      deliverableName: t.definitions?.[0]?.name || 'Work sample response',
      deliverableFormat: t.definitions?.[0]?.format || 'TEXT',
      resources: (t.resources || []).map(r => ({
        ...r,
        id: isDraft ? (r.id || null) : null,
      })),
    }))
  const screeningTask = (version.tasks || []).find(t => t.taskType === 'SCREENING_QUIZ')
  let screeningQuestions = defaultScreeningQuestions()
  if (screeningTask?.instructions) {
    try {
      const parsed = JSON.parse(screeningTask.instructions)
      if (Array.isArray(parsed) && parsed.length > 0) screeningQuestions = parsed
    } catch {
      // Keep default screening questions when stored instructions are plain text.
    }
  }
  const cbPolicy = m.closedBookPolicy || m.provenance?.closedBookPolicy || null
  return {
    ...base,
    includeExperience: m.experienceMode !== 'CV_ONLY',
    slug: version.slug || '',
    slugTouched: Boolean(version.slug),
    targetRole: m.targetRole || '',
    careerTrack: m.careerTrack || 'Backend',
    experienceLevel: m.experienceLevel || 'Mid-level',
    workMode: m.workMode || 'HYBRID',
    location: m.location || '',
    salaryMin: m.salaryMin ?? '',
    salaryMax: m.salaryMax ?? '',
    salaryCurrency: m.salaryCurrency || 'VND',
    salaryNegotiable: Boolean(m.salaryNegotiable),
    applicationDeadline: m.applicationDeadline ? String(m.applicationDeadline).slice(0, 10) : '',
    researchAllowed: m.researchAllowed !== false,
    closedBookTimeLimitMinutes: cbPolicy?.timeLimitMinutes ?? 45,
    closedBookMaxInterruptions: cbPolicy?.maxInterruptions ?? 3,
    closedBookMaxAttempts: cbPolicy?.maxAttempts ?? 1,
    jobDescription: m.jobDescription || '',
    skills: normalizeSkills(m.skills || []),
    experienceTitle: m.title || '',
    summary: m.summary || '',
    introduction: m.introduction || '',
    learningObjectives: m.learningObjectives || '',
    difficulty: m.difficulty || 'INTERMEDIATE',
    estimatedMinutes: m.estimatedMinutes || 30,
    tasks: practicalTasks.length ? practicalTasks : base.tasks,
    screeningQuestions,
    experienceRubric: version.experienceRubric || base.experienceRubric,
    provenanceReviewed: Boolean(m.provenance?.reviewedByUserId),
  }
}
