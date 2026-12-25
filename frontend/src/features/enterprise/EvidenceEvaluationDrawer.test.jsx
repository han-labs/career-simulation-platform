// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import EvidenceEvaluationDrawer from './EvidenceEvaluationDrawer.jsx'
import EmailSettingsDialog from './EmailSettingsDialog.jsx'
import HighlightedSnippet from './HighlightedSnippet.jsx'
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
    workExecutiveSummary: 'Delivered transactional outbox & unique constraint pattern.',
    workTakeaway: 'Implemented unique constraint and clear rollback notes.',
    quizTakeaway: 'Available immediately for onsite interviews in HCMC.',
    cvMatchDetails: {
      overallScore: 78,
      requiredSkillsScore: 85,
      secondaryToolsScore: 72,
      roleAlignmentScore: 80,
      evidenceDepthScore: 65,
      matchedKeywords: ['Java 17', 'Spring Boot'],
      partialKeywords: ['Kafka'],
      missingKeywords: ['PostgreSQL locking'],
      methodologyNote: 'Weighted ATS score: 50% core skills, 20% role, 15% tools, 15% project depth.',
      jdHighlights: [{ text: 'Require Java 17 + Spring Boot microservices', matchedTerms: ['Java 17', 'Spring Boot'] }],
      cvHighlights: [{ text: 'Built Spring Boot APIs with Java 17 at FPT', matchedTerms: ['Spring Boot', 'Java 17'] }],
    },
    cvMatchBreakdown: {
      matchedOnCv: ['Java 17', 'Spring Boot'],
      missingOnCvOrVerifyInWorkSample: ['PostgreSQL locking'],
    },
    rubricWeightedScore: 88,
    objectiveWorkSummary: ['Implemented idempotency key check in controller.'],
    rubricAssessment: [
      {
        criterionName: 'Correctness',
        weightPercent: 50,
        scoreOutOf10: 9,
        rating: 'STRONG',
        suggestedScore: 'Strong',
        evidenceQuote: 'Used unique constraint on request_id',
        strengthNote: 'Handles duplicate retries atomically.',
        gapNote: 'Verify retry backoff strategy.',
      },
    ],
    quizSummary: {
      quickFacts: [{ label: 'Availability', value: 'Immediately' }],
      knowledgePassed: 2,
      knowledgeTotal: 2,
      summary: 'Strong alignment with HR screening questions.',
      knowledgeNotes: [{ question: 'Idempotency header?', selectedAnswer: 'Idempotency-Key', verdict: 'ALIGNED', note: 'Standard REST choice' }],
    },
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
  expect(screen.getAllByRole('button', { name: /Compare CV & JD/ })).toHaveLength(1)
  expect(screen.getByText('78%')).toBeTruthy()
  expect(screen.getByText('Weighted Rubric Fit: 88/100')).toBeTruthy()
  expect(screen.getByText('9/10 · Strong')).toBeTruthy()
  expect(screen.getByText('Knowledge Check: 2/2 aligned')).toBeTruthy()
  expect(screen.getByText('HR Quick Facts')).toBeTruthy()
  expect(screen.getByText('Availability')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Draft feedback with AI/i })).toBeNull()

  // Compare CV & JD modal opens with weighted bars & highlighted snippets
  fireEvent.click(screen.getByRole('button', { name: 'Compare CV & JD' }))
  const compareModal = await screen.findByRole('dialog', { name: /Compare CV & JD · Minh Anh/ })
  expect(within(compareModal).getByText('Core skills (50%)')).toBeTruthy()
  expect(compareModal.querySelectorAll('mark.ats-highlight').length).toBeGreaterThanOrEqual(2)
  fireEvent.click(within(compareModal).getAllByRole('button', { name: 'Close' }).at(-1))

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
  expect(screen.getAllByText('Immediately').length).toBeGreaterThanOrEqual(1)
  expect(screen.getByText('Used unique constraint on request_id')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'View CV' }))
  expect(onOpenCv).toHaveBeenCalledWith(rowWithMeta)

  fireEvent.click(screen.getByRole('button', { name: 'Open work modal' }))
  expect(onOpenWorkSample).toHaveBeenCalledWith(rowWithMeta)

  fireEvent.change(screen.getByRole('combobox', { name: 'Application status' }), { target: { value: 'REVIEWED' } })
  await waitFor(() =>
    expect(command).toHaveBeenCalledWith('/v2/enterprise/applications/88/stage', { stage: 'REVIEWED' }, undefined, 'PATCH'),
  )

  fireEvent.change(screen.getByLabelText('Feedback draft'), {
    target: { value: 'Thank you for completing the practical job experience.' },
  })
  expect(screen.getByDisplayValue('Thank you for completing the practical job experience.')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Invite to interview' }))
  expect(onInvite).toHaveBeenCalledWith(rowWithMeta, 'Thank you for completing the practical job experience.')

  fireEvent.click(screen.getByRole('button', { name: 'Polite rejection' }))
  expect(onReject).toHaveBeenCalledWith(rowWithMeta, 'Thank you for completing the practical job experience.')
})

