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
  apiRequest.mockResolvedValue({
    enrollmentId: '88',
    cvMatchPercent: 78,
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
    suggestedInterviewQuestions: ['How would you handle key expiration?'],
    hrDecision: 'PENDING',
    provenance: 'AI',
  })

  command.mockResolvedValue({
    enrollmentId: '88',
    feedbackDraft: 'Thank you for completing the practical job experience.',
    hrDecision: 'SHORTLISTED',
  })

  const onInvite = vi.fn()
  render(
    <I18nProvider initialLocale="en">
      <EvidenceEvaluationDrawer
        candidateRow={row}
        candidateName="Minh Anh"
        onClose={() => {}}
        onInvite={onInvite}
      />
    </I18nProvider>,
  )

  expect(screen.getByText('Candidate work sample (Original)')).toBeTruthy()
  expect(screen.getByText('Quick screening quiz')).toBeTruthy()
  expect(await screen.findByText('78%')).toBeTruthy()
  expect(screen.getByText('Used unique constraint on request_id')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Draft feedback with AI' }))
  await waitFor(() =>
    expect(screen.getByDisplayValue('Thank you for completing the practical job experience.')).toBeTruthy(),
  )

  fireEvent.click(screen.getByRole('button', { name: 'Invite to interview' }))
  expect(onInvite).toHaveBeenCalledWith(row)
})
