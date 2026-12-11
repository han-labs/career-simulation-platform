// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import I18nProvider from '../../../shared/i18n/I18nProvider.jsx'
import JobWizardPage from './JobWizardPage.jsx'
import { buildScenarioDraftPayload, createBlankWizardState } from './wizardUtils.js'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { command } from '../../../shared/api/coreApi.js'

vi.mock('../../../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
}))

vi.mock('../../../shared/api/coreApi.js', async importOriginal => {
  const actual = await importOriginal()
  return {
    ...actual,
    command: vi.fn(),
  }
})

const existingVersions = [
  {
    id: '201',
    scenarioId: '9',
    versionNumber: 2,
    status: 'PUBLISHED',
    availabilityStatus: 'AVAILABLE',
    revision: 1,
    scenarioRevision: 1,
    metadata: {
      title: 'Idempotent Webhook Handler',
      targetRole: 'Backend Java Engineer',
      careerTrack: 'Backend',
      summary: 'Handle duplicate payment webhooks safely.',
      introduction: 'Intro',
      learningObjectives: 'Idempotency',
      difficulty: 'INTERMEDIATE',
      estimatedMinutes: 30,
      jobDescription: 'Build resilient Spring Boot services.',
      provenance: { reviewedByUserId: '7' },
    },
    tasks: [
      {
        id: '1',
        position: 1,
        title: 'Design idempotent endpoint',
        workplaceContext: 'Webhooks arrive twice.',
        instructions: 'Write your solution.',
        taskType: 'PRACTICAL',
        definitions: [{ id: '10', position: 1, name: 'Solution', format: 'TEXT', required: true }],
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Correctness', description: 'Handles duplicates', weightPercent: 60 },
        { name: 'Clarity', description: 'Clear steps', weightPercent: 40 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
]

function renderWizard(initialEntry = '/enterprise/jobs/new', locale = 'en') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <I18nProvider initialLocale={locale}>
        <Routes>
          <Route path="/enterprise/jobs/new" element={<JobWizardPage />} />
          <Route path="/enterprise/jobs/:scenarioId/edit" element={<JobWizardPage />} />
          <Route path="/enterprise" element={<h1>Recruitment Hub</h1>} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  localStorage.clear()
  apiRequest.mockReset()
  command.mockReset()
})

afterEach(() => {
  localStorage.clear()
  cleanup()
})

it('completes 3-step wizard using Gemini draft generation, rubric 100% check, and publish', async () => {
  apiRequest.mockImplementation(async url => {
    if (url === '/v2/me') return { id: '7', role: 'ENTERPRISE' }
    if (url === '/v2/enterprise/scenario-versions') return existingVersions
    return {}
  })

  command.mockImplementation(async url => {
    if (url === '/v2/enterprise/experiences/generate-draft') {
      return {
        status: 'AI',
        modelName: 'gemini-2.5-flash',
        title: 'API Rate Limiter Design',
        summary: 'Design a bounded rate limiter.',
        introduction: 'Your API receives traffic spikes.',
        learningObjectives: 'Rate limiting',
        tasks: [
          {
            position: 1,
            title: 'Implement token bucket',
            workplaceContext: 'Protect checkout endpoint.',
            instructions: 'Describe token bucket design.',
            deliverableName: 'Design note',
            deliverableFormat: 'TEXT',
          },
        ],
        screeningQuestions: [
          { id: 'q1', question: 'When can you start?', type: 'TEXT', options: [], required: true },
        ],
        experienceRubric: {
          criteria: [
            { name: 'Algorithm', description: 'Token bucket correctness', weightPercent: 60 },
            { name: 'Communication', description: 'Clear trade-offs', weightPercent: 40 },
          ],
          jdMapping: [{ jdRequirement: 'High-throughput APIs', taskOrDeliverable: 'Task 1' }],
          assumptions: ['No Redis cluster required.'],
          source: 'AI',
        },
      }
    }
    if (url === '/v2/enterprise/scenarios') {
      return { id: '501', scenarioId: '50', slug: 'senior-java-developer', revision: 0, scenarioRevision: 0, status: 'DRAFT' }
    }
    if (url === '/v2/enterprise/scenario-versions/501/publish') {
      return { id: '501', scenarioId: '50', slug: 'senior-java-developer', availabilityStatus: 'AVAILABLE', revision: 1, scenarioRevision: 1, status: 'PUBLISHED' }
    }
    return true
  })

  renderWizard()

  fireEvent.change(await screen.findByLabelText(/Position title/i), { target: { value: 'Senior Java Developer' } })
  fireEvent.change(screen.getByLabelText(/Application deadline/i), { target: { value: '2026-12-31' } })
  fireEvent.click(screen.getByLabelText('Negotiable'))
  fireEvent.change(screen.getByLabelText(/Job description \(JD\)/i), { target: { value: 'Build high-throughput Spring Boot APIs.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue to experience' }))

  fireEvent.click(screen.getByRole('radio', { name: /Create new with Gemini/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Generate draft with Gemini' }))

  expect(await screen.findByDisplayValue('API Rate Limiter Design')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Quick screening quiz' })).toBeNull()
  expect(screen.getByText('Total: 100%')).toBeTruthy()

  // Break rubric 100% validation and verify Continue to screening quiz is disabled
  fireEvent.change(screen.getByLabelText('Weight % 1'), { target: { value: '50' } })
  expect(screen.getByText('Total: 90%')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Continue to screening quiz' }).disabled).toBe(true)

  // Restore to 100% -> Step 3 (Quick screening quiz)
  fireEvent.change(screen.getByLabelText('Weight % 1'), { target: { value: '60' } })
  expect(screen.getByRole('button', { name: 'Continue to screening quiz' }).disabled).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Continue to screening quiz' }))

  // Step 3: Edit question using `question` property & add another question
  expect(screen.getByDisplayValue('When can you start?')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Add question' }))
  const questionInputs = screen.getAllByLabelText(/Question/i)
  fireEvent.change(questionInputs[1], { target: { value: 'Expected salary?' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue to preview' }))

  // Step 4: Require confirmation checkbox before publish, plus test Save draft completion screen
  const publishBtn = screen.getByRole('button', { name: 'Save & Publish' })
  expect(publishBtn.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox', { name: /I have reviewed the JD/ }))
  expect(publishBtn.disabled).toBe(false)
  fireEvent.click(publishBtn)

  expect(await screen.findByText('Job post published!')).toBeTruthy()
  expect(screen.queryByText('Draft saved.')).toBeNull()
  expect(command.mock.calls.some(([url]) => url.endsWith('/availability'))).toBe(false)
  expect(screen.getByRole('button', { name: 'Copy job link' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Back to Job Posts' }).getAttribute('href')).toBe('/enterprise')
})

it('allows reusing an existing experience without calling AI', async () => {
  apiRequest.mockImplementation(async url => {
    if (url === '/v2/me') return { id: '7', role: 'ENTERPRISE' }
    if (url === '/v2/enterprise/scenario-versions') return existingVersions
    return {}
  })

  renderWizard()

  fireEvent.change(await screen.findByLabelText(/Position title/i), { target: { value: 'Java Engineer' } })
  fireEvent.change(screen.getByLabelText(/Application deadline/i), { target: { value: '2026-12-31' } })
  fireEvent.click(screen.getByLabelText('Negotiable'))
  fireEvent.change(screen.getByLabelText(/Job description \(JD\)/i), { target: { value: 'Maintain Spring services.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue to experience' }))

  expect(screen.getByText('JD match')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Use this experience & customize' }))

  expect(await screen.findByDisplayValue('Idempotent Webhook Handler')).toBeTruthy()
  expect(apiRequest.mock.calls.some(([url]) => url.includes('generate-draft'))).toBe(false)
  expect(command.mock.calls.some(([url]) => url.includes('generate-draft'))).toBe(false)
})

it('reopens an existing job draft for editing without calling AI', async () => {
  apiRequest.mockImplementation(async url => {
    if (url === '/v2/me') return { id: '7', role: 'ENTERPRISE' }
    if (url === '/v2/enterprise/scenario-versions') return existingVersions
    return {}
  })

  renderWizard('/enterprise/jobs/9/edit?version=201', 'vi')

  expect(await screen.findByRole('heading', { name: 'Chỉnh sửa tin & bài trải nghiệm' })).toBeTruthy()
  expect(screen.getByDisplayValue('Backend Java Engineer')).toBeTruthy()
  expect(apiRequest.mock.calls.some(([url]) => url.includes('generate-draft'))).toBe(false)
  expect(command.mock.calls.some(([url]) => url.includes('generate-draft'))).toBe(false)
})

it('locks future steps on the stepper until current step validation passes', async () => {
  apiRequest.mockImplementation(async url => {
    if (url === '/v2/me') return { id: '7', role: 'ENTERPRISE' }
    if (url === '/v2/enterprise/scenario-versions') return []
    return {}
  })

  renderWizard()

  const step2Btn = await screen.findByRole('button', { name: /2\. Job experience & Rubric/ })
  const step3Btn = screen.getByRole('button', { name: /3\. Quick screening quiz/ })
  expect(step2Btn.disabled).toBe(true)
  expect(step3Btn.disabled).toBe(true)

  // Fill role and JD, but enter invalid salaryMin > salaryMax
  fireEvent.change(screen.getByLabelText(/Position title/i), { target: { value: 'QA Engineer' } })
  fireEvent.change(screen.getByLabelText(/Application deadline/i), { target: { value: '2026-12-31' } })
  fireEvent.change(screen.getByLabelText(/Job description \(JD\)/i), { target: { value: 'Test APIs' } })
  fireEvent.change(screen.getByLabelText('Minimum salary'), { target: { value: '30000000' } })
  fireEvent.change(screen.getByLabelText('Maximum salary'), { target: { value: '20000000' } })
  expect(screen.getByText('Minimum salary cannot exceed maximum salary.')).toBeTruthy()
  expect(step2Btn.disabled).toBe(true)

  // Fix salary range -> Step 2 unlocks, Step 3 still locked
  fireEvent.change(screen.getByLabelText('Maximum salary'), { target: { value: '40000000' } })
  expect(step2Btn.disabled).toBe(false)
  expect(step3Btn.disabled).toBe(true)

  // Advance to Step 2 and open manual editor with incomplete task fields
  fireEvent.click(step2Btn)
  fireEvent.click(screen.getByRole('radio', { name: /Create new with Gemini/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Write manually instead' }))
  fireEvent.change(screen.getByLabelText(/Experience title/i), { target: { value: 'API QA Sample' } })
  fireEvent.change(screen.getByLabelText(/Short summary/i), { target: { value: 'Short summary' } })
  fireEvent.change(screen.getByLabelText(/Workplace introduction/i), { target: { value: 'Workplace intro' } })
  expect(screen.getByRole('alert')).toBeTruthy()
  expect(step3Btn.disabled).toBe(true)
  expect(screen.getByRole('button', { name: 'Continue to screening quiz' }).disabled).toBe(true)

  // Complete task fields -> Step 3 unlocks
  fireEvent.change(screen.getByLabelText(/Task title/i), { target: { value: 'Task 1' } })
  fireEvent.change(screen.getByLabelText(/Workplace context/i), { target: { value: 'Context' } })
  fireEvent.change(screen.getByLabelText(/Instructions & sample data/i), { target: { value: 'Instructions' } })
  expect(step3Btn.disabled).toBe(false)
  expect(screen.getByRole('button', { name: 'Continue to screening quiz' }).disabled).toBe(false)
})

it('builds DeliverableValidator-compliant validationConfig for TEXT, URL, and FILE formats', () => {
  const base = createBlankWizardState()
  base.targetRole = 'Backend Engineer'
  base.jobDescription = 'Build APIs'
  base.experienceTitle = 'API Exercise'
  base.tasks = [
    {
      id: null,
      position: 1,
      title: 'Text Task',
      workplaceContext: 'Context',
      instructions: 'Write note',
      deliverableName: 'Note',
      deliverableFormat: 'TEXT',
      resources: [],
    },
    {
      id: null,
      position: 2,
      title: 'URL Task',
      workplaceContext: 'Context',
      instructions: 'Share repo',
      deliverableName: 'Repo URL',
      deliverableFormat: 'URL',
      resources: [],
    },
    {
      id: null,
      position: 3,
      title: 'File Task',
      workplaceContext: 'Context',
      instructions: 'Upload PDF',
      deliverableName: 'Report PDF',
      deliverableFormat: 'FILE',
      resources: [],
    },
  ]

  const payload = buildScenarioDraftPayload(base, '7')
  expect(payload.tasks[0].definitions[0].validationConfig).toEqual({
    schemaVersion: 1,
    minLength: 1,
    maxLength: 10000,
  })
  expect(payload.tasks[1].definitions[0].validationConfig).toEqual({
    schemaVersion: 1,
    schemes: ['https'],
    maxLength: 2000,
  })
  expect(payload.tasks[2].definitions[0].validationConfig).toEqual({
    schemaVersion: 1,
    maxBytes: 10485760,
    allowedMimeTypes: ['text/plain', 'application/pdf', 'application/zip'],
  })
})

it('supports CV_ONLY flow and resets task IDs when cloning a PUBLISHED version for publish', async () => {
  apiRequest.mockImplementation(async url => {
    if (url === '/v2/me') return { id: '7', role: 'ENTERPRISE' }
    if (url === '/v2/enterprise/scenario-versions') {
      return [
        {
          ...existingVersions[0],
          id: '205',
          scenarioId: '9',
          slug: 'backend-java-engineer',
          status: 'PUBLISHED',
          metadata: {
            ...existingVersions[0].metadata,
            location: 'Ho Chi Minh City',
            salaryNegotiable: true,
            applicationDeadline: '2026-12-31T00:00:00Z',
            jobDescription: 'Maintain Spring Boot APIs.',
            summary: 'Investigate idempotent webhooks.',
            introduction: 'Your team handles webhook retries.',
            provenance: { reviewedByUserId: '7' },
          },
          tasks: [
            {
              id: '9001',
              position: 1,
              title: 'Old Task',
              workplaceContext: 'Old Context',
              instructions: 'Old Instructions',
              definitions: [{ id: '9101', name: 'Note', format: 'TEXT' }],
              resources: [{ id: '9201', title: 'Ref', externalUrl: 'https://example.com' }],
            },
          ],
        },
      ]
    }
    return {}
  })

  let updatedPayload = null
  command.mockImplementation(async (url, body) => {
    if (url === '/v2/enterprise/scenarios/9/versions') {
      return { id: '206', scenarioId: '9', slug: 'backend-java-engineer', revision: 0, status: 'DRAFT' }
    }
    if (url === '/v2/enterprise/scenario-versions/206') {
      updatedPayload = body
      return { id: '206', scenarioId: '9', slug: 'backend-java-engineer', revision: 1, status: 'DRAFT' }
    }
    if (url === '/v2/enterprise/scenario-versions/206/publish') {
      return { id: '206', scenarioId: '9', slug: 'backend-java-engineer', availabilityStatus: 'AVAILABLE', revision: 2, status: 'PUBLISHED' }
    }
    if (url === '/v2/enterprise/scenarios') {
      expect(body.draft.metadata.experienceMode).toBe('CV_ONLY')
      expect(body.draft.tasks).toEqual([])
      return { id: '301', scenarioId: '30', slug: body.slug, revision: 0, status: 'DRAFT' }
    }
    if (url === '/v2/enterprise/scenario-versions/301/publish') {
      return { id: '301', scenarioId: '30', slug: 'hr-specialist', availabilityStatus: 'AVAILABLE', revision: 1, status: 'PUBLISHED' }
    }
    return true
  })

  // Case A: Edit a PUBLISHED version -> resetTaskIds ensures task.id and resource.id are null
  const editView = renderWizard('/enterprise/jobs/9/edit?version=205')
  expect(await screen.findByDisplayValue('Backend Java Engineer')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /4\. Preview & publish/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Save & Publish' }))
  expect(await screen.findByText('Job post published!')).toBeTruthy()
  expect(updatedPayload.tasks[0].id).toBeNull()
  expect(updatedPayload.tasks[0].resources[0].id).toBeNull()
  editView.unmount()

  // Case B: New CV_ONLY job -> persistent top mode bar keeps all 4 steps visible with Steps 2 & 3 muted/disabled, supports Save draft & Publish
  renderWizard()
  fireEvent.change(await screen.findByLabelText(/Position title/i), { target: { value: 'HR Specialist' } })
  fireEvent.change(screen.getByLabelText(/Application deadline/i), { target: { value: '2026-12-31' } })
  fireEvent.click(screen.getByLabelText('Negotiable'))
  fireEvent.click(screen.getByRole('button', { name: 'CV-only' }))
  fireEvent.change(screen.getByLabelText(/Job description \(JD\)/i), { target: { value: 'Recruit engineers.' } })
  expect(screen.getByRole('button', { name: /2\. Job experience/ }).disabled).toBe(true)
  expect(screen.getByRole('button', { name: /3\. Quick screening quiz/ }).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Continue to preview' }))
  expect(screen.getByText('CV Application · Direct HR review')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Save draft' }))
  expect(await screen.findByText('Job post saved!')).toBeTruthy()
  expect(screen.queryByText('Draft saved.')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Continue editing' }))
  fireEvent.click(screen.getByRole('checkbox', { name: /I have reviewed the JD/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Save & Publish' }))
  expect(await screen.findByText('Job post published!')).toBeTruthy()
})

it('maps Gemini generated task reference sources into Step 2 editor and strips # fragments in draft payload', async () => {
  apiRequest.mockImplementation(async url => {
    if (url === '/v2/me') return { id: '7', role: 'ENTERPRISE' }
    if (url === '/v2/enterprise/scenario-versions') return []
    return {}
  })
  command.mockImplementation(async url => {
    if (url === '/v2/enterprise/experiences/generate-draft') {
      return {
        status: 'AI',
        modelName: 'gemini-2.5-flash',
        title: 'Build Idempotent API',
        summary: 'Practice idempotency in Spring Boot.',
        introduction: 'Your checkout team handles duplicate webhooks.',
        learningObjectives: 'REST APIs & PostgreSQL',
        tasks: [
          {
            position: 1,
            title: 'Implement idempotency guard',
            workplaceContext: 'Checkout retries cause duplicate orders.',
            instructions: 'Step 1: Add unique constraint.',
            deliverableName: 'Design note',
            deliverableFormat: 'TEXT',
            resources: [
              {
                position: 1,
                title: 'Spring Official Guides (spring.io)',
                externalUrl: 'https://spring.io/guides',
                releasePolicy: 'TASK_ACCESS',
              },
            ],
          },
        ],
        screeningQuestions: [],
        suggestedSkills: ['Java', 'Spring Boot', 'PostgreSQL'],
        experienceRubric: {
          criteria: [{ name: 'Correctness', description: 'Safe handling', weightPercent: 100 }],
          jdMapping: [],
          assumptions: [],
          source: 'AI',
        },
      }
    }
    return true
  })

  renderWizard()
  fireEvent.change(await screen.findByLabelText(/Position title/i), { target: { value: 'Java Developer' } })
  fireEvent.change(screen.getByLabelText(/Application deadline/i), { target: { value: '2026-12-31' } })
  fireEvent.click(screen.getByLabelText('Negotiable'))
  fireEvent.change(screen.getByLabelText(/Job description \(JD\)/i), { target: { value: 'Build resilient APIs.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue to experience' }))
  fireEvent.click(screen.getByRole('radio', { name: /Create new with Gemini/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Generate draft with Gemini' }))

  expect(await screen.findByDisplayValue('Spring Official Guides (spring.io)')).toBeTruthy()
  expect(screen.getByDisplayValue('https://spring.io/guides')).toBeTruthy()

  // Step 2 has no duplicate skill editor; navigate back to Step 1 JD to inspect merged AI-suggested skills
  fireEvent.click(screen.getByRole('button', { name: 'Edit JD' }))
  expect(screen.getByText('Java')).toBeTruthy()
  expect(screen.getByText('Spring Boot')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Remove skill PostgreSQL' }))
  expect(screen.queryByText('PostgreSQL')).toBeNull()
  fireEvent.change(screen.getByLabelText('Add tech stack or skill'), { target: { value: 'Docker, Kafka' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add skill' }))
  expect(screen.getByText('Docker')).toBeTruthy()
  expect(screen.getByText('Kafka')).toBeTruthy()

  // Return to Step 2 and verify Closed-book / Open-book radio cards (no duplicate dropdown)
  fireEvent.click(screen.getByRole('button', { name: 'Continue to experience' }))
  fireEvent.click(screen.getByRole('radio', { name: /Closed-book/ }))
  expect(screen.getByText('Closed-book mode hides external reference links during candidate attempts.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Switch to Open-book' }))
  expect(screen.queryByText('Closed-book mode hides external reference links during candidate attempts.')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Add reference' }))
  const titleInput = screen.getByLabelText('Reference title 1-2')
  const urlInput = screen.getByLabelText('Reference URL 1-2')
  fireEvent.change(titleInput, { target: { value: 'PostgreSQL Docs' } })
  fireEvent.change(urlInput, { target: { value: 'https://www.postgresql.org/docs/current/#top' } })
  fireEvent.blur(urlInput)

  expect(urlInput.value).toBe('https://www.postgresql.org/docs/current/')
})

it('restores autosaved wizard draft, supports Step 1 JD template/preview, Step 2 system framework templates, JSON schema, and Step 3 HR presets', async () => {
  localStorage.setItem(
    'jobvibe_wizard_draft_v1_7_new',
    JSON.stringify({
      savedAt: '2026-12-10T03:00:00Z',
      step: 1,
      wizardState: {
        ...createBlankWizardState(),
        targetRole: 'Autosaved Platform Engineer',
        jobDescription: 'Build platform reliability tools.',
      },
    }),
  )

  apiRequest.mockImplementation(async url => {
    if (url === '/v2/me') return { id: '7', role: 'ENTERPRISE' }
    if (url === '/v2/enterprise/scenario-versions') return existingVersions
    return {}
  })

  renderWizard()
  expect(await screen.findByDisplayValue('Autosaved Platform Engineer')).toBeTruthy()
  expect(screen.getByText(/Restored auto-saved draft from/)).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Start fresh / Clear draft' }))
  expect(screen.getByLabelText(/Position title/i).value).toBe('')
  expect(localStorage.getItem('jobvibe_wizard_draft_v1_7_new')).toBeNull()

  fireEvent.change(screen.getByLabelText(/Position title/i), { target: { value: 'Backend Java Dev' } })
  fireEvent.change(screen.getByLabelText(/Application deadline/i), { target: { value: '2026-12-31' } })
  fireEvent.click(screen.getByLabelText('Negotiable'))
  fireEvent.click(screen.getByRole('button', { name: 'Insert JD template' }))
  expect(screen.getByLabelText(/Job description \(JD\)/i).value).toContain('## Key Responsibilities')

  fireEvent.click(screen.getByRole('button', { name: 'Preview JD' }))
  expect(screen.getByRole('heading', { name: 'Key Responsibilities' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Continue to experience' }))

  fireEvent.click(screen.getByRole('radio', { name: /System explore templates \(5\)/ }))
  const useButtons = await screen.findAllByRole('button', { name: 'Use template' })
  expect(useButtons).toHaveLength(5)
  fireEvent.click(useButtons[0])
  expect(screen.getByText(/Loaded system framework template/)).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Continue to screening quiz' }))
  const presetBtn = screen.getByRole('button', { name: /Salary expectation/i })
  fireEvent.click(presetBtn)
  expect(screen.getByDisplayValue(/expected compensation/i)).toBeTruthy()

  const jsonState = createBlankWizardState()
  jsonState.tasks[0].title = 'Inspect event payload'
  jsonState.tasks[0].deliverableFormat = 'JSON'
  const built = buildScenarioDraftPayload(jsonState, '7')
  expect(built.tasks[0].definitions[0].validationConfig).toEqual({
    schemaVersion: 1,
    jsonSchema: {
      type: 'object',
      properties: { summary: { type: 'string' } },
      required: ['summary'],
      additionalProperties: false,
    },
  })
})
