// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../shared/api/httpClient.js'
import CandidateProfilePage, { SharedCandidateProfilePage } from './CandidateProfilePage.jsx'
import { PublicCompanyProfilePage } from './CompanyProfilePage.jsx'

vi.mock('../../shared/api/httpClient.js', async original => ({ ...await original(), apiRequest: vi.fn() }))
const profile = {
  displayName: 'Synthetic Candidate',
  education: { schoolName: 'Fixture School', revision: 2 },
  details: { headline: 'Backend learner', about: 'Building a sample app.', skills: ['Java'], projects: [],
    avatarId: null, coverId: null, publicKey: null, showQuizzes: false, showActivity: false, revision: 4 },
  cvs: [{ id: '11', title: 'Backend CV', defaultCv: true, visible: false, revision: 0 }],
}

function view(path, locale = 'en') {
  return render(<I18nProvider initialLocale={locale}><MemoryRouter initialEntries={[path]}><main><Routes>
    <Route path="/dashboard" element={<CandidateProfilePage />} />
    <Route path="/profiles/:key" element={<SharedCandidateProfilePage />} />
    <Route path="/companies/:id" element={<PublicCompanyProfilePage />} />
  </Routes></main></MemoryRouter></I18nProvider>)
}
beforeEach(() => { localStorage.clear(); vi.resetAllMocks() })
afterEach(cleanup)

it('opens the owner profile in Vietnamese and saves sharing with both original revisions', async () => {
  apiRequest.mockImplementation(async (path, options) => {
    if (path !== '/v2/me/candidate-profile') throw new Error('Unexpected request')
    if (options?.method === 'PUT') return { ...profile, details: { ...profile.details, publicKey: 'shared-key' } }
    return profile
  })
  view('/dashboard', 'vi')
  expect(await screen.findByRole('heading', { name: 'Synthetic Candidate' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Xem hồ sơ chia sẻ' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa hồ sơ' }))
  fireEvent.click(screen.getByRole('switch', { name: 'Cho phép người có liên kết xem hồ sơ' }))
  fireEvent.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))
  expect((await screen.findByRole('link', { name: 'Xem hồ sơ chia sẻ' })).getAttribute('href')).toBe('/profiles/shared-key')
  const write = apiRequest.mock.calls.find(([, options]) => options?.method === 'PUT')[1]
  expect(write.headers).toMatchObject({ 'If-Match': '4', 'X-Education-Revision': '2' })
  expect(JSON.parse(write.body)).toMatchObject({ shared: true, showActivity: false, showQuizzes: false })
})

it('updates only the selected CV visibility and preserves its default status', async () => {
  apiRequest.mockImplementation(async (path, options) => {
    if (path === '/v2/me/cvs/11' && options?.method === 'PUT') return true
    if (path === '/v2/me/candidate-profile') return profile
    throw new Error('Unexpected request')
  })
  view('/dashboard?tab=cv')
  fireEvent.click(await screen.findByRole('switch', { name: 'Show on shared profile' }))
  expect(await screen.findByText('CV library updated.')).toBeTruthy()
  expect(apiRequest).toHaveBeenCalledWith('/v2/me/cvs/11', expect.objectContaining({
    method: 'PUT', body: JSON.stringify({ title: 'Backend CV', defaultCv: true, visible: true }),
  }))
})

it('shows the default control on both CV rows and can select the other CV', async () => {
  const twoCvs = { ...profile, cvs: [...profile.cvs, { id: '12', title: 'QA CV', defaultCv: false, visible: false, revision: 3 }] }
  apiRequest.mockResolvedValue(twoCvs)
  view('/dashboard?tab=cv')
  const active = await screen.findByRole('button', { name: 'Default CV' })
  expect(active.getAttribute('aria-pressed')).toBe('true')
  expect(active.disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Set as default' }))
  expect(apiRequest).toHaveBeenCalledWith('/v2/me/cvs/12', expect.objectContaining({
    method: 'PUT', body: JSON.stringify({ title: 'QA CV', defaultCv: true, visible: false }),
  }))
})

it('renders a read-only public profile and offers only the returned shared CV', async () => {
  apiRequest.mockResolvedValue({ displayName: 'Synthetic Candidate', headline: 'Learner', about: '', skills: [],
    projects: [], avatar: false, cover: false, completedExperiences: [], practicedSkills: [],
    completedQuizzes: [], cvs: [{ id: '72', title: 'Shared CV' }] })
  view('/profiles/key')
  const page = screen.getByRole('main')
  expect(await within(page).findByRole('heading', { name: 'Synthetic Candidate' })).toBeTruthy()
  expect(within(page).queryByRole('button', { name: 'Edit profile' })).toBeNull()
  expect(within(page).getByRole('link', { name: 'Shared CV' }).getAttribute('href')).toBe('/api/v2/public/candidate-profiles/key/cvs/72')
})

it('links from the company profile to its published experiences', async () => {
  apiRequest.mockResolvedValue({ name: 'Fixture Company', about: 'Practice', industry: 'IT',
    location: '58 Gaunt Street, Auckland', website: 'https://example.test/', companySize: '1,000 employees', logo: false, cover: false, experiences: [{
      id: '9', slug: 'practice', metadata: { title: 'API practice', difficulty: 'INTRODUCTORY',
        careerTrack: 'Backend', estimatedMinutes: 30 },
    }] })
  view('/companies/3')
  expect(await screen.findByRole('heading', { name: 'Fixture Company' })).toBeTruthy()
  expect(screen.getByRole('link', { name: /API practice/ }).getAttribute('href')).toBe('/simulations/practice')
  expect(screen.getByText('1,000 employees')).toBeTruthy()
  expect(screen.queryByTitle('Company location map')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Load Google Map' }))
  expect(screen.getByTitle('Company location map').getAttribute('src')).toBe('https://www.google.com/maps?q=58%20Gaunt%20Street%2C%20Auckland&output=embed')
})
