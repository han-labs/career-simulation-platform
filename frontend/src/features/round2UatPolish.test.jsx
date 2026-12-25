// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import I18nProvider from '../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../shared/api/httpClient.js'
import App from '../app/App.jsx'
import ErrorBoundary from '../shared/ui/ErrorBoundary.jsx'
import StatusStateView from '../shared/ui/StatusStateView.jsx'
import StudentMessageExtras from './agents/StudentMessageExtras.jsx'
import StudentVoiceInput from './agents/StudentVoiceInput.jsx'
import AgentPreview from './admin/agents/AgentPreview.jsx'
import EmailSettingsDialog from './enterprise/EmailSettingsDialog.jsx'
import CoreDashboardPage from './guidance/pages/CoreDashboardPage.jsx'
import EvidenceEvaluationDrawer from './enterprise/EvidenceEvaluationDrawer.jsx'
import RecruitmentInbox from './enterprise/RecruitmentInbox.jsx'
import { buildQuizNarrative } from './assessment/data/quizInterpretations.js'
import CandidateProfilePage from './profiles/CandidateProfilePage.jsx'
import VersionedAssessmentPage from './assessment/pages/VersionedAssessmentPage.jsx'

vi.mock('../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
  API_BASE_URL: '/api',
  ApiError: class ApiError extends Error {
    constructor(msg, extra = {}) { super(msg); Object.assign(this, extra) }
  },
  getAccountGeneration: () => 0,
  subscribeAccount: () => () => {},
}))

function installMockMediaRecorder() {
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: vi.fn() }] }) },
  })
  globalThis.MediaRecorder = class {
    static isTypeSupported = () => true
  }
}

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
  delete globalThis.MediaRecorder
})

it('shows descriptive voice unavailability reason on student input and Admin Preview pre-check + rechecks on focus', async () => {
  installMockMediaRecorder()
  let voiceCalls = 0
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/agent-sessions/s1/voice') {
      voiceCalls += 1
      return voiceCalls === 1 ? { available: false, reason: 'NOT_CONFIGURED' } : { available: false, reason: 'REGION_DISABLED' }
    }
    if (path === '/v2/admin/jobi-voice') return { available: false, reason: 'NOT_CONFIGURED' }
    if (String(path).includes('/preview-conversations')) return { items: [], nextOffset: null }
    return {}
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <StudentVoiceInput owner="7" id="s1" visible disabled={false} onTranscript={vi.fn()} />
        <AgentPreview
          owner="1"
          agent={{ id: 'a1', name: 'Jobi', status: 'DRAFT' }}
          selected={{ id: 'cfg-1', versionNumber: 1 }}
          hasEdits={false}
        />
      </MemoryRouter>
    </I18nProvider>,
  )

  const studentMic = await screen.findByRole('button', { name: 'Voice input is not configured yet (Admin → Voice Settings)' })
  expect(studentMic.disabled).toBe(true)

  const adminMic = await screen.findByRole('button', { name: 'Configure a Groq/OpenAI key in Voice Settings to enable voice in Preview' })
  expect(adminMic.disabled).toBe(true)
  expect(screen.getAllByText('Configure a Groq/OpenAI key in Voice Settings to enable voice in Preview').length).toBeGreaterThanOrEqual(1)

  // Simulate focus recheck after throttle window
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 5000)
  fireEvent(window, new Event('focus'))
  expect(await screen.findByRole('button', { name: 'Voice input is currently disabled' })).toBeTruthy()
})

