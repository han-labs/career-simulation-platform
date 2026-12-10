// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import EnterpriseLayout from './EnterpriseLayout.jsx'
import EnterpriseWorkspace from './EnterpriseWorkspace.jsx'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'

vi.mock('../../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
}))

vi.mock('../../shared/api/coreApi.js', async importOriginal => {
  const actual = await importOriginal()
  return {
    ...actual,
    command: vi.fn(),
  }
})

const member = {
  enterpriseId: '11',
  name: 'TechCorp',
  membershipStatus: 'ACTIVE',
  verificationStatus: 'VERIFIED',
  publishingStatus: 'APPROVED',
  publishingPermission: true,
}

const sampleVersions = [
  {
    id: '101',
    scenarioId: '1',
    versionNumber: 3,
    status: 'PUBLISHED',
    availabilityStatus: 'AVAILABLE',
    revision: 2,
    scenarioRevision: 5,
    metadata: {
      title: 'Handle Duplicate Webhooks',
      targetRole: 'Backend Java Engineer',
      careerTrack: 'Backend',
      experienceLevel: 'Mid-level',
      workMode: 'HYBRID',
      salaryMin: 20000000,
      salaryMax: 30000000,
      salaryCurrency: 'VND',
      estimatedMinutes: 30,
      applicationDeadline: '2026-12-31T00:00:00Z',
    },
  },
  {
    id: '102',
    scenarioId: '2',
    versionNumber: 1,
    status: 'DRAFT',
    availabilityStatus: 'ARCHIVED',
    revision: 0,
    scenarioRevision: 1,
    metadata: {
      title: 'Sales Data Analysis',
      targetRole: 'Data Analyst',
      careerTrack: 'Data',
      experienceLevel: 'Junior',
      workMode: 'REMOTE',
      salaryNegotiable: true,
      estimatedMinutes: 40,
    },
  },
]

function renderHub(locale = 'en') {
  return render(
    <MemoryRouter initialEntries={['/enterprise']}>
      <I18nProvider initialLocale={locale}>
        <Routes>
          <Route path="/enterprise" element={<EnterpriseLayout><EnterpriseWorkspace /></EnterpriseLayout>} />
          <Route path="/enterprise/jobs/new" element={<h1>New Job Wizard</h1>} />
          <Route path="/enterprise/jobs/:scenarioId/edit" element={<h1>Edit Job Wizard</h1>} />
          <Route path="/enterprise/analytics/:scenarioId" element={<h1>Candidate Evaluation</h1>} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  apiRequest.mockReset()
  command.mockReset()
})

afterEach(() => cleanup())

it('renders JobVibe for Enterprise sidebar, streamlined tabs, and 5-column recruitment table', async () => {
  apiRequest.mockImplementation(url => {
    if (url === '/v2/enterprises/me') return Promise.resolve(member)
    if (url === '/v2/enterprise/scenario-versions') return Promise.resolve(sampleVersions)
    if (url === '/v2/enterprises/11/participation-summary') {
      return Promise.resolve([{ scenarioId: '1', scenarioVersionId: '101', enrollments: 28 }])
    }
    return Promise.resolve([])
  })

  renderHub('en')

  expect(await screen.findByText('JobVibe for Enterprise')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Explore Library' }).getAttribute('href')).toBe('/enterprise/experiences')
  expect(screen.getByRole('link', { name: 'View guide' }).getAttribute('href')).toBe('/enterprise/guide')
  expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Recruitment management' })).toBeTruthy()
  expect(screen.queryByLabelText('Recruitment summary')).toBeNull()
  expect(screen.queryByLabelText('Status filter')).toBeNull()
  expect(await screen.findByText('Backend Java Engineer')).toBeTruthy()
  expect(screen.getByText('Data Analyst')).toBeTruthy()
  expect(screen.getByText('Mid-level · Hybrid · 20M–30M VND')).toBeTruthy()
  expect(screen.getByText('Junior · Remote · Negotiable')).toBeTruthy()
  expect(screen.getByText('Handle Duplicate Webhooks · V3 · 30m')).toBeTruthy()
  expect(screen.getByRole('link', { name: '28 candidates' }).getAttribute('href')).toBe('/enterprise/analytics/1')
  expect(screen.getByRole('link', { name: 'Continue editing (Data Analyst)' }).getAttribute('href')).toBe('/enterprise/jobs/2/edit?version=102')
  expect(screen.getByRole('button', { name: 'More actions for Backend Java Engineer' })).toBeTruthy()
})

it('filters by tab and search query, and shows permission warning when publishingPermission is false', async () => {
  apiRequest.mockImplementation(url => {
    if (url === '/v2/enterprises/me') return Promise.resolve({ ...member, publishingPermission: false })
    if (url === '/v2/enterprise/scenario-versions') return Promise.resolve(sampleVersions)
    if (url === '/v2/enterprises/11/participation-summary') return Promise.resolve([])
    return Promise.resolve([])
  })

  renderHub('en')
  expect(await screen.findByText(/pending publishing approval/i)).toBeTruthy()

  fireEvent.click(screen.getByRole('tab', { name: /Drafts \(1\)/ }))
  expect(screen.getByText('Data Analyst')).toBeTruthy()
  expect(screen.queryByText('Backend Java Engineer')).toBeNull()

  fireEvent.click(screen.getByRole('tab', { name: /All \(2\)/ }))
  fireEvent.change(screen.getByPlaceholderText('Search position, skill, or job experience...'), {
    target: { value: 'Java' },
  })
  expect(screen.getByText('Backend Java Engineer')).toBeTruthy()
  expect(screen.queryByText('Data Analyst')).toBeNull()
})

it('handles error with retry, opens fixed 3-dot menu with 4 actions, and closes an open job', async () => {
  let failOnce = true
  apiRequest.mockImplementation(url => {
    if (failOnce) {
      failOnce = false
      return Promise.reject(new Error('Network down'))
    }
    if (url === '/v2/enterprises/me') return Promise.resolve(member)
    if (url === '/v2/enterprise/scenario-versions') return Promise.resolve(sampleVersions)
    return Promise.resolve([])
  })
  command.mockResolvedValue(true)

  renderHub('en')
  expect(await screen.findByText('Unable to load recruitment management')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

  expect(await screen.findByText('Backend Java Engineer')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'More actions for Backend Java Engineer' }))
  expect(screen.getByRole('menuitem', { name: 'View applicants' })).toBeTruthy()
  expect(screen.getByRole('menuitem', { name: 'View public post' })).toBeTruthy()
  expect(screen.getByRole('menuitem', { name: 'Edit / New version' })).toBeTruthy()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Close job' }))

  await waitFor(() =>
    expect(command).toHaveBeenCalledWith(
      '/v2/enterprise/scenarios/1/availability',
      { status: 'ARCHIVED' },
      5,
    ),
  )
})

it('renders Vietnamese labels cleanly when locale is vi', async () => {
  apiRequest.mockImplementation(url => {
    if (url === '/v2/enterprises/me') return Promise.resolve(member)
    if (url === '/v2/enterprise/scenario-versions') return Promise.resolve([])
    return Promise.resolve([])
  })

  renderHub('vi')
  expect(await screen.findByText('JobVibe cho Doanh nghiệp')).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Quản lý tuyển dụng' })).toBeTruthy()
  expect(screen.getByText('Chưa có tin tuyển dụng nào')).toBeTruthy()
})
