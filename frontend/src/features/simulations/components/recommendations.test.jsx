// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import I18nProvider from '../../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../../shared/api/httpClient.js'
import CoreCatalogPage from '../pages/CoreCatalogPage.jsx'
import CoreSimulationPage from '../pages/CoreSimulationPage.jsx'
import RecommendedJobsSection from './RecommendedJobsSection.jsx'
import JobFitPreviewCard from './JobFitPreviewCard.jsx'

vi.mock('../../../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
  API_BASE_URL: '/api',
  getAccountGeneration: () => 0,
  subscribeAccount: () => () => {},
}))

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const recommendationFeedFixture = {
  coldStart: false,
  provenance: 'DETERMINISTIC',
  signalSummary: {
    profileSkillsCount: 4,
    hasCv: true,
    hasQuiz: true,
    hasMemory: true,
    topRiasec: ['I', 'R'],
  },
  items: [
    {
      scenarioId: '10',
      scenarioVersionId: '20',
      slug: 'java-backend-intern',
      title: 'Java Backend Intern',
      company: 'TechNova Corp',
      companyId: '5',
      location: 'Ho Chi Minh City',
      workMode: 'HYBRID',
      experienceLevel: 'Intern',
      experienceMode: 'JOB_EXPLORE',
      salaryMin: 8000000,
      salaryMax: 12000000,
      salaryCurrency: 'VND',
      salaryNegotiable: false,
      estimatedMinutes: 60,
      applicationDeadline: '2027-06-30T23:59:59Z',
      matchScore: 88,
      fitTier: 'STRONG_FIT',
      matchedSkills: ['Java', 'SQL', 'Git'],
      missingSkills: ['Spring Boot'],
      reasons: ['Matches 3 of your profile skills', 'Aligns with Hybrid / HCMC preference'],
      aiReason: null,
      exploreTip: 'Demonstrate REST validation in the backend task.',
      alreadyApplied: false,
      breakdown: { skill: 92, roleLevel: 85, location: 90, affinity: 76, freshness: 80 },
      translations: { vi: { title: 'Thực tập sinh Java Backend' } },
    },
    {
      scenarioId: '11',
      scenarioVersionId: '21',
      slug: 'qa-automation-fresher',
      title: 'QA Automation Fresher',
      company: 'QualityHub',
      companyId: '6',
      location: 'Remote',
      workMode: 'REMOTE',
      experienceLevel: 'Fresher',
      experienceMode: 'CV_ONLY',
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: 'VND',
      salaryNegotiable: true,
      estimatedMinutes: 45,
      applicationDeadline: '2027-07-15T23:59:59Z',
      matchScore: 67,
      fitTier: 'GOOD_FIT',
      matchedSkills: ['Git'],
      missingSkills: ['Playwright', 'CI/CD'],
      reasons: ['Remote-friendly match'],
      aiReason: null,
      exploreTip: '',
      alreadyApplied: true,
      breakdown: { skill: 55, roleLevel: 70, location: 100, affinity: 62, freshness: 75 },
      translations: {},
    },
  ],
}

it('renders personalized recommendations for a signed-in student, supports Why-this-job breakdown and AI refresh', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me/recommendations?limit=4&refreshAi=false') return recommendationFeedFixture
    if (path === '/v2/me/recommendations?limit=4&refreshAi=true') {
      return {
        ...recommendationFeedFixture,
        provenance: 'AI',
        items: [
          {
            ...recommendationFeedFixture.items[0],
            aiReason: 'Strong Java & SQL core for your first fintech backend internship.',
          },
          recommendationFeedFixture.items[1],
        ],
      }
    }
    throw new Error(`Unexpected path ${path}`)
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <RecommendedJobsSection enabled limit={4} variant="catalog" />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Java Backend Intern')).toBeTruthy()
  expect(screen.getByText('88% · Strong match')).toBeTruthy()
  expect(screen.queryByText('Profile & skill match')).toBeNull()
  expect(screen.queryByText('4 profile skills')).toBeNull()
  expect(screen.queryByText('Career quiz: I · R')).toBeNull()
  expect(screen.getByText('Applied')).toBeTruthy()

  // Open "Why this job?" modal dialog for first recommendation
  const whyButtons = screen.getAllByRole('button', { name: 'Why this job?' })
  fireEvent.click(whyButtons[0])
  const whyDialog = await screen.findByRole('dialog')
  expect(whyDialog.textContent).toContain('Score breakdown')
  expect(whyDialog.textContent).toContain('Skills to build or prove')
  expect(whyDialog.textContent).toContain('Spring Boot')
  expect(whyDialog.textContent).toContain('92%')
  fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0])

  // Collapse toggle shrinks content and restores it smoothly
  const collapseBtn = screen.getByRole('button', { name: 'Collapse recommendations' })
  fireEvent.click(collapseBtn)
  expect(screen.queryByText('Java Backend Intern')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Expand recommendations' }))
  expect(screen.getByText('Java Backend Intern')).toBeTruthy()

  // Trigger AI coaching insights refresh via circular icon button
  fireEvent.click(screen.getByRole('button', { name: 'Refresh AI recommendations' }))
  expect(await screen.findByText('Strong Java & SQL core for your first fintech backend internship.')).toBeTruthy()
})