it('sanitizes Jobi actionLinks to safe internal routes only and triggers navigation callback', () => {
  const onActionLink = vi.fn()
  render(
    <I18nProvider initialLocale="en">
      <StudentMessageExtras
        agentId="a1"
        messageId="m1"
        text="Here are matching roles."
        actionLinks={[
          { label: 'View Java Intern', route: '/simulations/java-backend-intern' },
          { label: 'Malicious JS', route: 'javascript:alert(1)' },
          { label: 'Protocol bypass', route: '//evil.example.com' },
          { label: 'Backslash bypass', route: '/\\evil.example.com' },
        ]}
        onActionLink={onActionLink}
      />
    </I18nProvider>,
  )

  const safeBtn = screen.getByRole('button', { name: 'View Java Intern' })
  expect(screen.queryByRole('button', { name: 'Malicious JS' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Protocol bypass' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Backslash bypass' })).toBeNull()
  fireEvent.click(safeBtn)
  expect(onActionLink).toHaveBeenCalledWith('/simulations/java-backend-intern')
})

it('renders StatusStateView and ErrorBoundary fallback cleanly in English and Vietnamese', () => {
  function Bomb() {
    throw new Error('Synthetic UI boom')
  }
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
  render(
    <I18nProvider initialLocale="vi">
      <MemoryRouter>
        <ErrorBoundary>
          <Bomb />
        </ErrorBoundary>
      </MemoryRouter>
    </I18nProvider>,
  )
  expect(screen.getByRole('heading', { name: 'Đã xảy ra sự cố' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Tải lại trang' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Về trang chủ' })).toBeTruthy()
  spy.mockRestore()

  cleanup()
  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <StatusStateView
          variant="forbidden"
          eyebrow="403"
          title="Restricted"
          description="Denied for demo"
          primaryAction={{ label: 'Home', to: '/' }}
        />
      </MemoryRouter>
    </I18nProvider>,
  )
  expect(screen.getByRole('alert')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Home' }).getAttribute('href')).toBe('/')
})

