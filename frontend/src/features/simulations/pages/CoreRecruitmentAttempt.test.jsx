// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
