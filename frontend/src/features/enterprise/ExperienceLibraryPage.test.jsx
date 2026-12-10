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
    tasks: [
      { id: '1', title: 'Task 1', taskType: 'PRACTICAL', instructions: 'Implement guard' },
      {
        id: '2',
        title: 'Quick screening quiz for HR',
        taskType: 'SCREENING_QUIZ',
        workplaceContext: 'Non-graded logistics and availability questions for the recruitment team.',
        instructions: JSON.stringify([
          {
            id: 'q1',
            question: 'When are you available to start if selected?',
            type: 'SINGLE_CHOICE',
            options: ['Immediately', 'Within 2 weeks'],
            required: true,
          },
        ]),
      },
    ],
    experienceRubric: { criteria: [{ name: 'Correctness', description: 'Handles retries', weightPercent: 100 }] },
  },
]

it('renders Explore Library list and Use for new job action in 3-dot menu', async () => {
  apiRequest.mockResolvedValue(sampleVersions)

  render(
    <MemoryRouter initialEntries={['/enterprise/experiences']}>
      <I18nProvider initialLocale="en">
        <Routes>
          <Route path="/enterprise/experiences" element={<ExperienceLibraryPage />} />
          <Route path="/enterprise/jobs/new" element={<h1>Create job wizard</h1>} />
        </Routes>
      </I18nProvider>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('heading', { name: 'Explore Library' })).toBeTruthy()
  expect(screen.getByText('Handle Duplicate Webhooks')).toBeTruthy()
  expect(screen.queryByText('Total experiences')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'More actions for Handle Duplicate Webhooks' }))
  expect(screen.getByRole('menuitem', { name: 'Details' })).toBeTruthy()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Use for new job' }))
  expect(await screen.findByRole('heading', { name: 'Create job wizard' })).toBeTruthy()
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
  expect(screen.getByText('When are you available to start if selected?')).toBeTruthy()
  expect(screen.getByText('Immediately')).toBeTruthy()
  expect(screen.queryByText(/"question":/)).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: 'Used campaigns' }))
  expect(screen.getByRole('link', { name: 'View candidates & evaluation' }).getAttribute('href')).toBe('/enterprise/analytics/1')
})