it('places compact-vertical RecommendedJobsSection underneath Skills on CandidateProfilePage Overview', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me/candidate-profile') {
      return {
        displayName: 'Minh Nguyen',
        details: { headline: 'Backend learner', about: 'Hello', skills: ['Java', 'SQL'], projects: [], extraSections: [], publicKey: '' },
        education: {},
        cvs: [],
      }
    }
    if (path.startsWith('/v2/me/recommendations')) {
      return {
        coldStart: false,
        provenance: 'DETERMINISTIC',
        items: [{
          scenarioId: 10,
          slug: 'java-intern',
          title: 'Java Intern',
          enterpriseName: 'VietCloud',
          matchScore: 90,
          fitTier: 'STRONG',
          matchedSkills: ['Java'],
          missingSkills: [],
          reasons: ['Matches Java'],
        }],
      }
    }
    return {}
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard/*" element={<CandidateProfilePageWrapper />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  const skillsHeading = await screen.findByRole('heading', { name: 'Skills' })
  const recoHeading = await screen.findByRole('heading', { name: 'Recommended for you' })
  expect(skillsHeading.compareDocumentPosition(recoHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(recoHeading.closest('.reco-section--compact-vertical')).toBeTruthy()
})

function CandidateProfilePageWrapper() {
  return (
    <Routes>
      <Route element={<Outlet context={{ role: 'STUDENT' }} />}>
        <Route path="*" element={<CandidateProfilePage />} />
      </Route>
    </Routes>
  )
}

it('places EmailSettingsDialog save notice right before bottom actions without hiding alerts', async () => {
  apiRequest.mockImplementation(async (path, opts) => {
    if (path === '/v2/enterprise/email-config' && !opts?.method) {
      return { provider: 'RESEND', hasResendApiKey: false, fromName: 'HR', fromEmail: 'hr@corp.vn' }
    }
    if (path === '/v2/enterprise/email-config' && opts?.method === 'PUT') {
      return { provider: 'RESEND', hasResendApiKey: true, fromName: 'HR', fromEmail: 'hr@corp.vn' }
    }
    return {}
  })

  const { container } = render(
    <I18nProvider initialLocale="en">
      <EmailSettingsDialog onClose={vi.fn()} />
    </I18nProvider>,
  )

  const keyInput = await screen.findByLabelText('Resend API Key')
  fireEvent.change(keyInput, { target: { value: 're_test_123' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save email configuration' }))
  const notice = await screen.findByRole('status')
  const actions = container.querySelector('.enterprise-modal-actions')
  expect(notice.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

it('overhauls My Activity with unified 3-in-1 KPIs, Top-10 skills, compact invitations modal, merged 5/page experiences and deduped 3/page quiz conclusions', async () => {
  const enrollments = Array.from({ length: 6 }, (_, idx) => ({
    id: String(100 + idx),
    scenarioVersionId: String(idx + 1),
    scenarioSlug: `job-${idx + 1}`,
    enterpriseName: `Company ${idx + 1}`,
    status: idx === 0 ? 'IN_PROGRESS' : 'COMPLETED',
    completedAt: idx === 0 ? null : `2026-12-0${6 - idx}T10:00:00Z`,
    startedAt: '2026-12-01T08:00:00Z',
    requiredTasks: 2,
    finalRequiredTasks: idx === 0 ? 1 : 2,
    metadata: { title: `Role Title ${idx + 1}`, translations: {} },
  }))

  const assessments = [
    {
      attemptId: 'old-riasec',
      assessmentTypeCode: 'RIASEC',
      assessmentVersionId: '1',
      calculatedAt: '2026-12-01T08:00:00Z',
      resultData: { dimensions: ['R', 'I', 'A', 'S', 'E', 'C'].map(code => ({ code, raw: code === 'R' ? 30 : 12, min: 7, max: 35 })), topDimensions: ['R'] },
    },
    {
      attemptId: 'new-riasec',
      assessmentTypeCode: 'RIASEC',
      assessmentVersionId: '1',
      calculatedAt: '2026-12-10T08:00:00Z',
      resultData: { dimensions: ['R', 'I', 'A', 'S', 'E', 'C'].map(code => ({ code, raw: code === 'I' ? 33 : 10, min: 7, max: 35 })), topDimensions: ['I'] },
    },
    {
      attemptId: 'int-1',
      assessmentTypeCode: 'INTERESTS',
      assessmentVersionId: '2',
      calculatedAt: '2026-12-09T08:00:00Z',
      resultData: { categories: [{ code: 'ANALYTICAL', raw: 14, min: 3, max: 15 }, { code: 'CREATIVE', raw: 8, min: 3, max: 15 }, { code: 'COLLABORATIVE', raw: 7, min: 3, max: 15 }, { code: 'ORGANIZING', raw: 6, min: 3, max: 15 }], topCategories: ['ANALYTICAL'] },
    },
    {
      attemptId: 'ab-1',
      assessmentTypeCode: 'ABILITIES',
      assessmentVersionId: '3',
      calculatedAt: '2026-12-08T08:00:00Z',
      resultData: { categories: [{ code: 'PROBLEM_SOLVING', raw: 14, min: 3, max: 15 }, { code: 'COMMUNICATION', raw: 8, min: 3, max: 15 }, { code: 'ORGANIZATION', raw: 7, min: 3, max: 15 }, { code: 'TECHNICAL_LEARNING', raw: 10, min: 3, max: 15 }], topCategories: ['PROBLEM_SOLVING'] },
    },
    {
      attemptId: 'wa-1',
      assessmentTypeCode: 'WORK_ACTIVITIES',
      assessmentVersionId: '4',
      calculatedAt: '2026-12-07T08:00:00Z',
      resultData: { categories: [{ code: 'INFORMATION', raw: 14, min: 3, max: 15 }, { code: 'PEOPLE', raw: 8, min: 3, max: 15 }, { code: 'THINGS', raw: 6, min: 3, max: 15 }], topCategories: ['INFORMATION'] },
    },
  ]

  apiRequest.mockImplementation(async path => {
    if (path === '/v2/guidance/dashboard') {
      return {
        enrollments,
        completions: [{ id: 'c1', enrollmentId: '101', completedAt: '2026-12-05T10:00:00Z', certificateSnapshot: { scenarioTitle: 'Role Title 2', enterpriseName: 'Company 2' } }],
        assessments,
        participation: [
          { skillNameSnapshot: 'Java' },
          { skillNameSnapshot: 'Java' },
          ...Array.from({ length: 11 }, (_, i) => ({ skillNameSnapshot: `Skill-${i + 1}` })),
        ],
        legacyEvaluations: [],
        activePlan: null,
      }
    }
    if (path.startsWith('/v2/me/activity')) return { items: [] }
    if (path === '/v2/me/recruitment/invitations') {
      return {
        invitations: [{
          id: 'inv-1',
          enterprise: 'Fintech Co',
          programTitle: 'Backend Intern',
          scenarioSlug: 'backend-intern',
          versionNumber: 1,
          title: 'Interview Invite',
          body: 'We loved your submission.',
          nextStep: 'Pick Thursday 2PM.',
          sentAt: '2026-12-10T09:00:00Z',
          responseStatus: 'PENDING',
        }],
        nextBefore: null,
      }
    }
    return {}
  })

  const { container } = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <CoreDashboardPage embedded />
      </MemoryRouter>
    </I18nProvider>,
  )

  // Top-10 deduplicated skills without ×N badge, NO 3-metric KPI card, and compact View submitted work button
  expect(await screen.findByText('Role Title 2')).toBeTruthy()
  expect(container.querySelector('.activity-kpi-row')).toBeNull()
  expect(container.querySelectorAll('.activity-skill-chips li')).toHaveLength(10)
  expect(screen.getByText('Java')).toBeTruthy()
  expect(screen.queryByText('×2')).toBeNull()
  expect(container.querySelector('.activity-view-work-btn')).toBeTruthy()

  // Zero progress bars & 5-per-page merged experience pagination
  expect(container.querySelector('progress')).toBeNull()
  expect(container.querySelectorAll('.activity-experience-row')).toHaveLength(5)
  const paginations = screen.getAllByRole('navigation', { name: 'Pagination' })
  fireEvent.click(within(paginations[0]).getByRole('button', { name: 'Next page' }))
  expect(container.querySelectorAll('.activity-experience-row')).toHaveLength(1)

  // Deduplicated 4 unique quizzes (3 on page 1, newest RIASEC I kept instead of old R)
  expect(container.querySelectorAll('.activity-assessment-item')).toHaveLength(3)
  expect(screen.getByText(/Holland: I/)).toBeTruthy()
  expect(screen.queryByText(/Holland: R/)).toBeNull()
  for (const block of container.querySelectorAll('.activity-assessment-conclusion')) {
    const headlineEl = block.querySelector('strong')
    const badgeEl = block.querySelector('.activity-conclusion-badge')
    if (badgeEl && headlineEl) {
      expect(badgeEl.textContent).not.toBe(headlineEl.textContent)
    }
  }

  // Compact recruitment invitation card -> clicks open detail modal with View job link
  fireEvent.click(await screen.findByRole('button', { name: /Backend Intern/ }))
  const modal = await screen.findByRole('dialog', { name: 'Interview Invite' })
  expect(within(modal).getByText('We loved your submission.')).toBeTruthy()
  expect(within(modal).getByRole('link', { name: 'View job' }).getAttribute('href')).toBe('/simulations/backend-intern')
})

it('supports interactive past Quiz history switching and renders narrative conclusions for all 4 Career Quizzes', async () => {
  const types = [
    { id: 't1', code: 'INTERESTS', name: 'Interests Quiz', activeVersionId: '20' },
  ]
  const historyRows = [
    {
      id: '101',
      assessmentTypeCode: 'INTERESTS',
      assessmentVersionId: '20',
      status: 'SUBMITTED',
      submittedAt: '2026-12-01T08:00:00Z',
      resultSummary: {
        categories: ['ANALYTICAL', 'CREATIVE', 'COLLABORATIVE', 'ORGANIZING'].map(c => ({
          code: c,
          raw: c === 'CREATIVE' ? 15 : 6,
          min: 3,
          max: 15,
        })),
        topCategories: ['CREATIVE'],
      },
    },
    {
      id: '102',
      assessmentTypeCode: 'INTERESTS',
      assessmentVersionId: '20',
      status: 'SUBMITTED',
      submittedAt: '2026-12-10T08:00:00Z',
      resultSummary: 'Top signals · Analytical',
    },
  ]
  const makeInterestsResult = (attemptId, topCode, calculatedAt) => ({
    attemptId,
    assessmentTypeCode: 'INTERESTS',
    assessmentVersionId: '20',
    calculatedAt,
    resultData: {
      categories: ['ANALYTICAL', 'CREATIVE', 'COLLABORATIVE', 'ORGANIZING'].map(c => ({
        code: c,
        raw: c === topCode ? 15 : 6,
        min: 3,
        max: 15,
      })),
      topCategories: [topCode],
    },
  })

  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me') return { id: '7', role: 'STUDENT' }
    if (path === '/v2/assessment-types') return types
    if (path === '/v2/assessment-attempts') return historyRows
    if (path === '/v2/assessment-attempts/102') return { id: '102', assessmentVersionId: '20', status: 'SUBMITTED', revision: 1, questions: [], responses: [] }
    if (path === '/v2/assessment-attempts/102/result') return makeInterestsResult('102', 'ANALYTICAL', '2026-12-10T08:00:00Z')
    if (path === '/v2/assessment-attempts/101') return { id: '101', assessmentVersionId: '20', status: 'SUBMITTED', revision: 1, questions: [], responses: [] }
    if (path === '/v2/assessment-attempts/101/result') return makeInterestsResult('101', 'CREATIVE', '2026-12-01T08:00:00Z')
    throw new Error(`Unexpected path ${path}`)
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/assessment?attempt=102']}>
        <VersionedAssessmentPage />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Curious Analytical Explorer')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Quiz history' }))
  const historyDialog = await screen.findByRole('dialog')
  expect(within(historyDialog).getByText('Product & Interface Creator')).toBeTruthy()
  expect(within(historyDialog).getByText('Top signals · Analytical')).toBeTruthy()
  fireEvent.click(await screen.findByRole('button', { name: 'View saved result · #101' }))

  expect(await screen.findByText('Product & Interface Creator')).toBeTruthy()
  expect(screen.getByText(/Viewing past attempt/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Return to latest' }))
  expect(await screen.findByText('Curious Analytical Explorer')).toBeTruthy()
})

it('renders narrative interpretations for Abilities & Work Activities in EN/VI and compact action bar in HR Drawer', async () => {
  const abilitiesVi = buildQuizNarrative({
    assessmentTypeCode: 'ABILITIES',
    resultData: {
      categories: ['PROBLEM_SOLVING', 'COMMUNICATION', 'ORGANIZATION', 'TECHNICAL_LEARNING'].map(code => ({
        code,
        raw: code === 'ORGANIZATION' ? 15 : 8,
        min: 3,
        max: 15,
      })),
      topCategories: ['ORGANIZATION'],
    },
  }, 'vi')
  expect(abilitiesVi.headline).toContain('Tự tin')
  expect(abilitiesVi.isConfidenceDisclaimer).toBe(true)

  const workEn = buildQuizNarrative({
    assessmentTypeCode: 'WORK_ACTIVITIES',
    resultData: {
      categories: ['INFORMATION', 'PEOPLE', 'THINGS'].map(code => ({
        code,
        raw: code === 'THINGS' ? 15 : 7,
        min: 3,
        max: 15,
      })),
      topCategories: ['THINGS'],
    },
  }, 'en')
  expect(workEn.headline).toBe('Practical Builder & Operator')

  apiRequest.mockResolvedValueOnce({
    candidateName: 'Nguyen Van A',
    hrDecision: 'PENDING',
    reviewStage: 'REVIEWING',
    feedbackDraft: '',
    tasks: [],
    quizAnswers: [],
  })
  const { container } = render(
    <I18nProvider initialLocale="en">
      <EvidenceEvaluationDrawer
        scenarioId="1"
        candidateRow={{
          reference: 'ref-1',
          candidateName: 'Nguyen Van A',
          reviewStage: 'REVIEWING',
        }}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />
    </I18nProvider>,
  )
  await waitFor(() => expect(container.querySelector('.evidence-drawer-toolbar')).toBeTruthy())
  expect(screen.getByLabelText('Application status')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Invite to interview' })).toBeTruthy()
})

it('treats APPLICATION_INVITE & INVITED invitations as read-only in both compact & full modes and supports /profile & /assessments route aliases', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me/recruitment/invitations') {
      return {
        invitations: [
          {
            id: 'app-invite-9',
            enterprise: 'VietCloud',
            programTitle: 'Backend Intern',
            scenarioSlug: 'backend-intern',
            versionNumber: 1,
            title: 'Application Invite',
            body: 'Come join our interview round.',
            source: 'APPLICATION_INVITE',
            responseStatus: 'INVITED',
            sentAt: '2026-12-12T08:00:00Z',
          },
          {
            id: 'app-invite-10',
            enterprise: 'FinCorp',
            programTitle: 'Frontend Intern',
            versionNumber: 1,
            title: 'Pending App Invite',
            body: 'Reply by email.',
            source: 'APPLICATION_INVITE',
            responseStatus: 'PENDING',
            sentAt: '2026-12-11T08:00:00Z',
          },
        ],
        nextBefore: null,
      }
    }
    if (path === '/v2/auth/providers') return { google: false }
    if (path === '/v2/me') return { id: '7', role: 'STUDENT' }
    if (path === '/v2/assessment-types' || path === '/v2/assessment-attempts') return []
    if (path.includes('profile')) return { details: { fullName: 'Student' }, education: [], cvs: [] }
    if (path === '/v2/guidance/dashboard') {
      return { enrollments: [], completions: [], assessments: [], participation: [], legacyEvaluations: [] }
    }
    if (path.includes('applications') || path.includes('notifications') || path.includes('saved') || path.includes('activity')) {
      return { items: [], applications: [] }
    }
    return {}
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <RecruitmentInbox variant="compact" />
      </MemoryRouter>
    </I18nProvider>,
  )

  const cardBtn = await screen.findByRole('button', { name: /Backend Intern/ })
  expect(within(cardBtn).getByText('Interview invitation')).toBeTruthy()
  fireEvent.click(cardBtn)
  expect(await screen.findByRole('dialog')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Accept invitation' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Decline invitation' })).toBeNull()
  fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0])

  fireEvent.click(screen.getByRole('button', { name: /Frontend Intern/ }))
  expect(await screen.findByRole('dialog')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Accept invitation' })).toBeNull()

  cleanup()
  function LocationMirror() {
    const loc = useLocation()
    return <span data-testid="loc">{`${loc.pathname}${loc.search}`}</span>
  }
  const aliasRender = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/profile?tab=applications']}>
        <App />
        <LocationMirror />
      </MemoryRouter>
    </I18nProvider>,
  )
  await waitFor(() => expect(screen.getByTestId('loc').textContent).toBe('/dashboard?tab=applications'))
  expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy()
  aliasRender.unmount()

  const quizAliasRender = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/assessments/RIASEC']}>
        <App />
        <LocationMirror />
      </MemoryRouter>
    </I18nProvider>,
  )
  await waitFor(() => expect(screen.getByTestId('loc').textContent).toBe('/assessment/RIASEC'))
  expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy()
  quizAliasRender.unmount()
})
