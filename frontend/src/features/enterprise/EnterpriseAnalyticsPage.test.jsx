// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiRequest } from '../../shared/api/httpClient.js'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import EnterpriseAnalyticsPage from './EnterpriseAnalyticsPage.jsx'
import EnterpriseWorkspace from './EnterpriseWorkspace.jsx'

vi.mock('../../shared/api/httpClient.js', () => ({ apiRequest: vi.fn(), API_BASE_URL: '/api' }))
const path = '/v2/enterprises/11/analytics'
const member = { enterpriseId: '11', name: 'Example Enterprise', membershipStatus: 'ACTIVE' }
const result = {
  programs: [{ scenarioId: '4', title: 'Example Program' }],
  counts: { enrollments: 6, started: 4, completed: 2, participants: 5 },
  detailStatus: 'AVAILABLE',
  tasks: [
    { taskId: '31', scenarioVersionId: '7', programTitle: 'Example Program', versionNumber: 1, position: 1, taskTitle: 'Review', notSubmitted: 2, drafts: 1, submitted: 1 },
    { taskId: '32', scenarioVersionId: '8', programTitle: 'Example Program', versionNumber: 2, position: 1, taskTitle: 'Review', notSubmitted: 0, drafts: 1, submitted: 1 },
  ],
}

function open(Component = EnterpriseAnalyticsPage, locale = 'en') {
  return render(<MemoryRouter><I18nProvider initialLocale={locale}><Component /></I18nProvider></MemoryRouter>)
}

function openJob() {
  return render(<MemoryRouter initialEntries={['/enterprise/analytics/4']}><I18nProvider initialLocale="en"><Routes>
    <Route path="/enterprise/analytics/:scenarioId" element={<EnterpriseAnalyticsPage />} />
  </Routes></I18nProvider></MemoryRouter>)
}

beforeEach(() => {
  apiRequest.mockReset()
  apiRequest.mockImplementation(url => {
    if (url === '/v2/enterprises/me') return Promise.resolve(member)
    if (url === path) return Promise.resolve(result)
    throw new Error('Unexpected analytics request')
  })
})
afterEach(cleanup)

it('starts at the current enterprise and renders localized totals in one summary without redundant evidence or task blocks', async () => {
  open(EnterpriseAnalyticsPage, 'vi')
  expect(await screen.findByText(/^33,3\s?%$/)).toBeTruthy()
  expect(screen.queryByRole('heading', { name: '1. Review' })).toBeNull()
  expect(screen.getByText('Người tham gia không trùng · 5')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: /bằng chứng/i })).toBeNull()
  expect(apiRequest.mock.calls.map(([url]) => url)).toEqual(['/v2/enterprises/me', path])
})

