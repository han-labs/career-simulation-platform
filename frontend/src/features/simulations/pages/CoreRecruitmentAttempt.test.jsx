// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import I18nProvider from '../../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../../shared/api/httpClient.js'
import CoreSimulationPage from './CoreSimulationPage.jsx'
import CoreSimulationResultsPage from './CoreSimulationResultsPage.jsx'

vi.mock('../../../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
  API_BASE_URL: '/api',
  getAccountGeneration: () => 0,
  subscribeAccount: () => () => {},
}))

beforeEach(() => {
  vi.resetAllMocks()
  sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const recruitmentEnrollment = {
  id: '88',
  scenarioVersionId: '20',
  status: 'IN_PROGRESS',
  revision: 0,
  progressionMode: 'RECRUITMENT',
  requiredTasks: 2,
  finalRequiredTasks: 0,
  metadata: {
    title: 'Backend Webhook Experience',
    targetRole: 'Backend Java Engineer',
    careerTrack: 'Backend',
    summary: 'Handle duplicate webhooks',
    introduction: 'Intro',
    learningObjectives: 'Idempotency',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 30,
    researchAllowed: true,
    experienceMode: 'RECRUITMENT',
  },
  tasks: [
    {
      id: '10',
      position: 1,
      title: 'Design idempotent handler',
      workplaceContext: 'Duplicate webhooks arrive.',
      instructions: 'Write your approach.',
      required: true,
      taskType: 'PRACTICAL',
      definitions: [{ id: '100', position: 1, name: 'Solution', format: 'TEXT', required: true, validationConfig: { maxLength: 5000 } }],
      resources: [],
    },
    {
      id: '11',
      position: 2,
      title: 'Quick screening quiz for HR',
      workplaceContext: 'Logistics',
      instructions: JSON.stringify([
        { id: 'q1', question: 'When can you start?', type: 'SINGLE_CHOICE', options: ['Immediately', '2 weeks'], required: true },
        { id: 'q2', question: 'Questions for HR?', type: 'TEXT', options: [], required: false },
      ]),
      required: true,
      taskType: 'SCREENING_QUIZ',
      definitions: [{ id: '101', position: 1, name: 'Screening responses', format: 'JSON', required: true, validationConfig: { jsonSchema: { type: 'object', properties: { q1: { type: 'string', enum: ['Immediately', '2 weeks'] }, q2: { type: 'string' } }, required: ['q1'] } } }],
      resources: [],
    },
  ],
  progression: [
    { taskId: '10', accessible: true, finalized: false, reviewed: false },
    { taskId: '11', accessible: true, finalized: false, reviewed: false },
  ],
}

it('hides Example answer and self-review in RECRUITMENT mode and renders Quick quiz for HR form', async () => {
  apiRequest.mockImplementation(async (url, options) => {
    if (url === '/v2/me') return { id: '7', role: 'STUDENT' }
    if (url === '/v2/enrollments/88') {
      if (options?.method === 'POST') return recruitmentEnrollment
      return { ...recruitmentEnrollment, completionId: '999' }
    }
    if (url === '/v2/enrollments/88/tasks/10/submission') {
      return { submissionId: '501', status: 'DRAFT', revision: 0, items: [] }
    }
    if (url === '/v2/enrollments/88/tasks/11/submission') {
      return { submissionId: '502', status: 'DRAFT', revision: 0, items: [] }
    }
    if (url === '/v2/enrollments/88/tasks/11/submission/finalize') {
      expect(JSON.parse(options.body).items[0].contentJson).toEqual({ q1: 'Immediately' })
      return { submissionId: '502', status: 'FINAL', revision: 1, items: [] }
    }
    if (url === '/v2/enrollments/88/results') {
      return { enrollmentId: '88', tasks: [], practicedSkills: ['API Design'] }
    }
    return {}
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/simulations/java-backend?enrollment=88']}>
        <Routes>
          <Route path="/simulations/:slug" element={<CoreSimulationPage />} />
          <Route path="/simulations/:slug/results" element={<h1>Completed Screen</h1>} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByRole('heading', { name: 'Design idempotent handler' })).toBeTruthy()
  expect(screen.queryByText('Example answer')).toBeNull()
  expect(screen.queryByText('View model answer')).toBeNull()
  expect(screen.queryByText('Confirm self-review')).toBeNull()

  // Navigate to Quick quiz for HR
  fireEvent.click(screen.getByRole('button', { name: /Quick quiz for HR/ }))
  expect(await screen.findByText(/not graded/i)).toBeTruthy()
  expect(document.querySelectorAll('.core-quiz-option-card').length).toBe(2)
  fireEvent.click(screen.getByRole('radio', { name: 'Immediately' }))

  const submitBtn = screen.getByRole('button', { name: 'Complete & send to recruiter' })
  fireEvent.click(submitBtn)

  const confirmBtn = await screen.findByRole('button', { name: 'Confirm submit' })
  fireEvent.click(confirmBtn)

  await waitFor(() => expect(screen.getByRole('heading', { name: 'Completed Screen' })).toBeTruthy())
})

it('renders C4 completion screen without any numeric score, percentage, or pass/fail verdict', async () => {
  apiRequest.mockImplementation(async url => {
    if (url === '/v2/me') return { id: '7', role: 'STUDENT' }
    if (url === '/v2/enrollments/88') return recruitmentEnrollment
    if (url === '/v2/scenarios/java-backend') return { id: '1', enterpriseName: 'TechCorp VN' }
    if (url === '/v2/enrollments/88/results') {
      return {
        enrollmentId: '88',
        practicedSkills: ['REST API Development', 'PostgreSQL'],
        tasks: [
          { taskId: '10', status: 'FINAL', quizResult: null },
          { taskId: '11', status: 'FINAL', quizResult: { correct: 1, total: 1 } },
        ],
        completion: { id: '999', completedAt: '2026-12-08T06:00:00Z' },
      }
    }
    if (url === '/v2/enrollments/88/submission-summary') {
      return {
        enrollmentId: '88',
        jobTitle: 'Backend Java Engineer',
        companyName: 'TechCorp VN',
        attemptNumber: 1,
        submittedAt: '2026-12-08T06:00:00Z',
        cvFileName: 'minh_anh_cv.pdf',
        cvUrl: '/api/v2/me/cvs/1',
        tasks: [
          {
            position: 1,
            taskTitle: 'Design idempotent handler',
            taskType: 'PRACTICAL',
            deliverables: [{ name: 'Solution', format: 'TEXT', contentText: 'Used unique constraint.' }],
          },
        ],
      }
    }
    return []
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/simulations/java-backend/results?enrollment=88']}>
        <Routes>
          <Route path="/simulations/:slug/results" element={<CoreSimulationResultsPage />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(
    await screen.findByRole('heading', {
      name: 'Application submitted!',
    }),
  ).toBeTruthy()
  expect(screen.getByText(/Your CV and Job Explore submission have been sent to TechCorp VN/)).toBeTruthy()
  expect(screen.getByText('Skills you practiced & demonstrated')).toBeTruthy()
  expect(screen.getByText('REST API Development')).toBeTruthy()
  expect(screen.getByText('PostgreSQL')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Track application status' }).getAttribute('href')).toBe('/dashboard?tab=applications')
  expect(screen.getByRole('link', { name: 'View in Activity' }).getAttribute('href')).toBe('/dashboard?tab=activity')
  expect(screen.getAllByRole('link', { name: 'Browse more jobs' })[0].getAttribute('href')).toBe('/simulations')
  expect(screen.getByText('Manage data sharing preferences').closest('details').open).toBe(false)
  expect(screen.queryByText(/Quiz score/i)).toBeNull()
  expect(screen.queryByText(/1\/1/)).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'View submitted work' }))
  expect(await screen.findByRole('dialog', { name: 'Submitted work summary' })).toBeTruthy()
  expect(await screen.findByText('Used unique constraint.')).toBeTruthy()
})

it('enforces CB-1 closed-book commitment, paste/devtools/contextmenu guards, and 300ms debounced blur without draft loss', async () => {
  const recordedEvents = []
  const closedBookEnrollment = {
    ...recruitmentEnrollment,
    id: '99',
    metadata: { ...recruitmentEnrollment.metadata, researchAllowed: false },
  }
  apiRequest.mockImplementation(async (url, options) => {
    if (url === '/v2/me') return { id: '7', role: 'STUDENT' }
    if (url === '/v2/enrollments/99') return closedBookEnrollment
    if (url === '/v2/enrollments/99/tasks/10/submission') return { submissionId: '601', status: 'DRAFT', revision: 0, items: [] }
    if (url === '/v2/enrollments/99/tasks/11/submission') return { submissionId: '602', status: 'DRAFT', revision: 0, items: [] }
    if (url === '/v2/enrollments/99/results') return { enrollmentId: '99', tasks: [], practicedSkills: [] }
    if (url === '/v2/enrollments/99/integrity-events') {
      recordedEvents.push(JSON.parse(options.body))
      return { recorded: true }
    }
    return {}
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/simulations/java-backend?enrollment=99']}>
        <Routes>
          <Route path="/simulations/:slug" element={<CoreSimulationPage />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  const gateDialog = await screen.findByRole('dialog', { name: 'Restricted attempt' })
  expect(within(gateDialog).getByText('Closed-Book Commitment')).toBeTruthy()
  fireEvent.click(within(gateDialog).getByRole('button', { name: 'Enter attempt' }))

  await waitFor(() => expect(screen.getByLabelText('Solution *').disabled).toBe(false))
  expect(screen.getByText(/Closed-Book Active · Interruptions: 0/)).toBeTruthy()

  // Type a draft, then trigger paste, contextmenu, and F12 -> draft must remain untouched
  const textarea = screen.getByLabelText('Solution *')
  fireEvent.change(textarea, { target: { value: 'My original idempotency key design' } })
  fireEvent.paste(textarea)
  expect(screen.getByText(/External paste is disabled during Closed-Book mode/)).toBeTruthy()
  expect(textarea.value).toBe('My original idempotency key design')

  fireEvent.contextMenu(textarea)
  expect(screen.getByText(/Right-click context menu is disabled during Closed-Book mode/)).toBeTruthy()

  fireEvent.keyDown(window, { key: 'F12' })
  expect(screen.getByText(/Developer tools shortcuts are disabled during Closed-Book mode/)).toBeTruthy()
  expect(textarea.value).toBe('My original idempotency key design')

  // Debounced blur < 300ms cancelled by focus -> zero false interruption
  vi.useFakeTimers()
  try {
    fireEvent(window, new Event('blur'))
    await vi.advanceTimersByTimeAsync(150)
    fireEvent(window, new Event('focus'))
    await vi.advanceTimersByTimeAsync(250)
    expect(recordedEvents).toHaveLength(0)

    // Genuine blur >= 300ms pauses attempt & increments counter
    fireEvent(window, new Event('blur'))
    await vi.advanceTimersByTimeAsync(320)
  } finally {
    vi.useRealTimers()
  }

  expect(await screen.findByRole('dialog', { name: 'Attempt paused' })).toBeTruthy()
  expect(screen.getByText(/Closed-Book Active · Interruptions: 1/)).toBeTruthy()
  expect(textarea.value).toBe('My original idempotency key design')
  await waitFor(() => expect(recordedEvents).toHaveLength(1))
  expect(recordedEvents[0].kind).toBe('TAB_HIDDEN')
})
