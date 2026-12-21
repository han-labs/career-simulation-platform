// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import I18nProvider from '../shared/i18n/I18nProvider.jsx'
import { apiRequest, ApiError } from '../shared/api/httpClient.js'
import EnterpriseAnalyticsPage from './enterprise/EnterpriseAnalyticsPage.jsx'
import { SharedCandidateProfilePage } from './profiles/CandidateProfilePage.jsx'

vi.mock('../shared/api/httpClient.js', async importOriginal => {
  const actual = await importOriginal()
  return {
    ...actual,
    apiRequest: vi.fn(),
    API_BASE_URL: '/api',
    getAccountGeneration: () => 0,
  }
})

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
})

afterEach(cleanup)

const MEMBER = {
  enterpriseId: '11',
  name: 'TechNova Vietnam',
  membershipStatus: 'ACTIVE',
}

const PROGRAMS = [
  {
    scenarioId: '4',
    title: 'Backend Cloud Intern',
    targetRole: 'Backend Cloud Intern',
    careerTrack: 'Backend',
    availability: 'AVAILABLE',
    applicantsCount: 4,
  },
  {
    scenarioId: '9',
    title: 'Archived QA Role',
    targetRole: 'QA Automation',
    careerTrack: 'QA',
    availability: 'ARCHIVED',
    applicantsCount: 1,
  },
]