it('uses committed summary filters and ignores a superseded response', async () => {
  const defaultRead = apiRequest.getMockImplementation()
  let finish
  apiRequest.mockImplementation(url => {
    if (url.includes('/evidence')) return Promise.resolve({ items: [] })
    if (url.includes('status=ENROLLED')) return new Promise(resolve => { finish = resolve })
    if (url.includes('status=COMPLETED')) return Promise.resolve(result)
    return defaultRead(url)
  })
  open()
  await screen.findByText('33.3%')
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
  fireEvent.change(screen.getByLabelText('Program'), { target: { value: '4' } })
  fireEvent.change(screen.getByLabelText('Through date'), { target: { value: '2026-10-20' } })
  fireEvent.change(screen.getByLabelText('Enrollment status'), { target: { value: 'ENROLLED' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  const oldCall = apiRequest.mock.calls.find(([url]) => url.includes('status=ENROLLED'))
  fireEvent.change(screen.getByLabelText('Enrollment status'), { target: { value: 'COMPLETED' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  expect(oldCall[1].signal.aborted).toBe(true)
  await screen.findByText('33.3%')
  expect(screen.getByRole('list', { name: 'Applied filters' }).textContent).toContain('Completed')
  finish({ ...result, counts: { enrollments: 90, started: 0, completed: 0 } })
  expect(apiRequest.mock.calls.some(([url]) => url.includes('/evidence'))).toBe(false)
  expect(screen.queryByText('90')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  await screen.findByText('33.3%')
  expect(apiRequest.mock.calls.at(-1)[0]).toBe(path)
})

it('distinguishes empty and small segments with compact totals', async () => {
  const defaultRead = apiRequest.getMockImplementation()
  apiRequest.mockImplementation(url => {
    if (url.includes('/evidence')) return Promise.reject(Error('maintenance'))
    if (url.includes('status=ENROLLED')) return Promise.resolve({ ...result, tasks: [], counts: { enrollments: 0, started: 0, completed: 0 }, detailStatus: 'EMPTY' })
    if (url === path) return Promise.resolve({ ...result, tasks: [], detailStatus: 'INSUFFICIENT' })
    return defaultRead(url)
  })
  open()
  expect(await screen.findByText('Insufficient data for the selected segment.')).toBeTruthy()
  expect(screen.getByText('—')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Progress by task' })).toBeNull()
  expect(screen.queryByText('Unique participants · 5')).toBeNull()
  expect(screen.getByText('6')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
  fireEvent.change(screen.getByLabelText('Enrollment status'), { target: { value: 'ENROLLED' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  expect(await screen.findByText('No activity is available for this selection.')).toBeTruthy()
  expect(screen.queryByText('Insufficient data for the selected segment.')).toBeNull()
})

it('rejects a reversed date range and applies the corrected range', async () => {
  const defaultRead = apiRequest.getMockImplementation()
  apiRequest.mockImplementation(url => url.includes('from=2099-01-01&to=2099-01-02')
    ? Promise.resolve({ ...result, tasks: [], counts: { enrollments: 0, started: 0, completed: 0 }, detailStatus: 'EMPTY' })
    : defaultRead(url))
  open()
  await screen.findByText('33.3%')
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
  fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2099-01-01' } })
  fireEvent.change(screen.getByLabelText('Through date'), { target: { value: '2098-12-31' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  expect(screen.getByRole('alert').textContent).toBe('The registration start date must be on or before the end date.')
  expect(apiRequest).toHaveBeenCalledTimes(2)
  fireEvent.change(screen.getByLabelText('Through date'), { target: { value: '2099-01-02' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  await screen.findByText('No activity is available for this selection.')
  expect(apiRequest).toHaveBeenLastCalledWith(path + '?from=2099-01-01&to=2099-01-02', expect.anything())
})

it('clears stale candidate data when reloading after consent is revoked', async () => {
  const read = apiRequest.getMockImplementation()
  let shared = true
  apiRequest.mockImplementation(url => {
    if (url.includes('/participants?')) return Promise.resolve({ items: shared ? [
      { reference: '55', displayName: 'Shared candidate', status: 'COMPLETED', versionNumber: 1, enrolledAt: '2026-10-11T12:00:00Z' },
    ] : [] })
    if (url.includes('?scenarioId=4')) return Promise.resolve(result)
    return read(url)
  })
  openJob()
  await screen.findByText('Shared candidate')
  shared = false
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
  expect(screen.queryByText('Shared candidate')).toBeNull()
  await screen.findByText('No participants have shared evidence for these filters.')
})

it('paginates the published list 10 at a time and searches across all jobs', async () => {
  const defaults = apiRequest.getMockImplementation()
  const programs = Array.from({ length: 12 }, (_, index) => ({ scenarioId: String(index + 1), title: 'Position ' + String(index + 1).padStart(2, '0'), availability: 'AVAILABLE' }))
  apiRequest.mockImplementation(url => url === path ? Promise.resolve({ ...result, programs }) : defaults(url))
  open()
  await screen.findByText('Position 01')
  expect(screen.getAllByRole('link', { name: /View participants/ })).toHaveLength(10)
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  expect(screen.getAllByRole('link', { name: /View participants/ })).toHaveLength(2)
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search published jobs' }), { target: { value: '01' } })
  expect(screen.getAllByRole('link', { name: /View participants/ })).toHaveLength(1)
  expect(screen.getByText('Position 01')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Job availability'), { target: { value: 'ARCHIVED' } })
  expect(screen.getByText('No jobs match these filters.')).toBeTruthy()
})

it('numbers the 20 candidates on page one and resets selection when paging', async () => {
  const read = apiRequest.getMockImplementation()
  const candidates = Array.from({ length: 21 }, (_, index) => ({
    reference: String(101 + index), displayName: 'Participant ' + (index + 1), status: 'COMPLETED',
    versionNumber: 1, enrolledAt: '2026-10-11T12:00:00Z', completionReference: String(201 + index), canInvite: true,
  }))
  apiRequest.mockImplementation(url => {
    if (url.includes('/participants?')) {
      const page = Number(new URLSearchParams(url.split('?')[1]).get('page'))
      return Promise.resolve({ items: candidates.slice(page * 20, (page + 1) * 20), hasNext: page === 0 })
    }
    if (url.includes('?scenarioId=4')) return Promise.resolve(result)
    return read(url)
  })
  openJob()
  await screen.findByText('Participant 1')
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(21)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select eligible candidates on this page' }))
  expect(screen.getByRole('button', { name: 'Invite selected (20)' }).disabled).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  const row = await screen.findByRole('row', { name: /Participant 21/ })
  expect(within(row).getByText('21')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Invite selected (0)' }).disabled).toBe(true)
})

it('opens an owned job and keeps CV, invitation and status actions scoped to each row', async () => {
  const row = {
    reference: '24', displayName: 'Shared Candidate', versionNumber: 2, status: 'COMPLETED',
    enrolledAt: '2026-10-11T12:00:00Z', completedAt: '2026-10-12T12:00:00Z',
    finalizedTasks: 2, requiredTasks: 2, cvSubmissionId: '16', completionReference: '88', canInvite: true, researchAllowed: false,
  }
  const hidden = { ...row, reference: '25', displayName: null, cvSubmissionId: null, canInvite: false }
  const defaultRead = apiRequest.getMockImplementation()
  apiRequest.mockImplementation(url => {
    if (url === path + '/participants/24/integrity-events?scenarioId=4') return Promise.resolve([
      { kind: 'TAB_HIDDEN', taskPosition: 1, recordedAt: '2026-10-11T12:15:00Z' },
    ])
    if (url.includes('/participants?')) return Promise.resolve({
      items: url.includes('sort=NAME') ? [hidden] : [row, hidden], hasNext: false,
    })
    if (url.includes('?scenarioId=4')) return Promise.resolve(result)
    if (url === path + '/participants/24/review') return Promise.resolve({ reviewStartedAt: null, reviewedAt: null })
    return defaultRead(url)
  })
  render(<MemoryRouter initialEntries={['/enterprise/analytics']}><I18nProvider initialLocale="en"><Routes>
    <Route path="/enterprise/analytics" element={<EnterpriseAnalyticsPage />} />
    <Route path="/enterprise/analytics/:scenarioId" element={<EnterpriseAnalyticsPage />} />
  </Routes></I18nProvider></MemoryRouter>)
  fireEvent.click(await screen.findByRole('link', { name: /Example Program.*View participants/ }))
  const shared = await screen.findByRole('row', { name: /Shared Candidate/ })
  expect(within(shared).getByRole('link', { name: 'View CV' }).getAttribute('href')).toBe('/api/v2/enterprise/submissions/16/cv')
  const anonymous = screen.getByRole('row', { name: /Candidate · #25/ })
  expect(within(anonymous).queryByRole('link', { name: 'View CV' })).toBeNull()
  expect(within(anonymous).queryByRole('button', { name: 'Invite' })).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select eligible candidates on this page' }))
  expect(within(shared).getByRole('checkbox').checked).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Invite selected (1)' }))
  expect(within(screen.getByRole('dialog')).getByText(/Selected completion references/).textContent).toContain('88')
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  fireEvent.click(within(shared).getByRole('button', { name: 'Details' }))
  const details = screen.getByRole('dialog', { name: 'Shared Candidate' })
  expect(within(details).getByText('2 / 2')).toBeTruthy()
  expect(await within(details).findByRole('button', { name: 'Start review' })).toBeTruthy()
  expect(await within(details).findByText(/Left the attempt tab/)).toBeTruthy()
  expect(apiRequest).toHaveBeenCalledWith(path + '/participants/24/integrity-events?scenarioId=4', expect.anything())
  fireEvent.keyDown(details, { key: 'Escape' })
  fireEvent.click(within(shared).getByRole('button', { name: 'Invite' }))
  expect(within(screen.getByRole('dialog', { name: 'Recruitment invitation' })).getByText(/Selected completion references/).textContent).toContain('88')
  expect(apiRequest.mock.calls.every(([, options]) => !options?.method)).toBe(true)
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'NAME' } })
  await screen.findByRole('row', { name: /Candidate · #25/ })
  expect(screen.queryByText('Shared Candidate')).toBeNull()
  expect(apiRequest).toHaveBeenCalledWith(path + '/participants?scenarioId=4&sort=NAME&page=0', expect.anything())
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search candidates' }), { target: { value: '#25' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(path + '/participants?scenarioId=4&sort=NAME&page=0&q=%2325', expect.anything()))
  expect(screen.queryByRole('button', { name: 'Invite from current filters' })).toBeNull()
})

it('stops at membership denial and never requests tenant data', async () => {
  apiRequest.mockResolvedValueOnce({ ...member, membershipStatus: 'SUSPENDED' })
  open()
  expect((await screen.findByRole('alert')).textContent).toBe('You do not have permission to view these analytics.')
  expect(apiRequest).toHaveBeenCalledTimes(1)
})

it('opens the authoring form independently of analytics', async () => {
  apiRequest.mockImplementation(url => Promise.resolve({
    '/v2/me': { id: '7' },
    '/v2/enterprises/me': member,
    '/v2/enterprise/scenario-versions': [],
    '/v2/career-skills': [],
    '/v2/enterprises/11/participation-summary': [],
  }[url]))
  open(EnterpriseWorkspace)
  fireEvent.click(await screen.findByRole('button', { name: 'New scenario draft' }))
  expect(screen.getByLabelText('Title', { exact: true })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'View analytics' }).getAttribute('href')).toBe('/enterprise/analytics')
  expect(screen.getByRole('link', { name: 'Company profile' }).getAttribute('href')).toBe('/enterprise/profile')
  await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(5))
  expect(apiRequest.mock.calls.some(([url]) => url === path)).toBe(false)
})

it('saves the HR research policy as part of the scenario draft', async () => {
  let saved
  let updated
  apiRequest.mockImplementation(async (url, options) => {
    if (url === '/v2/enterprise/scenarios' && options?.method === 'POST') {
      saved = JSON.parse(options.body)
      return { id: '42', scenarioId: '18', status: 'DRAFT', revision: 0, ...saved.draft }
    }
    if (url === '/v2/enterprise/scenario-versions/42' && options?.method === 'PUT') {
      updated = JSON.parse(options.body)
      return { id: '42', scenarioId: '18', status: 'DRAFT', revision: 1, ...updated }
    }
    return {
      '/v2/me': { id: '7' },
      '/v2/enterprises/me': member,
      '/v2/enterprise/scenario-versions': [],
      '/v2/career-skills': [],
      '/v2/enterprises/11/participation-summary': [],
    }[url]
  })
  open(EnterpriseWorkspace)
  fireEvent.click(await screen.findByRole('button', { name: 'New scenario draft' }))
  const policy = screen.getByRole('combobox', { name: 'Assessment mode' })
  expect(within(policy).getByRole('option', { name: 'Open-book' }).value).toBe('allowed')
  expect(within(policy).getByRole('option', { name: 'Closed-book' }).value).toBe('restricted')
  expect(policy.value).toBe('allowed')
  fireEvent.change(policy, { target: { value: 'restricted' } })
  fireEvent.submit(policy.closest('form'))
  await waitFor(() => expect(saved?.draft.metadata.researchAllowed).toBe(false))
  const savedPolicy = screen.getByRole('combobox', { name: 'Assessment mode' })
  expect(savedPolicy.value).toBe('restricted')
  fireEvent.change(savedPolicy, { target: { value: 'allowed' } })
  fireEvent.submit(savedPolicy.closest('form'))
  await waitFor(() => expect(updated?.metadata.researchAllowed).toBe(true))
  expect(screen.getByRole('combobox', { name: 'Assessment mode' }).value).toBe('allowed')
})