it('renders inspectionStatus badges and distinct email delivery banners including Gmail App Password setup tip', async () => {
  apiRequest.mockResolvedValue({
    enrollmentId: '88',
    feedbackDraft: 'Strong backend architecture notes.',
    hrDecision: 'PENDING',
    reviewStage: 'REVIEWING',
    originalWorkSample: [
      {
        taskId: '10',
        position: 1,
        taskTitle: 'Deliverable inspection',
        deliverables: [
          { definitionName: 'Design doc', format: 'FILE', fileName: 'design.pdf', inspectionStatus: 'EXTRACTED_TEXT' },
          { definitionName: 'App bundle', format: 'FILE', fileName: 'bundle.zip', inspectionStatus: 'BINARY_MANUAL_REVIEW' },
          { definitionName: 'Inline notes', format: 'TEXT', contentText: 'Plain summary', inspectionStatus: 'TEXT_INLINE' },
        ],
      },
    ],
    quizAnswers: [],
  })

  const onOpenEmailSettings = vi.fn()
  command
    .mockResolvedValueOnce({
      enrollmentId: '88',
      feedbackDraft: 'Strong backend architecture notes.',
      emailDeliveryStatus: 'FAILED',
      emailDeliveryError: 'Invalid Gmail App Password',
    })
    .mockResolvedValueOnce({
      enrollmentId: '88',
      feedbackDraft: 'Strong backend architecture notes.',
      emailDeliveryStatus: 'SENT',
      emailDeliveryError: null,
    })
    .mockResolvedValueOnce({
      enrollmentId: '88',
      feedbackDraft: 'Strong backend architecture notes.',
      emailDeliveryStatus: 'IN_APP_ONLY',
      emailDeliveryError: null,
    })

  render(
    <I18nProvider initialLocale="en">
      <EvidenceEvaluationDrawer
        candidateRow={row}
        candidateName="Minh Anh"
        onClose={() => {}}
        onOpenEmailSettings={onOpenEmailSettings}
      />
    </I18nProvider>,
  )

  fireEvent.click(await screen.findByText('View detailed candidate answers'))
  expect(screen.getByText('AI Read (Text/PDF)')).toBeTruthy()
  expect(screen.getByText('Binary File — Manual HR Review')).toBeTruthy()

  // FAILED delivery -> warning banner with exact error + Open Email Settings CTA
  fireEvent.click(screen.getByRole('button', { name: 'Save & send feedback' }))
  expect(await screen.findByText(/Feedback saved in-app, but email delivery failed: Invalid Gmail App Password/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Open Email Settings' }))
  expect(onOpenEmailSettings).toHaveBeenCalledTimes(1)

  // SENT delivery -> green success message
  fireEvent.click(screen.getByRole('button', { name: 'Save & send feedback' }))
  expect(await screen.findByText('Feedback saved and email sent to candidate.')).toBeTruthy()

  // IN_APP_ONLY delivery -> neutral info notice
  fireEvent.click(screen.getByRole('button', { name: 'Save & send feedback' }))
  expect(await screen.findByText(/Feedback saved in-app only/)).toBeTruthy()

  cleanup()
  apiRequest.mockResolvedValueOnce({ provider: 'DISABLED', smtpHost: 'smtp.gmail.com', smtpPort: 587, smtpTls: true })
  command.mockResolvedValueOnce({ provider: 'SMTP', hasSmtpPassword: true })
  render(
    <I18nProvider initialLocale="en">
      <EmailSettingsDialog onClose={() => {}} />
    </I18nProvider>,
  )

  fireEvent.click(await screen.findByRole('radio', { name: /SMTP/ }))
  expect(screen.getByText(/Google Account → Security → 2-Step Verification → App passwords/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Sender name'), { target: { value: 'HR Team' } })
  fireEvent.change(screen.getByLabelText('Sender email'), { target: { value: 'hr@company.com' } })
  fireEvent.change(screen.getByLabelText('SMTP username'), { target: { value: 'hr@gmail.com' } })
  fireEvent.change(screen.getByLabelText('SMTP password / App Password'), { target: { value: 'abcd efgh ijkl mnop' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save email configuration' }))

  await waitFor(() => expect(command).toHaveBeenCalledWith(
    '/v2/enterprise/email-config',
    expect.objectContaining({ provider: 'SMTP', smtpPassword: 'abcdefghijklmnop' }),
    undefined,
    'PUT',
  ))
})

it('renders a two-row header keeping stage selector and action buttons separated from metadata badges', async () => {
  apiRequest.mockResolvedValue({
    enrollmentId: '99',
    feedbackDraft: '',
    hrDecision: 'PENDING',
    reviewStage: 'REVIEWING',
    originalWorkSample: [],
    quizAnswers: [],
  })

  const firstView = render(
    <I18nProvider initialLocale="en">
      <EvidenceEvaluationDrawer
        candidateRow={{
          reference: '99',
          appliedAt: '2026-10-12T08:00:00Z',
          attemptNumber: 1,
          resubmitted: false,
          reviewStage: 'REVIEWING',
        }}
        candidateName="Linh Nguyen"
        onClose={() => {}}
        onInvite={() => {}}
        onReject={() => {}}
      />
    </I18nProvider>,
  )

  expect(firstView.container.querySelector('.evidence-drawer-meta-row')).toBeTruthy()
  expect(firstView.container.querySelector('.evidence-drawer-action-row')).toBeTruthy()
  expect(firstView.container.querySelector('.evidence-attempt-badge')).toBeNull()
  expect(firstView.container.querySelector('.evidence-cv-btn')).toBeNull()
  expect(firstView.container.querySelector('.evidence-stage-select')).toBeTruthy()
  expect(firstView.container.querySelectorAll('.evidence-action-btn')).toHaveLength(2)

  firstView.unmount()

  const secondView = render(
    <I18nProvider initialLocale="en">
      <EvidenceEvaluationDrawer
        candidateRow={{
          reference: '100',
          appliedAt: '2026-10-12T08:00:00Z',
          attemptNumber: 2,
          resubmittedAfterReview: true,
          hasCv: true,
          reviewStage: 'REVIEWED',
        }}
        candidateName="Linh Nguyen"
        onClose={() => {}}
        onInvite={() => {}}
        onReject={() => {}}
      />
    </I18nProvider>,
  )

  expect(await screen.findByText('Re-applied #2')).toBeTruthy()
  expect(secondView.container.querySelector('.evidence-drawer-meta-row .evidence-cv-btn')).toBeTruthy()
  expect(secondView.container.querySelector('.evidence-drawer-action-row .evidence-stage-select')).toBeTruthy()
  expect(secondView.container.querySelectorAll('.evidence-drawer-action-row .evidence-action-btn')).toHaveLength(2)
})

it('uses strict word boundaries in HighlightedSnippet so partial tokens do not split github.com or words', () => {
  const { container } = render(
    <HighlightedSnippet
      text="Profile at https://github.com/minh, proficient in Git and Chinh quy."
      matchedTerms={['Git', 'Chi']}
    />,
  )
  const marks = [...container.querySelectorAll('mark.ats-highlight')].map(m => m.textContent)
  expect(marks).toEqual(['Git'])
})
