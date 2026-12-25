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
    applicationDeadline: '2099-12-31T00:00:00Z',
    applicantsCount: 4,
  },
  {
    scenarioId: '5',
    title: 'AI Systems Intern',
    targetRole: 'AI Systems Intern',
    careerTrack: 'AI & Data',
    availability: 'AVAILABLE',
    applicationDeadline: '2099-11-30T00:00:00Z',
    applicantsCount: 2,
  },
  {
    scenarioId: '8',
    title: 'Expired Legacy Role',
    targetRole: 'Expired Legacy Role',
    careerTrack: 'Mobile',
    availability: 'AVAILABLE',
    applicationDeadline: '2020-01-01T00:00:00Z',
    applicantsCount: 0,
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

const OPEN_JOBS = [
  {
    scenarioId: '4',
    title: 'Backend Cloud Intern',
    targetRole: 'Backend Cloud Intern',
    careerTrack: 'Backend',
    applicationDeadline: '2099-12-31T00:00:00Z',
    requiredSkillCount: 3,
  },
  {
    scenarioId: '5',
    title: 'AI Systems Intern',
    targetRole: 'AI Systems Intern',
    careerTrack: 'AI & Data',
    applicationDeadline: '2099-11-30T00:00:00Z',
    requiredSkillCount: 2,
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

  expect(await screen.findByRole('heading', { name: 'Backend Cloud Intern' })).toBeTruthy()
  expect(screen.getByText('Candidates & evaluation')).toBeTruthy()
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

it('#C Talent Discovery Round 2: compact cards, Verified Job Explore, Searchable Job Picker (unexpired only), Saved panel, breakdown & templates', async () => {
  const freeResponse = {
    mode: 'FREE_BROWSE',
    selectedJob: null,
    openJobs: OPEN_JOBS,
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
        skills: ['Java', 'Spring Boot', 'Docker', 'PostgreSQL', 'Redis', 'Kubernetes', 'TypeScript'],
        practicedSkills: ['Java', 'SQL'],
        completedExperienceCount: 2,
        completedQuizTypes: ['RIASEC'],
        projectCount: 2,
        sharedCvs: [{ id: '81', title: 'Backend CV.pdf' }],
        links: [
          { label: 'GitHub', url: 'https://github.com/an-nguyen', platform: 'github' },
          { label: 'Unsafe', url: 'javascript:alert(1)', platform: 'other' },
        ],
        invitedForSelectedJob: false,
        match: null,
      },
    ],
  }

  const jdResponse = {
    mode: 'JD_MATCH',
    openJobs: OPEN_JOBS,
    selectedJob: {
      scenarioId: '4',
      title: 'Backend Cloud Intern',
      targetRole: 'Backend Cloud Intern',
      careerTrack: 'Backend',
      requiredSkills: ['Java', 'Spring Boot', 'Docker'],
    },
    total: 2,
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
          cvAnalyzed: true,
          matchedSkills: ['Java', 'Docker', 'PostgreSQL'],
          matchedFromCv: ['Java', 'Docker'],
          matchedFromProfileOnly: ['PostgreSQL'],
          niceToHaveMatched: ['Redis'],
          standoutSignals: ['GPA 3.65 / 4.0', 'Quantified project impact'],
          jdHighlights: [
            { text: 'Build cloud APIs using Java, Spring Boot, and Docker.', matchedTerms: ['Java', 'Docker'] },
          ],
          cvHighlights: [
            { text: 'Delivered Java and Docker backend services (GPA 3.65/4.0).', matchedTerms: ['Java', 'Docker'] },
          ],
          missingSkills: ['Kubernetes'],
          summaryLine: 'CV matches 2/3 JD skills · PostgreSQL listed on profile',
          reasons: ['CV demonstrates hands-on Java and Docker workflows.'],
          breakdown: {
            skillScore: 42,
            skillMax: 50,
            contextScore: 20,
            contextMax: 25,
            readinessScore: 21,
            readinessMax: 25,
            qualificationScore: 13,
            qualificationMax: 15,
            distinctionsScore: 8,
            distinctionsMax: 10,
          },
        },
      },
      {
        publicKey: 'pub-binh-2',
        displayName: 'Binh Python',
        headline: 'Python Developer',
        schoolName: 'HCMUS',
        educationLevel: 'Bachelor',
        major: 'CS',
        graduationYear: '2026',
        location: 'HCMC',
        hasAvatar: false,
        skills: ['Python', 'FastAPI'],
        practicedSkills: [],
        completedExperienceCount: 0,
        completedQuizTypes: ['INTERESTS'],
        projectCount: 3,
        sharedCvs: [],
        links: [{ label: 'LinkedIn', url: 'https://linkedin.com/in/binh', platform: 'linkedin' }],
        invitedForSelectedJob: false,
        match: {
          matchPercent: 32,
          fitTier: 'EXPLORING',
          cvAnalyzed: false,
          matchedSkills: [],
          matchedFromCv: [],
          matchedFromProfileOnly: [],
          missingSkills: ['Java', 'Docker'],
          summaryLine: 'No shared CV — preliminary profile match',
          reasons: ['No readable shared CV uploaded.'],
          breakdown: {
            skillScore: 0,
            skillMax: 70,
            contextScore: 8,
            contextMax: 15,
            readinessScore: 5,
            readinessMax: 15,
          },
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
    if (path === '/v2/enterprise/email-templates') {
      return [
        {
          id: 'tpl-invite-1',
          templateType: 'INVITE',
          name: 'VIP Fast-Track Invite',
          subjectTemplate: 'Invitation for {{candidateName}}',
          bodyTemplate: 'Hi {{candidateName}}, join {{jobTitle}} at {{companyName}}! {{feedback}}',
          defaultTemplate: true,
        },
      ]
    }
    if (path === '/v2/enterprise/talent-discovery/pub-an-1/invite' && opts.method === 'POST') {
      if (failConflict) {
        failConflict = false
        throw new ApiError('You have already invited this candidate to this job recently.', { status: 409, code: 'CONFLICT' })
      }
      const parsed = JSON.parse(opts.body)
      expect(parsed.message).toContain('An Nguyen')
      expect(parsed.message).toContain('Backend Cloud Intern')
      expect(parsed.message).toContain('TechNova Vietnam')
      expect(parsed.message).not.toContain('{{feedback}}')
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
  expect(screen.getByText('+2')).toBeTruthy()
  expect(screen.getByText(/1 CV/)).toBeTruthy()
  expect(screen.queryByRole('link', { name: /GitHub/ })).toBeNull()
  expect(screen.queryByRole('link', { name: /Unsafe/ })).toBeNull()
  expect(screen.queryByText(/2 projects/)).toBeNull()
  expect(screen.queryByText('RIASEC')).toBeNull()
  const exploreToggle = screen.getByRole('button', { name: 'Job Explore badge' })
  expect(exploreToggle.getAttribute('title')).toContain('Optional supplementary signal')
  const profileLink = screen.getByRole('link', { name: 'View profile' })
  expect(profileLink.getAttribute('href')).toBe('/profiles/pub-an-1')
  expect(profileLink.getAttribute('target')).toBe('_blank')
  expect(profileLink.getAttribute('rel')).toContain('noopener')

  // Bookmark candidate -> updates Saved (1) & renders Saved candidates drawer
  fireEvent.click(screen.getByRole('button', { name: 'Save candidate' }))
  const savedToggle = screen.getByRole('button', { name: /Saved \(1\)/ })
  fireEvent.click(savedToggle)
  const savedPanel = await screen.findByRole('region', { name: 'Saved candidates' })
  expect(within(savedPanel).getByText('An Nguyen')).toBeTruthy()

  // Toggle filter + search in Free Browse
  fireEvent.click(screen.getByRole('button', { name: 'Has Shared CV' }))
  await waitFor(() => expect(apiRequest.mock.calls.some(([p]) => p.includes('hasCv=true'))).toBe(true))

  // Switch to JD Match mode -> minimalist cards (no inline breakdown wall, no links/quizzes/projects),
  // top profile skills shown when 0 matched, and Match details modal renders full 3-pillar ATS provenance
  fireEvent.click(screen.getByRole('tab', { name: 'Match to a Job Post' }))
  expect(await screen.findByText('88% Match')).toBeTruthy()
  expect(screen.getByText('Strong match')).toBeTruthy()
  expect(screen.getByText('CV matches 2/3 JD skills · PostgreSQL listed on profile')).toBeTruthy()
  expect(screen.queryByText(/54 \/ 70/)).toBeNull()
  expect(screen.queryByRole('link', { name: /LinkedIn/ })).toBeNull()
  expect(screen.queryByText('INTERESTS')).toBeNull()
  expect(screen.queryByText(/3 projects/)).toBeNull()

  const cards = screen.getAllByRole('article')
  const card = cards[0]
  expect(within(card).getByText('+1 missing')).toBeTruthy()
  expect(within(cards[1]).getByText('Python')).toBeTruthy()
  expect(within(cards[1]).getByText('FastAPI')).toBeTruthy()

  fireEvent.click(within(card).getByRole('button', { name: 'Match details' }))
  const matchDialog = await screen.findByRole('dialog', { name: 'An Nguyen — Backend Cloud Intern' })
  expect(within(matchDialog).getByText('4-Pillar ATS Breakdown')).toBeTruthy()
  expect(within(matchDialog).getByText('CV analyzed')).toBeTruthy()
  expect(within(matchDialog).getByText('Core Job Capability & Skills')).toBeTruthy()
  expect(within(matchDialog).getByText('42 / 50')).toBeTruthy()
  expect(within(matchDialog).getByText('Projects, Experience & Nice-to-Have')).toBeTruthy()
  expect(within(matchDialog).getByText('20 / 25')).toBeTruthy()
  expect(within(matchDialog).getByText('Education & GPA')).toBeTruthy()
  expect(within(matchDialog).getByText('13 / 15')).toBeTruthy()
  expect(within(matchDialog).getByText('Certifications, Awards & Badges')).toBeTruthy()
  expect(within(matchDialog).getByText('8 / 10')).toBeTruthy()
  expect(within(matchDialog).getByText('GPA 3.65 / 4.0')).toBeTruthy()
  expect(within(matchDialog).getByText('Verified in CV')).toBeTruthy()
  expect(within(matchDialog).getByText('Nice-to-have matched')).toBeTruthy()
  expect(within(matchDialog).getByText('Redis')).toBeTruthy()
  expect(within(matchDialog).getByText('Listed on profile only')).toBeTruthy()
  expect(within(matchDialog).getByText('Missing / to probe in interview')).toBeTruthy()
  expect(within(matchDialog).getByText('CV demonstrates hands-on Java and Docker workflows.')).toBeTruthy()

  // Switch to Compare CV & JD tab -> highlights & Preview full CV iframe
  fireEvent.click(within(matchDialog).getByRole('tab', { name: 'Compare CV & JD' }))
  expect(await within(matchDialog).findByText('JD Requirements')).toBeTruthy()
  expect(within(matchDialog).getByText('Candidate CV Evidence')).toBeTruthy()
  expect(matchDialog.querySelectorAll('mark.ats-highlight').length).toBeGreaterThanOrEqual(2)
  fireEvent.click(within(matchDialog).getByRole('button', { name: 'Preview full CV' }))
  const inlineFrame = await within(matchDialog).findByTitle('Preview full CV · Backend CV.pdf')
  expect(inlineFrame.getAttribute('src')).toBe('/api/v2/public/candidate-profiles/pub-an-1/cvs/81?inline=true')

  fireEvent.click(within(matchDialog).getAllByRole('button', { name: 'Close' })[0])

  const pickerTrigger = screen.getByRole('combobox', { name: /Select Job Post/ })
  expect(within(pickerTrigger).getByText(/\d{2}\/\d{2}\/\d{4}/)).toBeTruthy()

  const pickerBtn = screen.getByRole('combobox', { name: /Select Job Post/ })
  fireEvent.click(pickerBtn)
  const listbox = await screen.findByRole('listbox', { name: 'Select Job Post' })
  expect(within(listbox).getByText('Backend Cloud Intern')).toBeTruthy()
  expect(within(listbox).getByText('AI Systems Intern')).toBeTruthy()
  expect(within(listbox).queryByText('Expired Legacy Role')).toBeNull()
  expect(within(listbox).queryByText('Archived QA Role')).toBeNull()
  fireEvent.change(screen.getByRole('searchbox', { name: 'Filter open jobs' }), { target: { value: 'AI' } })
  expect(within(listbox).queryByText('Backend Cloud Intern')).toBeNull()
  expect(within(listbox).getByText('AI Systems Intern')).toBeTruthy()
  fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Filter open jobs' }), { key: 'Escape' })

  // Open Invite modal from card -> template auto-interpolated, check 409 conflict display, then retry -> 200 success and card flips to Invited
  fireEvent.click(within(card).getByRole('button', { name: 'Invite' }))
  const dialog = await screen.findByRole('dialog', { name: 'Invite candidate to apply' })
  const textarea = await within(dialog).findByLabelText('Message to candidate')
  await waitFor(() => expect(textarea.value).toBe('Hi An Nguyen, join Backend Cloud Intern at TechNova Vietnam!'))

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
  const skillsHeading = screen.getByRole('heading', { name: 'Skills' })
  expect(sharedHeading.closest('section').className).toContain('profile-panel--accent-blue')
  expect(skillsHeading.closest('section').className).not.toContain('profile-panel--accent-blue')
  expect(screen.queryByRole('heading', { name: 'Certifications & Awards' })).toBeNull()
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
