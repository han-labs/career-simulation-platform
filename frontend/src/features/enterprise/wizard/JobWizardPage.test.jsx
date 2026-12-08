// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import I18nProvider from '../../../shared/i18n/I18nProvider.jsx'
import JobWizardPage from './JobWizardPage.jsx'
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
  apiRequest.mockReset()
  command.mockReset()
})

afterEach(() => cleanup())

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
      return { id: '501', scenarioId: '50', slug: 'senior-java-developer', revision: 1, scenarioRevision: 1, status: 'PUBLISHED' }
    }
    return true
  })

  renderWizard()

  fireEvent.change(await screen.findByLabelText('Position title'), { target: { value: 'Senior Java Developer' } })
  fireEvent.change(screen.getByLabelText('Job description (JD)'), { target: { value: 'Build high-throughput Spring Boot APIs.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue to experience' }))

  fireEvent.click(screen.getByRole('radio', { name: /Create new with Gemini/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Generate draft with Gemini' }))

  expect(await screen.findByDisplayValue('API Rate Limiter Design')).toBeTruthy()
  expect(screen.getByText('Total: 100%')).toBeTruthy()

  // Break rubric 100% validation and verify Continue to publish is disabled
  fireEvent.change(screen.getByLabelText('Weight % 1'), { target: { value: '50' } })
  expect(screen.getByText('Total: 90%')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Continue to publish' }).disabled).toBe(true)

  // Restore to 100%
  fireEvent.change(screen.getByLabelText('Weight % 1'), { target: { value: '60' } })
  expect(screen.getByRole('button', { name: 'Continue to publish' }).disabled).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Continue to publish' }))

  // Step 3: Require confirmation checkbox before publish
  const publishBtn = screen.getByRole('button', { name: 'Approve & publish job' })
  expect(publishBtn.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox', { name: /I have reviewed the JD/ }))
  expect(publishBtn.disabled).toBe(false)
  fireEvent.click(publishBtn)

  expect(await screen.findByText('Job post published!')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Copy job link' })).toBeTruthy()
})

it('allows reusing an existing experience without calling AI', async () => {
  apiRequest.mockImplementation(async url => {
    if (url === '/v2/me') return { id: '7', role: 'ENTERPRISE' }
    if (url === '/v2/enterprise/scenario-versions') return existingVersions
    return {}
  })

  renderWizard()

  fireEvent.change(await screen.findByLabelText('Position title'), { target: { value: 'Java Engineer' } })
  fireEvent.change(screen.getByLabelText('Job description (JD)'), { target: { value: 'Maintain Spring services.' } })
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