it('handles refreshAi deterministic fallback cleanly without clutter and surfaces 429 quota error cleanly', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me/recommendations?limit=4&refreshAi=false') {
      return {
        ...recommendationFeedFixture,
        signalSummary: { profileSkillsCount: 2, hasCv: false, hasQuiz: true, hasMemory: false, topRiasec: [] },
      }
    }
    if (path === '/v2/me/recommendations?limit=4&refreshAi=true') {
      return {
        ...recommendationFeedFixture,
        provenance: 'DETERMINISTIC',
      }
    }
    throw new Error(`Unexpected path ${path}`)
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <RecommendedJobsSection enabled limit={4} variant="catalog" />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Java Backend Intern')).toBeTruthy()
  expect(screen.queryByText('Career quiz completed')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Refresh AI recommendations' }))
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('/v2/me/recommendations?limit=4&refreshAi=true'))
  expect(screen.queryByText(/AI coaching insights are unavailable right now/)).toBeNull()

  apiRequest.mockRejectedValueOnce(Object.assign(new Error('Rate limited'), { status: 429 }))
  fireEvent.click(screen.getByRole('button', { name: 'Refresh AI recommendations' }))
  expect(await screen.findByText('Daily AI usage quota reached. Deterministic job matches remain available.')).toBeTruthy()
})

it('shows cold-start guidance with links to profile and optional Career Quiz', async () => {
  apiRequest.mockResolvedValue({
    coldStart: true,
    provenance: 'DETERMINISTIC',
    signalSummary: { profileSkillsCount: 0, hasCv: false, hasQuiz: false, hasMemory: false, topRiasec: '' },
    items: [],
  })

  render(
    <I18nProvider initialLocale="vi">
      <MemoryRouter>
        <RecommendedJobsSection enabled limit={4} />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Bổ sung kỹ năng để nhận gợi ý việc làm IT chuẩn xác hơn')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Thêm kỹ năng vào hồ sơ' }).getAttribute('href')).toBe('/dashboard')
  expect(screen.getByRole('link', { name: 'Làm Trắc nghiệm nghề (tùy chọn)' }).getAttribute('href')).toBe('/assessment')
})

it('renders JobFitPreviewCard for guests without API calls and loads student fit breakdown cleanly', async () => {
  const { unmount } = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <JobFitPreviewCard slug="java-backend-intern" role={undefined} />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(screen.getByText('Your quick fit preview')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Sign in to preview fit' }).getAttribute('href')).toBe('/account')
  expect(apiRequest).not.toHaveBeenCalled()
  unmount()

  apiRequest.mockResolvedValueOnce({
    slug: 'java-backend-intern',
    matchScore: 84,
    fitTier: 'GOOD_FIT',
    matchedSkills: ['Java', 'SQL'],
    missingSkills: ['Docker'],
    reasons: ['Matches 2 required skills'],
    breakdown: { skill: 82, roleLevel: 90, location: 85, affinity: 70, freshness: 80 },
    coldStart: false,
    alreadyApplied: false,
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <JobFitPreviewCard slug="java-backend-intern" role="STUDENT" />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('84%')).toBeTruthy()
  expect(screen.getByText('Good fit')).toBeTruthy()
  expect(screen.getByText('Skills you can demonstrate in Job Explore')).toBeTruthy()
  expect(screen.getByText('Docker')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Score breakdown' }))
  expect(screen.getByText('82%')).toBeTruthy()
})

it('integrates RecommendedJobsSection inside CoreCatalogPage and JobFitPreviewCard inside CoreSimulationPage for signed-in students', async () => {
  const detailFixture = {
    id: '10',
    slug: 'java-backend-intern',
    scenarioVersionId: '20',
    enterpriseId: '5',
    enterpriseName: 'TechNova Corp',
    industryCode: 'IT',
    metadata: {
      title: 'Java Backend Intern',
      targetRole: 'Java Backend Intern',
      careerTrack: 'Backend Development',
      summary: 'Build APIs.',
      introduction: 'Explore real tasks.',
      difficulty: 'BEGINNER',
      estimatedMinutes: 60,
      translations: {},
    },
    media: {},
    skills: ['Java', 'Docker'],
    taskOutline: [{ id: '1', position: 1, title: 'Build endpoint', description: '<p>Task</p>', taskType: 'PRACTICAL' }],
  }

  apiRequest.mockImplementation(async path => {
    if (path.startsWith('/v2/me/recommendations')) return recommendationFeedFixture
    if (path === '/v2/me/saved-scenarios') return []
    if (path.startsWith('/v2/scenarios?paged=true')) return { items: [detailFixture], nextCursor: null }
    if (path === '/v2/scenarios?industry=IT&limit=100') return [detailFixture]
    if (path === '/v2/scenarios/java-backend-intern') return detailFixture
    if (path === '/v2/scenarios/java-backend-intern/fit-preview') {
      return {
        slug: 'java-backend-intern',
        matchScore: 91,
        fitTier: 'STRONG_FIT',
        matchedSkills: ['Java'],
        missingSkills: ['Docker'],
        reasons: ['Strong backend match'],
        breakdown: { skill: 95, roleLevel: 90, location: 85, affinity: 80, freshness: 90 },
        coldStart: false,
        alreadyApplied: false,
      }
    }
    if (path === '/v2/public/company-profiles/5') return { name: 'TechNova Corp', industry: 'FinTech' }
    if (path.startsWith('/v2/enrollments')) return []
    throw new Error(`Unexpected route ${path}`)
  })

  const { unmount } = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/simulations']}>
        <Routes>
          <Route element={<Outlet context={{ role: 'STUDENT' }} />}>
            <Route path="/simulations" element={<CoreCatalogPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Recommended for you')).toBeTruthy()
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('/v2/me/recommendations?limit=4&refreshAi=false'))
  unmount()

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/simulations/java-backend-intern']}>
        <Routes>
          <Route element={<Outlet context={{ role: 'STUDENT' }} />}>
            <Route path="/simulations/:slug" element={<CoreSimulationPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Your quick fit preview')).toBeTruthy()
  expect(await screen.findByText('91%')).toBeTruthy()
  expect(screen.getByText('Strong match')).toBeTruthy()
})
