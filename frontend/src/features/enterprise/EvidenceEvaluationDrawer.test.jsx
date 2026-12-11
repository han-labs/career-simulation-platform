// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import EvidenceEvaluationDrawer from './EvidenceEvaluationDrawer.jsx'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'

vi.mock('../../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
  API_BASE_URL: '/api',
}))

vi.mock('../../shared/api/coreApi.js', async importOriginal => {
  const actual = await importOriginal()
  return {
    ...actual,
    command: vi.fn(),
  }
})

beforeEach(() => {
  apiRequest.mockReset()
  command.mockReset()
})

afterEach(() => cleanup())

const row = {
  reference: '88',
  completedAt: '2026-12-08T06:00:00Z',
  cvSubmissionId: '16',
  canInvite: true,
  finalizedTasks: 2,
  requiredTasks: 2,
}

it('renders Evidence-First drawer with original work first, AI reference, and feedback draft flow', async () => {
  const rowWithMeta = {
    ...row,
    applicantPhone: '0901234567',
    applicantEmail: 'minh.anh@example.com',
    applicantNote: 'Excited about distributed Java teams',
    attemptNumber: 2,
    resubmittedAfterReview: true,
    hasCv: true,
  }

  apiRequest.mockResolvedValue({
    enrollmentId: '88',
    cvMatchPercent: 78,
    fitSignal: 'HIGH_FIT',
    fitSummary: 'Strong Java fundamentals supported by clean idempotency submission.',
    workTakeaway: 'Implemented unique constraint and clear rollback notes.',
    quizTakeaway: 'Available immediately for onsite interviews in HCMC.',
    cvMatchBreakdown: {
      matchedOnCv: ['Java 17', 'Spring Boot'],
      missingOnCvOrVerifyInWorkSample: ['PostgreSQL locking'],
    },
    objectiveWorkSummary: ['Implemented idempotency key check in controller.'],
    rubricAssessment: [
      {
        criterionName: 'Correctness',
        weightPercent: 50,
        suggestedScore: 'Strong',
        evidenceQuote: 'Used unique constraint on request_id',
        gapNote: '',
      },
    ],
    originalWorkSample: [
      {
        taskId: '10',
        position: 1,
        taskTitle: 'API Idempotency',
        taskType: 'PRACTICAL',
        deliverables: [
          { definitionName: 'Design summary', format: 'TEXT', contentText: 'Use unique index + idempotency key header.' },
          { definitionName: 'Demo repo', format: 'URL', contentUrl: 'https://github.com/example/orders-api' },
          { definitionName: 'Invalid script link', format: 'URL', contentUrl: 'javascript:alert(1)' },
        ],
      },
    ],
    quizAnswers: [
      {
        taskTitle: 'Screening Quiz',
        questions: [
          {
            questionId: 'q1',
            questionText: 'Start availability?',
            options: ['Immediately', 'In 2 weeks'],
            selectedAnswer: 'Immediately',
          },
        ],
      },
    ],
    suggestedInterviewQuestions: ['How would you handle key expiration?'],
    hrDecision: 'PENDING',
    reviewStage: 'REVIEWING',
    provenance: 'AI',
  })

  command.mockResolvedValue({
    enrollmentId: '88',
    feedbackDraft: 'Thank you for completing the practical job experience.',
    hrDecision: 'SHORTLISTED',
  })

  const onInvite = vi.fn()
  const onReject = vi.fn()
  const onOpenCv = vi.fn()
  const onOpenWorkSample = vi.fn()
  render(
    <I18nProvider initialLocale="en">
      <EvidenceEvaluationDrawer
        candidateRow={rowWithMeta}
        candidateName="Minh Anh"
        onClose={() => {}}
        onOpenCv={onOpenCv}
        onOpenWorkSample={onOpenWorkSample}
        onInvite={onInvite}
        onReject={onReject}
      />
    </I18nProvider>,
  )

  expect(screen.getByText('2. Candidate work sample (Original)')).toBeTruthy()
  expect(screen.getByText('3. Quick screening quiz')).toBeTruthy()
  expect(screen.getByText('Re-applied #2')).toBeTruthy()
  expect(screen.getByText(/Excited about distributed Java teams/)).toBeTruthy()
  expect(await screen.findByRole('img', { name: '1. CV–JD Match (Reference): 78%' })).toBeTruthy()
  expect(screen.getByText('78%')).toBeTruthy()
  expect(screen.getByText('78 / 100%')).toBeTruthy()

  // Verbatim answers & quiz responses are collapsed by default inside <details>
  const workDetails = screen.getByText('View detailed candidate answers').closest('details')
  const quizDetails = screen.getByText('View detailed quiz responses').closest('details')
  expect(workDetails.open).toBe(false)
  expect(quizDetails.open).toBe(false)
  fireEvent.click(screen.getByText('View detailed candidate answers'))
  fireEvent.click(screen.getByText('View detailed quiz responses'))

  expect(screen.getByText('Use unique index + idempotency key header.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'https://github.com/example/orders-api' }).getAttribute('href')).toBe('https://github.com/example/orders-api')
  expect(screen.queryByRole('link', { name: 'javascript:alert(1)' })).toBeNull()
  expect(screen.getByText('javascript:alert(1)')).toBeTruthy()
  expect(screen.getByText('Start availability?')).toBeTruthy()
  expect(screen.getByText('Immediately')).toBeTruthy()
  expect(screen.getByText('Used unique constraint on request_id')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'View CV' }))
  expect(onOpenCv).toHaveBeenCalledWith(rowWithMeta)

  fireEvent.click(screen.getByRole('button', { name: 'Open work modal' }))
  expect(onOpenWorkSample).toHaveBeenCalledWith(rowWithMeta)

  fireEvent.change(screen.getByRole('combobox', { name: 'Application status' }), { target: { value: 'REVIEWED' } })
  await waitFor(() =>
    expect(command).toHaveBeenCalledWith('/v2/enterprise/applications/88/stage', { stage: 'REVIEWED' }, undefined, 'PATCH'),
  )

  fireEvent.click(screen.getByRole('button', { name: 'Draft feedback with AI' }))
  const suggestionCard = await screen.findByRole('region', { name: 'AI Feedback Suggestion' })
  expect(suggestionCard.textContent).toContain('Thank you for completing the practical job experience.')
  expect(screen.getByLabelText('Feedback draft').value).toBe('')
  fireEvent.click(screen.getByRole('button', { name: 'Use in email / Add to feedback' }))
  expect(screen.getByDisplayValue('Thank you for completing the practical job experience.')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Invite to interview' }))
  expect(onInvite).toHaveBeenCalledWith(rowWithMeta, 'Thank you for completing the practical job experience.')

  fireEvent.click(screen.getByRole('button', { name: 'Polite rejection' }))
  expect(onReject).toHaveBeenCalledWith(rowWithMeta, 'Thank you for completing the practical job experience.')
})
