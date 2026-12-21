// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import I18nProvider from '../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../shared/api/httpClient.js'
import RecommendedJobsSection from './simulations/components/RecommendedJobsSection.jsx'
import RecruitmentInbox from './enterprise/RecruitmentInbox.jsx'
import WizardStepExperience from './enterprise/wizard/WizardStepExperience.jsx'
import WizardStepQuiz from './enterprise/wizard/WizardStepQuiz.jsx'
import { buildScenarioDraftPayload, createBlankWizardState, versionToWizardState } from './enterprise/wizard/wizardUtils.js'
import EvidenceEvaluationDrawer from './enterprise/EvidenceEvaluationDrawer.jsx'
import CoreSimulationPage from './simulations/pages/CoreSimulationPage.jsx'

vi.mock('../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
  API_BASE_URL: '/api',
  getAccountGeneration: () => 0,
  subscribeAccount: () => () => {},
}))

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
  window.HTMLElement.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('renders RecommendedJobsSection with reco-section--horizontal for Jobs page layout', async () => {
  apiRequest.mockResolvedValueOnce({
    coldStart: false,
    provenance: 'DETERMINISTIC',
    items: [
      {
        scenarioId: 1,
        slug: 'backend-intern',
        title: 'Backend Intern',
        company: 'VietCloud',
        matchScore: 90,
        fitTier: 'STRONG_FIT',
        matchedSkills: ['Java'],
        missingSkills: [],
        reasons: ['Matches Java skills'],
      },
    ],
  })

  const { container } = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <RecommendedJobsSection enabled limit={4} variant="horizontal" />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Backend Intern')).toBeTruthy()
  expect(container.querySelector('.reco-section--horizontal')).toBeTruthy()
  expect(container.querySelector('.reco-section--compact-vertical')).toBeNull()
})

it('shows top 3 Employer responses inline and supports Search, Filter & Sort in View all modal', async () => {
  const responses = [
    {
      id: 'resp-1',
      enterprise: 'AlphaTech',
      programTitle: 'Backend Intern',
      scenarioSlug: 'backend-intern',
      title: 'Technical Interview Invite',
      body: 'Please join our interview on Friday.',
      source: 'APPLICATION_INVITE',
      responseStatus: 'INVITED',
      sentAt: '2026-12-20T10:00:00Z',
    },
    {
      id: 'resp-2',
      enterprise: 'BetaCorp',
      programTitle: 'Frontend Fresher',
      scenarioSlug: 'frontend-fresher',
      title: 'Application Update',
      body: 'Thank you for applying, we chose another match.',
      source: 'APPLICATION_REJECT',
      responseStatus: 'NOT_SUITABLE',
      sentAt: '2026-12-19T10:00:00Z',
    },
    {
      id: 'resp-3',
      enterprise: 'GammaLab',
      programTitle: 'QA Engineer',
      scenarioSlug: 'qa-engineer',
      title: 'HR Constructive Feedback',
      body: 'Good API edge-case coverage, strengthen SQL isolation cases.',
      source: 'APPLICATION_FEEDBACK',
      responseStatus: 'FEEDBACK',
      sentAt: '2026-12-18T10:00:00Z',
    },
    {
      id: 'resp-4',
      enterprise: 'DeltaSys',
      programTitle: 'DevOps Intern',
      scenarioSlug: 'devops-intern',
      title: 'Earlier Invitation',
      body: 'Legacy invitation from earlier batch.',
      source: 'RECRUITMENT_INVITATION',
      responseStatus: 'PENDING',
      sentAt: '2026-12-10T10:00:00Z',
    },
  ]

  apiRequest.mockResolvedValueOnce({ invitations: responses, nextBefore: null })

  const { container } = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <RecruitmentInbox variant="compact" />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Employer responses')).toBeTruthy()
  expect(container.querySelectorAll('.recruitment-compact-card')).toHaveLength(3)
  expect(screen.getByText('Interview invitation')).toBeTruthy()
  expect(screen.getByText('Polite rejection')).toBeTruthy()
  expect(screen.getByText('HR feedback')).toBeTruthy()
  expect(screen.queryByText('DevOps Intern')).toBeNull()

  fireEvent.click(screen.getAllByRole('button', { name: /View all/ })[0])
  const modal = await screen.findByRole('dialog', { name: 'Employer responses' })
  expect(within(modal).getAllByRole('button', { name: /AlphaTech|BetaCorp|GammaLab|DeltaSys/ })).toHaveLength(4)

  fireEvent.click(within(modal).getByRole('button', { name: 'Feedback' }))
  expect(within(modal).getByText('QA Engineer')).toBeTruthy()
  expect(within(modal).queryByText('Backend Intern')).toBeNull()

  fireEvent.click(within(modal).getByRole('button', { name: 'All' }))
  fireEvent.change(within(modal).getByRole('combobox', { name: 'Sort responses' }), { target: { value: 'oldest' } })
  const rowsOldestFirst = within(modal).getAllByRole('button', { name: /AlphaTech|BetaCorp|GammaLab|DeltaSys/ })
  expect(rowsOldestFirst[0].textContent).toContain('DevOps Intern')

  fireEvent.change(within(modal).getByRole('searchbox', { name: 'Search employer responses' }), { target: { value: 'isolation' } })
  expect(within(modal).getByText('QA Engineer')).toBeTruthy()
  expect(within(modal).queryByText('DevOps Intern')).toBeNull()

  fireEvent.change(within(modal).getByRole('searchbox', { name: 'Search employer responses' }), { target: { value: 'nonexistent-keyword' } })
  expect(within(modal).getByText('No employer responses match these filters.')).toBeTruthy()
  fireEvent.click(within(modal).getByRole('button', { name: 'Reset filters' }))
  expect(within(modal).getAllByRole('button', { name: /AlphaTech|BetaCorp|GammaLab|DeltaSys/ })).toHaveLength(4)
})