it('#A Kanban: keeps Table default, toggles compact 4-column Kanban, syncs stage from EvaluationDrawer', async () => {
  const items = [
    {
      reference: 'ref-1',
      displayName: 'An Nguyen',
      applicantName: 'An Nguyen',
      reviewStage: 'SHARED',
      status: 'COMPLETED',
      versionNumber: 1,
      hasCv: true,
      hasExploreWork: true,
      cvMatchPercent: 72,
      fitSignal: 'MODERATE_FIT',
      researchAllowed: false,
      appliedAt: '2026-12-20T08:00:00Z',
    },
    {
      reference: 'ref-2',
      displayName: 'Binh Tran',
      applicantName: 'Binh Tran',
      reviewStage: 'REVIEWING',
      status: 'COMPLETED',
      versionNumber: 1,
      hasCv: false,
      hasExploreWork: true,
      cvMatchPercent: 85,
      fitSignal: 'HIGH_FIT',
      appliedAt: '2026-12-19T08:00:00Z',
    },
    {
      reference: 'ref-3',
      displayName: 'Chi Le',
      applicantName: 'Chi Le',
      reviewStage: 'NOT_SUITABLE',
      hrDecision: 'NOT_SUITABLE',
      status: 'COMPLETED',
      versionNumber: 1,
      appliedAt: '2026-12-18T08:00:00Z',
    },
    {
      reference: 'ref-4',
      displayName: 'Dung Pham',
      applicantName: 'Dung Pham',
      reviewStage: 'INVITED',
      hrDecision: 'SHORTLISTED',
      status: 'COMPLETED',
      versionNumber: 1,
      appliedAt: '2026-12-17T08:00:00Z',
    },
  ]

  let stageForRef1 = 'SHARED'
  apiRequest.mockImplementation(async (path, opts = {}) => {
    if (path === '/v2/enterprises/me') return MEMBER
    if (path.startsWith('/v2/enterprises/11/analytics/participants?')) {
      return {
        items: items.map(item => (item.reference === 'ref-1' ? { ...item, reviewStage: stageForRef1 } : item)),
        hasNext: false,
        totalCount: 4,
      }
    }
    if (path === '/v2/enterprises/11/analytics?scenarioId=4') {
      return { programs: PROGRAMS, counts: { enrollments: 4, started: 4, completed: 4, participants: 4 }, detailStatus: 'AVAILABLE' }
    }
    if (path === '/v2/enterprise/applications/ref-1/evaluation' && !opts.method) {
      return {
        reference: 'ref-1',
        reviewStage: stageForRef1,
        hrDecision: 'PENDING',
        cvMatchPercent: 72,
        fitSignal: 'MODERATE_FIT',
        rubricAssessment: [],
        quizAnswers: [],
        originalWorkSample: [],
      }
    }
    if (path === '/v2/enterprise/applications/ref-1/stage' && opts.method === 'PATCH') {
      const body = JSON.parse(opts.body)
      stageForRef1 = body.stage
      return { reference: 'ref-1', reviewStage: stageForRef1 }
    }
    if (path.includes('integrity-events')) return []
    return {}
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/enterprise/analytics/4']}>
        <Routes>
          <Route path="/enterprise/analytics/:scenarioId" element={<EnterpriseAnalyticsPage />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByRole('table')).toBeTruthy()
  const viewGroup = screen.getByRole('group', { name: 'Candidate view mode' })
  expect(within(viewGroup).getByRole('button', { name: 'Table' }).getAttribute('aria-pressed')).toBe('true')

  fireEvent.click(within(viewGroup).getByRole('button', { name: 'Kanban' }))
  const board = await screen.findByRole('region', { name: 'Kanban' })
  const cols = within(board).getAllByRole('region')
  expect(cols).toHaveLength(4)

  const colSubmitted = board.querySelector('.kanban-column--submitted')
  const colReviewing = board.querySelector('.kanban-column--reviewing')
  const colReviewed = board.querySelector('.kanban-column--reviewed')
  const colInvited = board.querySelector('.kanban-column--invited')

  expect(within(colSubmitted).getByText('An Nguyen')).toBeTruthy()
  expect(within(colSubmitted).getByText('Proctored')).toBeTruthy()
  expect(within(colReviewing).getByText('Binh Tran')).toBeTruthy()
  expect(within(colReviewed).getByText('Chi Le')).toBeTruthy()
  expect(within(colReviewed).getByText('Not suitable')).toBeTruthy()
  expect(within(colInvited).getByText('Dung Pham')).toBeTruthy()

  // Live stage sync: opening drawer on An Nguyen and changing Application status to REVIEWED updates Kanban column immediately
  fireEvent.click(within(colSubmitted).getByRole('button', { name: 'Evaluate' }))
  const drawer = await screen.findByRole('dialog')
  const stageSelect = await within(drawer).findByLabelText('Application status')
  fireEvent.change(stageSelect, { target: { value: 'REVIEWED' } })

  await waitFor(() => {
    const liveReviewed = document.querySelector('.kanban-column--reviewed')
    const liveSubmitted = document.querySelector('.kanban-column--submitted')
    expect(liveReviewed).toBeTruthy()
    expect(within(liveReviewed).getByText('An Nguyen')).toBeTruthy()
    expect(within(liveSubmitted).queryByText('An Nguyen')).toBeNull()
  })
})

it('#C Talent Discovery: switches tabs, supports Free Browse + JD Match modes, View profile new tab, and Invite flow (200 + 409)', async () => {
  const freeResponse = {
    mode: 'FREE_BROWSE',
    selectedJob: null,
    total: 1,
    page: 0,
    size: 12,
    totalPages: 1,
    availableSkills: ['Java', 'Docker', 'SQL'],
    items: [
      {
        publicKey: 'pub-an-1',
        displayName: 'An Nguyen',
        headline: 'Final-year Backend Developer',
        schoolName: 'HCM-UTE',
        educationLevel: 'Bachelor',
        major: 'Software Engineering',
        graduationYear: '2026',
        location: 'Ho Chi Minh City',
        hasAvatar: false,
        skills: ['Java', 'Spring Boot', 'Docker'],
        practicedSkills: ['Java', 'SQL'],
        completedExperienceCount: 2,
        completedQuizTypes: ['RIASEC'],
        projectCount: 2,
        sharedCvs: [{ id: '81', title: 'Backend CV.pdf' }],
        invitedForSelectedJob: false,
        match: null,
      },
    ],
  }

  const jdResponse = {
    mode: 'JD_MATCH',
    selectedJob: {
      scenarioId: '4',
      title: 'Backend Cloud Intern',
      targetRole: 'Backend Cloud Intern',
      careerTrack: 'Backend',
      requiredSkills: ['Java', 'Spring Boot', 'Docker'],
    },
    total: 1,
    page: 0,
    size: 12,
    totalPages: 1,
    availableSkills: ['Java', 'Docker'],
    items: [
      {
        ...freeResponse.items[0],
        match: {
          matchPercent: 88,
          fitTier: 'STRONG_MATCH',
          matchedSkills: ['Java', 'Docker'],
          missingSkills: ['Kubernetes'],
          reasons: ['2 of 3 required skills verified across profile and practice tasks.'],
        },
      },
    ],
  }

  let failConflict = true
  apiRequest.mockImplementation(async (path, opts = {}) => {
    if (path === '/v2/enterprises/me') return MEMBER
    if (path === '/v2/enterprises/11/analytics') {
      return { programs: PROGRAMS, counts: { enrollments: 4, started: 4, completed: 4, participants: 4 }, detailStatus: 'AVAILABLE' }
    }
    if (path.startsWith('/v2/enterprise/talent-discovery?')) {
      return path.includes('scenarioId=4') ? jdResponse : freeResponse
    }
    if (path === '/v2/enterprise/talent-discovery/pub-an-1/invite' && opts.method === 'POST') {
      if (failConflict) {
        failConflict = false
        throw new ApiError('You have already invited this candidate to this job recently.', { status: 409, code: 'CONFLICT' })
      }
      return { invited: true, publicKey: 'pub-an-1', scenarioId: '4', sentAt: '2026-12-21T16:00:00Z' }
    }
    return {}
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/enterprise/analytics']}>
        <Routes>
          <Route path="/enterprise/analytics" element={<EnterpriseAnalyticsPage />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByRole('heading', { name: 'Published job posts' })).toBeTruthy()
  fireEvent.click(screen.getByRole('tab', { name: 'Talent Discovery' }))

  expect(await screen.findByText('An Nguyen')).toBeTruthy()
  expect(screen.getByText(/1 CV/)).toBeTruthy()
  expect(screen.getByText('2 practiced skills')).toBeTruthy()
  const profileLink = screen.getByRole('link', { name: 'View profile' })
  expect(profileLink.getAttribute('href')).toBe('/profiles/pub-an-1')
  expect(profileLink.getAttribute('target')).toBe('_blank')
  expect(profileLink.getAttribute('rel')).toContain('noopener')

  // Toggle filter + search in Free Browse
  fireEvent.click(screen.getByRole('button', { name: 'Has Shared CV' }))
  await waitFor(() => expect(apiRequest.mock.calls.some(([p]) => p.includes('hasCv=true'))).toBe(true))

  // Switch to JD Match mode
  fireEvent.click(screen.getByRole('tab', { name: 'Match to a Job Post' }))
  expect(await screen.findByText('88% Match')).toBeTruthy()
  expect(screen.getByText('Strong match')).toBeTruthy()
  expect(screen.getByText('Kubernetes')).toBeTruthy()
  expect(screen.getByText('2 of 3 required skills verified across profile and practice tasks.')).toBeTruthy()

  // Open Invite modal -> check 409 conflict display, then retry -> 200 success and card flips to Invited
  fireEvent.click(screen.getByRole('button', { name: 'Invite to apply' }))
  const dialog = await screen.findByRole('dialog', { name: 'Invite candidate to apply' })
  fireEvent.change(within(dialog).getByLabelText(/Message to candidate/), { target: { value: 'Great Java portfolio!' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }))
  expect(await within(dialog).findByText('You have already invited this candidate to this job recently.')).toBeTruthy()

  fireEvent.click(within(dialog).getByRole('button', { name: 'Send invitation' }))
  await screen.findByText('Invitation sent to candidate Inbox.')
  expect(screen.getByRole('button', { name: 'Invited' }).disabled).toBe(true)
})

it('Public Profile Shared CVs: places prominent card ABOVE Self-reported skills with icon-only Preview (?inline=true) & Download', async () => {
  apiRequest.mockResolvedValue({
    displayName: 'Minh Candidate',
    headline: 'Fullstack Engineer',
    about: 'Builds web apps',
    skills: ['React', 'Java'],
    projects: [],
    avatar: false,
    cover: false,
    completedExperiences: [],
    practicedSkills: ['React'],
    completedQuizzes: [],
    cvs: [{ id: '99', title: 'Minh_Backend_2026.pdf' }],
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/profiles/pub-minh']}>
        <Routes>
          <Route path="/profiles/:key" element={<SharedCandidateProfilePage />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  const sharedHeading = await screen.findByRole('heading', { name: 'Shared CVs' })
  const skillsHeading = screen.getByRole('heading', { name: 'Self-reported skills' })
  expect(sharedHeading.compareDocumentPosition(skillsHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

  const previewBtn = screen.getByRole('button', { name: 'Preview CV' })
  const downloadLink = screen.getByRole('link', { name: 'Download CV' })
  expect(previewBtn.textContent).toBe('')
  expect(downloadLink.textContent).toBe('')
  expect(downloadLink.getAttribute('href')).toBe('/api/v2/public/candidate-profiles/pub-minh/cvs/99')

  fireEvent.click(previewBtn)
  const iframe = await screen.findByTitle('Shared CVs · Minh_Backend_2026.pdf')
  expect(iframe.getAttribute('src')).toBe('/api/v2/public/candidate-profiles/pub-minh/cvs/99?inline=true')
})
