// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import ExperienceLibraryPage from './ExperienceLibraryPage.jsx'
import ExperienceDetailPage from './ExperienceDetailPage.jsx'
import { apiRequest } from '../../shared/api/httpClient.js'

vi.mock('../../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
}))

beforeEach(() => apiRequest.mockReset())
afterEach(() => cleanup())

const sampleVersions = [
  {
    id: '101',
    scenarioId: '1',
    versionNumber: 2,
    status: 'PUBLISHED',
    availabilityStatus: 'AVAILABLE',
    metadata: {
      title: 'Handle Duplicate Webhooks',
      targetRole: 'Backend Java Engineer',
      careerTrack: 'Backend',
      summary: 'Idempotency exercise',
      introduction: 'Intro',
      estimatedMinutes: 30,
    },
    tasks: [{ id: '1', title: 'Task 1', instructions: 'Implement guard' }],
    experienceRubric: { criteria: [{ name: 'Correctness', weightPercent: 100 }] },
  },
]

it('renders Experience library list and Use for new job link', async () => {
  apiRequest.mockResolvedValue(sampleVersions)

  render(
    <MemoryRouter initialEntries={['/enterprise/experiences']}>
      <I18nProvider initialLocale="en">
        <Routes>
          <Route path="/enterprise/experiences" element={<ExperienceLibraryPage />} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  )

  expect(await screen.findByText('Handle Duplicate Webhooks')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Use for new job' }).getAttribute('href')).toBe('/enterprise/jobs/new?version=101')
})

it('renders Experience detail 4 tabs cleanly', async () => {
  apiRequest.mockResolvedValue(sampleVersions)

  render(
    <MemoryRouter initialEntries={['/enterprise/experiences/1']}>
      <I18nProvider initialLocale="en">
        <Routes>
          <Route path="/enterprise/experiences/:experienceId" element={<ExperienceDetailPage />} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('heading', { name: 'Handle Duplicate Webhooks' })).toBeTruthy()
  fireEvent.click(screen.getByRole('tab', { name: 'Tasks & Rubric' }))
  expect(screen.getByText('Implement guard')).toBeTruthy()
  fireEvent.click(screen.getByRole('tab', { name: 'Used campaigns' }))
  expect(screen.getByRole('link', { name: 'View candidates & evaluation' }).getAttribute('href')).toBe('/enterprise/analytics/1')
})
