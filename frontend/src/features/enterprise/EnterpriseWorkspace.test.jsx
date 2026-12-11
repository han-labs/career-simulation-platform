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

it('renders JobVibe for Enterprise 3-tab sidebar, Jobs column, inline action buttons, and deadline badges', async () => {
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
  expect(screen.queryByRole('link', { name: 'Explore Library' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Candidates & evaluation' }).getAttribute('href')).toBe('/enterprise/analytics')
  expect(screen.getByRole('link', { name: 'Company profile' }).getAttribute('href')).toBe('/enterprise/profile')
  expect(screen.getByRole('link', { name: 'View guide' }).getAttribute('href')).toBe('/enterprise/guide')
  expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Job Posts' })).toBeTruthy()
  expect(screen.getByRole('columnheader', { name: '#' })).toBeTruthy()
  expect(screen.getByRole('columnheader', { name: 'Jobs' })).toBeTruthy()
  expect(await screen.findByText('Backend Java Engineer')).toBeTruthy()
  expect(screen.getByText('Data Analyst')).toBeTruthy()
  expect(screen.getByText('Mid-level · Hybrid · 20M–30M VND')).toBeTruthy()
  expect(screen.getByText('Junior · Remote · Negotiable')).toBeTruthy()
  expect(screen.getByText('30m')).toBeTruthy()
  expect(screen.getByRole('link', { name: /^28 applicants/ })).toBeTruthy()
  expect(screen.getByRole('link', { name: /^28 applicants/ }).getAttribute('href')).toBe('/enterprise/analytics/1')
  expect(screen.getByRole('link', { name: 'Edit (Backend Java Engineer)' }).getAttribute('href')).toBe('/enterprise/jobs/1/edit?version=101')
  expect(screen.getByRole('link', { name: 'Edit (Data Analyst)' }).getAttribute('href')).toBe('/enterprise/jobs/2/edit?version=102')
  expect(screen.getByRole('button', { name: 'Hide (Backend Java Engineer)' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Delete (Data Analyst)' })).toBeTruthy()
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

it('handles error with retry, opens inline Hide action, and confirms Delete with 409 Hide fallback', async () => {
  let failOnce = true
  apiRequest.mockImplementation((url, options) => {
    if (failOnce) {
      failOnce = false
      return Promise.reject(new Error('Network down'))
    }
    if (url === '/v2/enterprise/scenarios/1' && options?.method === 'DELETE') {
      return Promise.reject(Object.assign(new Error('Has applicants'), { status: 409 }))
    }
    if (url === '/v2/enterprises/me') return Promise.resolve(member)
    if (url === '/v2/enterprise/scenario-versions') return Promise.resolve(sampleVersions)
    return Promise.resolve([])
  })
  command.mockResolvedValue(true)

  renderHub('en')
  expect(await screen.findByText('Unable to load job posts')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

  expect(await screen.findByText('Backend Java Engineer')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Delete (Backend Java Engineer)' }))
  const confirmDialog = await screen.findByRole('dialog', { name: 'Delete job post?' })
  fireEvent.click(confirmDialog.querySelector('button.cs-button--danger'))
  expect(await screen.findByText(/Cannot delete a job that already has applicants/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Close / Hide job' }))
  await waitFor(() =>
    expect(command).toHaveBeenCalledWith(
      '/v2/enterprise/scenarios/1/availability',
      { status: 'SUSPENDED' },
      5,
    ),
  )
})

it('shows Expired deadline badge, filters Archived tab excluding All, restores archived jobs, and offers Close/Archive options when deleting job with applicants', async () => {
  const archivedAndExpiredVersions = [
    {
      ...sampleVersions[0],
      metadata: { ...sampleVersions[0].metadata, applicationDeadline: '2025-01-15T00:00:00Z' },
    },
    {
      id: '103',
      scenarioId: '3',
      versionNumber: 1,
      status: 'PUBLISHED',
      availabilityStatus: 'ARCHIVED',
      revision: 1,
      scenarioRevision: 4,
      metadata: {
        title: 'Legacy DevOps',
        targetRole: 'DevOps Engineer',
        careerTrack: 'Cloud',
        experienceLevel: 'Senior',
        workMode: 'REMOTE',
        salaryNegotiable: true,
        estimatedMinutes: 45,
      },
    },
  ]

  apiRequest.mockImplementation(url => {
    if (url === '/v2/enterprises/me') return Promise.resolve(member)
    if (url === '/v2/enterprise/scenario-versions') return Promise.resolve(archivedAndExpiredVersions)
    if (url === '/v2/enterprises/11/participation-summary') {
      return Promise.resolve([{ scenarioId: '1', scenarioVersionId: '101', enrollments: 6 }])
    }
    return Promise.resolve([])
  })
  command.mockResolvedValue(true)

  renderHub('en')
  expect(await screen.findByText('Backend Java Engineer')).toBeTruthy()
  expect(screen.getByText('Expired')).toBeTruthy()
  // Archived published job is excluded from All (1) active tab
  expect(screen.queryByText('DevOps Engineer')).toBeNull()
  expect(screen.getByRole('tab', { name: /All \(1\)/ })).toBeTruthy()

  // Delete on job with applicants opens 2-option safe guard with Close / Hide & Archive
  fireEvent.click(screen.getByRole('button', { name: 'Delete (Backend Java Engineer)' }))
  const guardDialog = await screen.findByRole('dialog', { name: 'Cannot delete job with applicants' })
  expect(guardDialog.querySelector('button.cs-button--danger')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Archive job' }))
  await waitFor(() =>
    expect(command).toHaveBeenCalledWith(
      '/v2/enterprise/scenarios/1/availability',
      { status: 'ARCHIVED' },
      5,
    ),
  )

  // Archived tab shows archived job and Restore sets AVAILABLE
  fireEvent.click(screen.getByRole('tab', { name: /Archived \(1\)/ }))
  expect(await screen.findByText('DevOps Engineer')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Restore (DevOps Engineer)' }))
  await waitFor(() =>
    expect(command).toHaveBeenCalledWith(
      '/v2/enterprise/scenarios/3/availability',
      { status: 'AVAILABLE' },
      4,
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
  expect(screen.getByRole('heading', { name: 'Tin tuyển dụng' })).toBeTruthy()
  expect(screen.getByText('Chưa có tin tuyển dụng nào')).toBeTruthy()
})
