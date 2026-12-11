// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import I18nProvider from '../../../shared/i18n/I18nProvider.jsx'
import LanguageSwitcher from '../../../shared/i18n/LanguageSwitcher.jsx'
import { apiRequest } from '../../../shared/api/httpClient.js'
import JobDetailView from './JobDetailView.jsx'

vi.mock('../../../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
  API_BASE_URL: '/api',
}))

beforeEach(() => {
  vi.resetAllMocks()
  apiRequest.mockResolvedValue({
    name: 'VietCloud Systems',
    about: 'Cloud engineering studio in HCMC.',
    industry: 'Cloud & SaaS',
    location: 'TP. Hồ Chí Minh',
    website: 'https://vietcloud.example',
    logo: false,
    companySize: '100-250',
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const bilingualCatalog = {
  id: '25',
  slug: 'vietcloud-frontend-react-engineer',
  enterpriseId: '12',
  enterpriseName: 'VietCloud Systems',
  industryCode: 'IT',
  skills: ['React 19', 'TypeScript', 'CSS Tokens'],
  taskOutline: [
    {
      id: '101',
      position: 1,
      title: 'Optimize Job Card Accessibility',
      description: 'Audit contrast and keyboard focus states.',
      taskType: 'PRACTICAL',
      translations: {
        vi: {
          title: 'Tối ưu khả năng tiếp cận thẻ việc làm',
          workplaceContext: 'Kiểm tra độ tương phản và trạng thái focus bàn phím.',
        },
      },
    },
  ],
  media: { companyLogoUrl: null },
}

const bilingualMetadata = {
  title: 'Frontend React Engineer Explore',
  targetRole: 'Frontend React Engineer',
  careerTrack: 'Frontend Engineering',
  summary: 'Build fast accessible web apps.',
  introduction: 'Work on our core design system.',
  learningObjectives: '<ul><li>Semantic HTML</li></ul>',
  difficulty: 'INTERMEDIATE',
  estimatedMinutes: 90,
  experienceLevel: 'Junior',
  workMode: 'HYBRID',
  location: 'TP. Hồ Chí Minh',
  salaryMin: 18000000,
  salaryMax: 28000000,
  salaryCurrency: 'VND',
  salaryNegotiable: false,
  applicationDeadline: '2027-03-31T23:59:59Z',
  experienceMode: 'RECRUITMENT',
  jobDescription: 'About the role:\n- Build responsive React interfaces\n\nRequirements:\n- 1+ year React',
  translations: {
    vi: {
      targetRole: 'Kỹ sư Frontend React',
      careerTrack: 'Kỹ thuật Frontend',
      jobDescription: 'Tổng quan vị trí:\n- Phát triển giao diện React chuẩn mực\n\nYêu cầu ứng viên:\n- Từ 1 năm kinh nghiệm React',
      introduction: 'Tham gia đội ngũ Design System.',
    },
  },
}

it('renders editorial JD without task outline mixed in Tab 1 and switches cleanly between JD and Job Explore tabs in EN and VI', async () => {
  const onApply = vi.fn()
  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <LanguageSwitcher />
        <JobDetailView
          catalog={bilingualCatalog}
          metadata={bilingualMetadata}
          existingEnrollment={null}
          savedList={{ data: null }}
          isSaved={false}
          busy={false}
          onApply={onApply}
          onBookmark={vi.fn()}
        />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Cloud & SaaS')).toBeTruthy()
  expect(screen.queryByText('Cloud engineering studio in HCMC.')).toBeNull()
  const companyHeading = screen.getByRole('heading', { level: 2, name: 'VietCloud Systems' })
  const highlightsHeading = screen.getByRole('heading', { level: 2, name: 'Position highlights' })
  expect(Boolean(companyHeading.compareDocumentPosition(highlightsHeading) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
  expect(screen.getByRole('heading', { level: 1, name: 'Frontend React Engineer' })).toBeTruthy()
  expect(screen.getAllByText('18M–28M VND').length).toBeGreaterThanOrEqual(2)
  expect(screen.getByText('Build responsive React interfaces')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Save job' })).toBeTruthy()
  // Strict tab separation: Explore task card is NOT mixed into Tab 1 JD
  expect(screen.queryByText('Optimize Job Card Accessibility')).toBeNull()
  // Company monogram rendered when logo URL is absent
  expect(screen.getAllByText('VS').length).toBeGreaterThanOrEqual(1)

  const jdTab = screen.getByRole('tab', { name: 'Job Description (JD)' })
  const exploreTab = screen.getByRole('tab', { name: 'Job Explore (~1.5h)' })
  expect(jdTab.getAttribute('aria-selected')).toBe('true')

  // Keyboard navigation moves focus and Enter/click activates Tab 2
  fireEvent.keyDown(jdTab, { key: 'ArrowRight' })
  expect(document.activeElement).toBe(exploreTab)
  fireEvent.click(exploreTab)

  expect(screen.getByText('Optimize Job Card Accessibility')).toBeTruthy()
  expect(screen.getByText('~1.5h')).toBeTruthy()

  // Switch to Vietnamese dynamically via LanguageSwitcher -> updates JD, salary, hours, and tab labels
  fireEvent.click(screen.getByRole('button', { name: 'Switch to Vietnamese' }))

  expect(screen.getByRole('heading', { level: 1, name: 'Kỹ sư Frontend React' })).toBeTruthy()
  expect(screen.getByRole('tab', { name: 'Khám phá công việc (~1,5 giờ)' })).toBeTruthy()
  expect(screen.getAllByText('18 – 28 triệu').length).toBeGreaterThanOrEqual(2)
  expect(screen.getByText('Tối ưu khả năng tiếp cận thẻ việc làm')).toBeTruthy()

  fireEvent.click(screen.getByRole('tab', { name: 'Mô tả công việc (JD)' }))
  expect(screen.getByText('Phát triển giao diện React chuẩn mực')).toBeTruthy()
})

it('shows Expired badge and blocks new Apply when deadline passed while allowing completed submissions to view results', () => {
  const expiredMeta = { ...bilingualMetadata, applicationDeadline: '2025-01-10T00:00:00Z' }
  const { rerender } = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <JobDetailView
          catalog={bilingualCatalog}
          metadata={expiredMeta}
          existingEnrollment={null}
          savedList={{ data: null }}
          isSaved={false}
          busy={false}
          onApply={vi.fn()}
          onBookmark={vi.fn()}
        />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(screen.getByText('Expired')).toBeTruthy()
  const blockedButtons = screen.getAllByRole('button', { name: 'Application expired' })
  expect(blockedButtons.every(btn => btn.disabled)).toBe(true)

  rerender(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <JobDetailView
          catalog={bilingualCatalog}
          metadata={expiredMeta}
          existingEnrollment={{ id: '77', status: 'COMPLETED', attemptNumber: 1 }}
          savedList={{ data: null }}
          isSaved={false}
          busy={false}
          onApply={vi.fn()}
          onReapply={vi.fn()}
          onBookmark={vi.fn()}
        />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(screen.getAllByRole('button', { name: 'View submitted application' }).every(btn => !btn.disabled)).toBe(true)
  expect(screen.queryByRole('button', { name: 'Re-apply / Try again' })).toBeNull()
})