it('handles Closed-Book server-anchored countdown, edit lock on timeout, copy block, PrintScreen incident, exceeded alert, and 409 retake message', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const now = new Date('2026-12-21T10:00:00Z')
  vi.setSystemTime(now)

  const recordedEvents = []
  const enrollment = {
    id: '55',
    scenarioVersionId: '90',
    status: 'IN_PROGRESS',
    revision: 0,
    progressionMode: 'RECRUITMENT',
    deadlineAt: new Date(now.getTime() + 45_000).toISOString(),
    interruptionCount: 3,
    closedBookPolicy: { timeLimitMinutes: 45, maxInterruptions: 3, maxAttempts: 1 },
    metadata: {
      title: 'Closed-Book Security Test',
      targetRole: 'Security Intern',
      experienceMode: 'RECRUITMENT',
      researchAllowed: false,
      closedBookPolicy: { timeLimitMinutes: 45, maxInterruptions: 3, maxAttempts: 1 },
    },
    tasks: [
      {
        id: '10',
        position: 1,
        title: 'Analyze CSRF vector',
        workplaceContext: 'Inspect session cookie flags.',
        instructions: 'Write your mitigation plan without copying the prompt.',
        required: true,
        taskType: 'PRACTICAL',
        definitions: [{ id: '100', position: 1, name: 'Mitigation', format: 'TEXT', required: true, validationConfig: { maxLength: 2000 } }],
        resources: [],
      },
    ],
    progression: [{ taskId: '10', accessible: true, finalized: false, reviewed: false }],
  }

  apiRequest.mockImplementation(async (url, options) => {
    if (url === '/v2/me') return { id: '7', role: 'STUDENT', email: 'student@jobvibe.test', displayName: 'Student' }
    if (url === '/v2/enrollments/55') return enrollment
    if (url === '/v2/enrollments/55/tasks/10/submission') return { submissionId: '501', status: 'DRAFT', revision: 0, items: [] }
    if (url === '/v2/enrollments/55/results') return { enrollmentId: '55', tasks: [], practicedSkills: [] }
    if (url === '/v2/enrollments/55/integrity-events') {
      recordedEvents.push(JSON.parse(options.body))
      return { recorded: true }
    }
    return {}
  })

  try {
    render(
      <I18nProvider initialLocale="en">
        <MemoryRouter initialEntries={['/simulations/security-test?enrollment=55']}>
          <Routes>
            <Route path="/simulations/:slug" element={<CoreSimulationPage />} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>,
    )

    const gate = await screen.findByRole('dialog', { name: 'Restricted attempt' })
    fireEvent.click(within(gate).getByRole('button', { name: 'Enter attempt' }))

    await waitFor(() => expect(screen.getByLabelText('Mitigation *').disabled).toBe(false))
    expect(screen.getByText(/Closed-Book Active · Interruptions: 3/)).toBeTruthy()
    expect(screen.getByText(/Remaining: 00:45/)).toBeTruthy()

    // Prompt has user-select none class & blocks copy, while textarea still exists cleanly
    const instructionsHeading = screen.getByRole('heading', { name: 'Here is your task' })
    const instructionsSection = instructionsHeading.closest('section')
    expect(instructionsSection.className).toContain('core-closed-book-prompt')
    fireEvent.copy(instructionsSection)
    expect(screen.getByText('Copying question content is disabled in Closed-Book mode.')).toBeTruthy()

    // Type answer, trigger PrintScreen -> exceeds maxInterruptions (3 -> 4 > 3), displays red alert & records event
    const textarea = screen.getByLabelText('Mitigation *')
    fireEvent.change(textarea, { target: { value: 'SameSite=Lax + CSRF synchronizer token.' } })
    fireEvent.keyDown(window, { key: 'PrintScreen', code: 'PrintScreen' })
    expect(screen.getByText(/Screen capture \(PrintScreen\) is prohibited in Closed-Book mode/)).toBeTruthy()
    expect(screen.getByText(/Closed-Book Active · Interruptions: 4/)).toBeTruthy()
    expect(screen.getByText(/Warning: Interruption limit exceeded \(4\/3\)/)).toBeTruthy()
    await waitFor(() => expect(recordedEvents).toHaveLength(1))

    // Advance 46s so server countdown reaches 00:00 -> locks textarea edit while allowing submit
    await act(async () => {
      await vi.advanceTimersByTimeAsync(46_000)
    })
    expect(screen.getByText(/Time limit reached\. Please review and submit your saved work\./)).toBeTruthy()
    expect(screen.getByLabelText('Mitigation *').closest('fieldset').disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Submit task' }).disabled).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})

it('shows Closed-Book 409 retake limit message cleanly with link to existing submission', async () => {
  apiRequest.mockImplementation(async (url, options) => {
    if (url.startsWith('/v2/scenarios/closed-test')) {
      return {
        id: '10',
        slug: 'closed-test',
        scenarioVersionId: '20',
        metadata: {
          title: 'Closed Book Test',
          targetRole: 'Backend Intern',
          experienceMode: 'RECRUITMENT',
          researchAllowed: false,
          closedBookPolicy: { timeLimitMinutes: 45, maxInterruptions: 3, maxAttempts: 1 },
        },
        tasks: [],
      }
    }
    if (url.startsWith('/v2/enrollments?scenarioVersionId=20')) {
      return [{ id: '44', scenarioVersionId: '20', status: 'COMPLETED' }]
    }
    if (url.startsWith('/v2/me/saved-experiences')) return []
    if (url === '/v2/me') return { id: '7', role: 'STUDENT', email: 'student@jobvibe.test', displayName: 'Student' }
    if (url === '/v2/me/cvs') return [{ id: '1', title: 'My CV' }]
    if (url === '/v2/me/candidate-profile') return { displayName: 'Student', details: { phone: '0909123456' } }
    if (url === '/v2/scenario-versions/20/enrollments' && options?.method === 'POST') {
      const err = new Error('This Closed-Book assessment allows at most 1 attempt(s).')
      err.status = 409
      throw err
    }
    return {}
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/simulations/closed-test']}>
        <Routes>
          <Route element={<Outlet context={{ role: 'STUDENT' }} />}>
            <Route path="/simulations/:slug" element={<CoreSimulationPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  const [submitAgain] = await screen.findAllByRole('button', { name: 'Re-apply / Try again' })
  fireEvent.click(submitAgain)
  const applyDialog = await screen.findByRole('dialog')
  fireEvent.click(within(applyDialog).getByRole('button', { name: 'Submit profile & continue' }))
  fireEvent.click(await within(applyDialog).findByRole('button', { name: 'Start Job Explore' }))
  expect(await screen.findByText('Closed-Book attempt limit reached')).toBeTruthy()
  expect(screen.getByText('This Closed-Book assessment allows at most 1 attempt(s).')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'View existing submission' }).getAttribute('href')).toBe('/simulations/closed-test/results?enrollment=44')
})

it('configures Closed-Book policy in WizardStepExperience, optional correctOption in WizardStepQuiz, and Top Integrity Alert + Quiz verdicts in EvidenceEvaluationDrawer', async () => {
  // 1. Wizard Closed-Book policy serialization + hydration
  const blank = { ...createBlankWizardState(), experienceTitle: 'Security Lab' }
  const onExpChange = vi.fn()
  const { rerender } = render(
    <I18nProvider initialLocale="en">
      <WizardStepExperience
        state={blank}
        validation={{ valid: true }}
        libraryVersions={[]}
        onChange={onExpChange}
        onEditJd={vi.fn()}
        onBack={vi.fn()}
        onSaveDraft={vi.fn()}
        onContinue={vi.fn()}
        busy={false}
      />
    </I18nProvider>,
  )

  fireEvent.click(screen.getByRole('radio', { name: /Closed-book/ }))
  expect(onExpChange).toHaveBeenCalledWith(expect.objectContaining({ researchAllowed: false }))

  const cbState = { ...blank, researchAllowed: false, closedBookTimeLimitMinutes: 60, closedBookMaxInterruptions: 2, closedBookMaxAttempts: 2 }
  rerender(
    <I18nProvider initialLocale="en">
      <WizardStepExperience
        state={cbState}
        validation={{ valid: true }}
        libraryVersions={[]}
        onChange={onExpChange}
        onEditJd={vi.fn()}
        onBack={vi.fn()}
        onSaveDraft={vi.fn()}
        onContinue={vi.fn()}
        busy={false}
      />
    </I18nProvider>,
  )
  expect(screen.getByLabelText('Time limit (min)').value).toBe('60')
  expect(screen.getByLabelText('Max interruptions before alert').value).toBe('2')
  expect(screen.getByLabelText('Max attempts').value).toBe('2')

  const payload = buildScenarioDraftPayload({
    ...cbState,
    screeningQuestions: [
      { id: 'sq_1', question: 'Which HTTP status means Conflict?', type: 'SINGLE_CHOICE', options: ['409', '200'], required: true, correctOption: '409' },
    ],
  }, '10')
  expect(payload.metadata.closedBookPolicy).toEqual({ timeLimitMinutes: 60, maxInterruptions: 2, maxAttempts: 2 })
  const restored = versionToWizardState({ slug: 'x', status: 'DRAFT', metadata: payload.metadata, tasks: payload.tasks })
  expect(restored.closedBookTimeLimitMinutes).toBe(60)
  expect(restored.closedBookMaxAttempts).toBe(2)
  expect(restored.screeningQuestions[0].correctOption).toBe('409')

  cleanup()

  // 2. WizardStepQuiz optional answer key toggle
  const onQuizChange = vi.fn()
  render(
    <I18nProvider initialLocale="en">
      <WizardStepQuiz
        state={{
          screeningQuestions: [
            { id: 'q1', question: 'Idempotent HTTP method?', type: 'SINGLE_CHOICE', options: ['PUT', 'POST'], required: true },
          ],
        }}
        onChange={onQuizChange}
        stepError=""
        onBack={vi.fn()}
        onNext={vi.fn()}
      />
    </I18nProvider>,
  )
  expect(screen.getByText(/Optional answer key/)).toBeTruthy()
  fireEvent.click(screen.getAllByRole('button', { name: 'Answer key' })[0])
  expect(onQuizChange).toHaveBeenCalledWith({
    screeningQuestions: [
      { id: 'q1', question: 'Idempotent HTTP method?', type: 'SINGLE_CHOICE', options: ['PUT', 'POST'], required: true, correctOption: 'PUT' },
    ],
  })

  cleanup()

  // 3. EvidenceEvaluationDrawer Top High-Risk Integrity Alert Banner + CORRECT/INCORRECT/HR_REVIEW pills
  apiRequest.mockResolvedValueOnce({
    hrDecision: 'PENDING',
    reviewStage: 'REVIEWING',
    integrityAlert: {
      closedBook: true,
      totalInterruptions: 5,
      tabHiddenCount: 4,
      fullscreenExitCount: 1,
      maxInterruptions: 3,
      attemptNumber: 1,
      durationMinutes: 32,
      flaggedHighRisk: true,
    },
    quizSummary: {
      knowledgePassed: 1,
      knowledgeTotal: 2,
      knowledgeNotes: [
        { question: 'HTTP Conflict?', selectedAnswer: '409', verdict: 'CORRECT', note: 'Matches answer key' },
        { question: 'HTTP Created?', selectedAnswer: '200', verdict: 'INCORRECT', note: 'Expected 201' },
        { question: 'Expected start?', selectedAnswer: 'Next Monday', verdict: 'HR_REVIEW', note: 'Logistics note' },
      ],
    },
    quizAnswers: [],
  })

  render(
    <I18nProvider initialLocale="en">
      <EvidenceEvaluationDrawer
        candidateRow={{ reference: 'ref-cb', candidateName: 'Tran Van B', reviewStage: 'REVIEWING' }}
        candidateName="Tran Van B"
        onClose={vi.fn()}
      />
    </I18nProvider>,
  )

  const alerts = await screen.findAllByRole('alert')
  expect(alerts.some(el => el.className.includes('evidence-integrity-top-banner--danger'))).toBe(true)
  expect(screen.getByText(/High-risk Closed-Book alert/)).toBeTruthy()
  expect(screen.getByText(/5 interruptions exceeded threshold/)).toBeTruthy()
  expect(screen.getByText('Knowledge Check: 1/2 correct')).toBeTruthy()
  expect(screen.getByText('Correct')).toBeTruthy()
  expect(screen.getByText('Incorrect')).toBeTruthy()
  expect(screen.getByText('HR Info')).toBeTruthy()
})
