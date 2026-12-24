// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../shared/api/httpClient.js'
import CandidateProfilePage, { SharedCandidateProfilePage } from './CandidateProfilePage.jsx'
import CompanyProfilePage, { PublicCompanyProfilePage } from './CompanyProfilePage.jsx'

vi.mock('../../shared/api/httpClient.js', async original => ({ ...await original(), apiRequest: vi.fn() }))
const profile = {
  displayName: 'Synthetic Candidate',
  education: { schoolName: 'Fixture School', revision: 2 },
  details: { headline: 'Backend learner', about: 'Building a sample app.', skills: ['Java'], projects: [],
    avatarId: null, coverId: null, publicKey: null, showQuizzes: false, showActivity: false, revision: 4 },
  cvs: [{ id: '11', title: 'Backend CV', defaultCv: true, visible: false, revision: 0 }],
}

function view(path, locale = 'en', role = undefined) {
  return render(<I18nProvider initialLocale={locale}><MemoryRouter initialEntries={[path]}><main><Routes>
    <Route element={<Outlet context={{ role }} />}>
      <Route path="/dashboard" element={<CandidateProfilePage />} />
      <Route path="/profiles/:key" element={<SharedCandidateProfilePage />} />
      <Route path="/companies/:id" element={<PublicCompanyProfilePage />} />
      <Route path="/enterprise/profile" element={<CompanyProfilePage />} />
      <Route path="/account" element={<p>Account sign in page</p>} />
    </Route>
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
  await screen.findByRole('button', { name: 'Sao chép liên kết hồ sơ' })
  fireEvent.click(screen.getByRole('button', { name: 'Thông tin liên hệ' }))
  const contact = screen.getByRole('dialog', { name: 'Thông tin liên hệ' })
  expect(within(contact).getByRole('link').getAttribute('href')).toBe('/profiles/shared-key')
  expect(screen.queryByRole('link', { name: 'Xem hồ sơ chia sẻ' })).toBeNull()
  const write = apiRequest.mock.calls.find(([, options]) => options?.method === 'PUT')[1]
  expect(write.headers).toMatchObject({ 'If-Match': '4', 'X-Education-Revision': '2' })
  expect(JSON.parse(write.body)).toMatchObject({ shared: true, showActivity: false, showQuizzes: false })
})

it('opens direct photo controls and saves an additional Overview section', async () => {
  apiRequest.mockImplementation(async (_path, options) => options?.method === 'PUT'
    ? { ...profile, details: { ...profile.details, extraSections: JSON.parse(options.body).extraSections } } : profile)
  view('/dashboard')
  fireEvent.click(await screen.findByRole('button', { name: 'Edit profile photo' }))
  expect(screen.getByRole('dialog', { name: 'Edit profile photo' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.click(screen.getByRole('button', { name: 'Edit cover photo' }))
  expect(screen.getByRole('dialog', { name: 'Edit cover photo' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add section' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Add section' }))
  fireEvent.change(dialog.getByLabelText('Section name'), { target: { value: 'Languages' } })
  fireEvent.change(dialog.getByLabelText('Section details'), { target: { value: 'Vietnamese, English' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('heading', { name: 'Languages' })).toBeTruthy()
  expect(screen.getByText('Vietnamese, English')).toBeTruthy()
  expect(apiRequest).toHaveBeenCalledWith('/v2/me/candidate-profile', expect.objectContaining({
    method: 'PUT', headers: expect.objectContaining({ 'If-Match': '4', 'X-Education-Revision': '2' }),
  }))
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

it('sets a different default CV from its edit form', async () => {
  const twoCvs = { ...profile, cvs: [...profile.cvs, { id: '12', title: 'QA CV', defaultCv: false, visible: false, revision: 3 }] }
  apiRequest.mockResolvedValue(twoCvs)
  view('/dashboard?tab=cv')
  expect(await screen.findByText('Default CV')).toBeTruthy()
  expect(screen.queryByRole('checkbox', { name: 'Set as default' })).toBeNull()
  fireEvent.click(screen.getAllByRole('button', { name: 'Edit CV' })[1])
  fireEvent.click(screen.getByRole('checkbox', { name: 'Set as default' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save CV' }))
  await screen.findByText('CV library updated.')
  expect(apiRequest).toHaveBeenCalledWith('/v2/me/cvs/12', expect.objectContaining({
    method: 'PUT', body: JSON.stringify({ title: 'QA CV', defaultCv: true, visible: false }),
  }))
})

it('renders a read-only public profile and offers only the returned shared CV', async () => {
  apiRequest.mockResolvedValue({ displayName: 'Synthetic Candidate', headline: 'Learner', about: '', skills: [],
    projects: [], avatar: false, cover: false, completedExperiences: [], practicedSkills: [],
    completedQuizzes: [], cvs: [{ id: '72', title: 'Shared CV' }] })
  view('/profiles/key?tab=applications')
  const page = screen.getByRole('main')
  expect(await within(page).findByRole('heading', { name: 'Synthetic Candidate' })).toBeTruthy()
  expect(within(page).queryByRole('button', { name: 'Edit profile' })).toBeNull()
  expect(within(page).queryByRole('link', { name: 'Saved & Following' })).toBeNull()
  expect(within(page).queryByRole('link', { name: 'Applications' })).toBeNull()
  expect(within(page).queryByRole('button', { name: 'Agent memory' })).toBeNull()
  expect(apiRequest.mock.calls.map(([path]) => path)).toEqual(['/v2/public/candidate-profiles/key'])
  expect(within(page).getByText('Shared CV')).toBeTruthy()
  expect(within(page).getByRole('link', { name: 'Download CV' }).getAttribute('href')).toBe('/api/v2/public/candidate-profiles/key/cvs/72')
  expect(within(page).getByRole('link', { name: 'Download CV' }).textContent).toBe('')
  expect(within(page).getByRole('button', { name: 'Preview CV' }).textContent).toBe('')
  fireEvent.click(within(page).getByRole('button', { name: 'Preview CV' }))
  const previewDialog = await screen.findByRole('dialog', { name: 'Shared CVs · Shared CV' })
  expect(within(previewDialog).getByTitle('Shared CVs · Shared CV').getAttribute('src')).toBe('/api/v2/public/candidate-profiles/key/cvs/72?inline=true')
  expect(within(page).getByRole('button', { name: 'Copy profile link' })).toBeTruthy()
  expect(within(page).queryByRole('button', { name: 'Save candidate' })).toBeNull()
})

it('shows Copy link and Enterprise Bookmark synced with savedTalentStore when viewer is ENTERPRISE', async () => {
  const writeText = vi.fn().mockResolvedValue()
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/public/candidate-profiles/pub-ent-1') {
      return {
        displayName: 'Long Filename Candidate',
        headline: 'AI Engineer Intern',
        location: 'HCM',
        about: '',
        skills: ['Python', 'RAG'],
        projects: [],
        avatar: false,
        cover: false,
        completedExperiences: [],
        practicedSkills: [],
        completedQuizzes: [],
        cvs: [{ id: '91', title: 'HuynhGiaHan_AI-Engineer-Intern_2026_Final_LongName.pdf' }],
      }
    }
    if (path === '/v2/enterprises/me') return { enterpriseId: '11', name: 'TechNova', membershipStatus: 'ACTIVE' }
    throw new Error('Unexpected request: ' + path)
  })
  view('/profiles/pub-ent-1', 'en', 'ENTERPRISE')
  expect(await screen.findByRole('heading', { name: 'Long Filename Candidate' })).toBeTruthy()
  const cvTitleEl = screen.getByText('HuynhGiaHan_AI-Engineer-Intern_2026_Final_LongName.pdf')
  expect(cvTitleEl.getAttribute('title')).toBe('HuynhGiaHan_AI-Engineer-Intern_2026_Final_LongName.pdf')

  fireEvent.click(screen.getByRole('button', { name: 'Copy profile link' }))
  expect(await screen.findByText('Profile link copied.')).toBeTruthy()
  expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/profiles\/pub-ent-1$/))

  const saveBtn = await screen.findByRole('button', { name: 'Save candidate' })
  fireEvent.click(saveBtn)
  expect(await screen.findByRole('button', { name: 'Remove from saved' })).toBeTruthy()
  const stored = JSON.parse(localStorage.getItem('jobvibe:hr-saved-talent:11'))
  expect(stored).toHaveLength(1)
  expect(stored[0]).toMatchObject({ publicKey: 'pub-ent-1', displayName: 'Long Filename Candidate' })
})

it('unifies Candidate Overview right column with Shared CVs & editable Links (blocking javascript: URLs) and renders Public quiz conclusions inside grid', async () => {
  apiRequest.mockImplementation(async (path, options) => {
    if (path === '/v2/me/candidate-profile' && options?.method === 'PUT') {
      const body = JSON.parse(options.body)
      if (body.credentials && body.credentials.length > 0 && body.links?.length === 0) {
        return {
          ...profile,
          details: { ...profile.details, links: [], credentials: body.credentials },
        }
      }
      expect(body.links).toEqual([
        { label: 'GitHub', url: 'https://github.com/giahan', platform: 'github' },
      ])
      return {
        ...profile,
        details: { ...profile.details, links: body.links, credentials: body.credentials ?? [] },
      }
    }
    if (path === '/v2/me/candidate-profile') {
      return {
        ...profile,
        details: { ...profile.details, links: [], credentials: [] },
      }
    }
    if (path === '/v2/public/candidate-profiles/pub-quiz-1') {
      return {
        displayName: 'Gia Han',
        headline: 'Backend & AI Intern',
        location: 'HCM',
        about: 'Builds REST services.',
        skills: ['Java', 'Spring Boot'],
        projects: [{ title: 'JobVibe API', description: 'Spring Boot service' }],
        credentials: [
          {
            kind: 'AWARD',
            title: 'First Prize Hackathon 2026',
            issuer: 'HCM-UTE',
            year: '2026',
            url: 'https://hcmute.edu.vn/awards/1',
          },
          {
            kind: 'CERTIFICATION',
            title: 'Blocked Script Cert',
            issuer: 'Bad',
            year: '2026',
            url: 'javascript:alert(1)',
          },
        ],
        extraSections: [{ title: 'Languages', content: 'English IELTS 7.0' }],
        avatar: false,
        cover: false,
        completedExperiences: ['Backend Cloud Intern'],
        practicedSkills: ['Spring Boot'],
        completedQuizzes: ['RIASEC'],
        quizHighlights: [
          {
            typeCode: 'RIASEC',
            headline: 'I · R · A',
            summary: 'Analytical builder suited for Backend Architecture and AI tooling.',
          },
        ],
        links: [
          { label: 'GitHub', url: 'https://github.com/giahan', platform: 'github' },
          { label: 'Unsafe', url: 'javascript:alert(1)', platform: 'other' },
        ],
        cvs: [{ id: '88', title: 'Han_CV.pdf' }],
      }
    }
    throw new Error('Unexpected request: ' + path)
  })

  // 1) Owner Overview (/dashboard): Shared CVs + Manage links + Certifications & Awards editor
  const firstRender = view('/dashboard', 'en', 'STUDENT')
  const overviewShared = await screen.findByRole('heading', { name: 'Shared CVs' })
  expect(overviewShared.closest('section').className).toContain('profile-panel--accent-blue')
  expect(screen.getByRole('heading', { name: 'Skills' }).closest('section').className).not.toContain('profile-panel--accent-blue')
  expect(screen.getByRole('heading', { name: 'Links' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Certifications & Awards' })).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Add certification or award' }))
  const credDialog = await screen.findByRole('dialog', { name: 'Manage certifications & awards' })
  fireEvent.change(within(credDialog).getByLabelText('Title'), { target: { value: 'AWS CCP' } })
  fireEvent.change(within(credDialog).getByLabelText('Credential URL (optional, https://)'), { target: { value: 'javascript:alert(1)' } })
  fireEvent.click(within(credDialog).getByRole('button', { name: 'Save credentials' }))
  expect(await within(credDialog).findByText('Enter a valid http:// or https:// link.')).toBeTruthy()
  fireEvent.change(within(credDialog).getByLabelText('Credential URL (optional, https://)'), { target: { value: 'https://aws.amazon.com/verify/1' } })
  fireEvent.click(within(credDialog).getByRole('button', { name: 'Save credentials' }))
  expect(await screen.findByText('AWS CCP')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Manage links' }))
  const linkDialog = await screen.findByRole('dialog', { name: 'Manage links' })
  const urlInput = within(linkDialog).getByLabelText('URL (https://)')
  fireEvent.change(urlInput, { target: { value: 'javascript:alert(1)' } })
  fireEvent.click(within(linkDialog).getByRole('button', { name: 'Save links' }))
  expect(await within(linkDialog).findByText('Enter a valid http:// or https:// link.')).toBeTruthy()

  fireEvent.change(urlInput, { target: { value: 'https://github.com/giahan' } })
  fireEvent.click(within(linkDialog).getByRole('button', { name: 'Save links' }))
  expect(await screen.findByRole('link', { name: /GitHub/ })).toBeTruthy()
  firstRender.unmount()

  // 2) Public Profile (/profiles/pub-quiz-1): ALL right-column sections live INSIDE .profile-summary-grid & Certifications render cleanly!
  const { container } = view('/profiles/pub-quiz-1')
  const linksHeading = await screen.findByRole('heading', { name: 'Links' })
  const grid = container.querySelector('.profile-summary-grid')
  const sharedHeading = within(grid).getByRole('heading', { name: 'Shared CVs' })
  const skillsHeading = within(grid).getByRole('heading', { name: 'Skills' })
  const expHeading = within(grid).getByRole('heading', { name: 'Experience and practiced skills' })
  const quizHeading = within(grid).getByRole('heading', { name: 'Career quiz highlights' })

  expect(sharedHeading.closest('section').className).toContain('profile-panel--accent-blue')
  expect(skillsHeading.closest('section').className).not.toContain('profile-panel--accent-blue')
  expect(sharedHeading.compareDocumentPosition(linksHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(linksHeading.compareDocumentPosition(skillsHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(skillsHeading.compareDocumentPosition(expHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(expHeading.compareDocumentPosition(quizHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

  expect(within(grid).getByRole('heading', { name: 'Certifications & Awards' })).toBeTruthy()
  expect(within(grid).getByText('First Prize Hackathon 2026')).toBeTruthy()
  expect(within(grid).getByRole('link', { name: /First Prize Hackathon 2026/ }).getAttribute('href')).toBe('https://hcmute.edu.vn/awards/1')
  expect(within(grid).queryByRole('link', { name: /Blocked Script Cert/ })).toBeNull()

  expect(within(grid).getByText('I · R · A')).toBeTruthy()
  expect(within(grid).getByText('Analytical builder suited for Backend Architecture and AI tooling.')).toBeTruthy()
  const safeGitHubLink = within(grid).getByRole('link', { name: /GitHub/ })
  expect(safeGitHubLink.getAttribute('href')).toBe('https://github.com/giahan')
  expect(safeGitHubLink.getAttribute('rel')).toContain('noopener')
  expect(within(grid).queryByText('Unsafe')).toBeNull()
})

it('opens independent timelines for multiple owned applications and refreshes recorded milestones', async () => {
  const sharedAt = '2026-11-27T08:00:00Z'
  const first = { reference: '41', title: 'API review', company: 'Fixture Employer',
    sharedAt, sharingActive: true, versionNumber: 1 }
  const second = { ...first, reference: '42', title: 'QA validation', sharingActive: false }
  let reviewedAt
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me/candidate-profile') return profile
    if (path === '/v2/me/applications') return { items: [{ ...first, reviewedAt }, second], nextBefore: '42' }
    if (path === '/v2/me/applications?before=42') return { items: [], nextBefore: null }
    throw new Error('Unexpected request')
  })
  view('/dashboard')
  expect(apiRequest).not.toHaveBeenCalledWith('/v2/me/applications')
  fireEvent.click(await screen.findByRole('link', { name: 'Applications' }))
  const firstSummary = (await screen.findByText('API review')).closest('summary')
  const secondSummary = screen.getByText('QA validation').closest('summary')
  expect(within(firstSummary).getByText('Fixture Employer')).toBeTruthy()
  expect(within(firstSummary).queryByText(/Version/)).toBeNull()
  expect(firstSummary.parentElement.open).toBe(false)
  fireEvent.click(firstSummary)
  expect(firstSummary.parentElement.open).toBe(true)
  expect(secondSummary.parentElement.open).toBe(false)
  expect(within(secondSummary).getByText('Sharing inactive')).toBeTruthy()
  reviewedAt = '2026-11-28T09:00:00Z'
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
  expect(await within(firstSummary).findByText('Review completed')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  expect(await screen.findByText('No applications to track yet')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Previous page' }))
  expect(await screen.findByText('API review')).toBeTruthy()
})

it('shows the public company map, rich job cards, follower count, and + Follow interaction cleanly', async () => {
  apiRequest.mockImplementation(async (path, options) => {
    if (path === '/v2/public/company-profiles/3') {
      return {
        enterpriseId: '3',
        name: 'Fixture Company',
        about: 'First mission paragraph.\n\nSecond engineering culture paragraph.',
        industry: 'IT',
        location: '58 Gaunt Street, Auckland',
        website: 'https://example.test/',
        companySize: '1,000 employees',
        followerCount: 12,
        logo: false,
        cover: false,
        experiences: [{
          id: '9',
          slug: 'practice',
          enterpriseId: '3',
          enterpriseName: 'Fixture Company',
          metadata: {
            title: 'API practice',
            targetRole: 'API Engineer',
            difficulty: 'INTRODUCTORY',
            careerTrack: 'Backend',
            estimatedMinutes: 60,
            salaryMin: 20000000,
            salaryMax: 30000000,
            salaryCurrency: 'VND',
            location: 'TP. Hồ Chí Minh',
            workMode: 'HYBRID',
            experienceLevel: 'Junior',
            experienceMode: 'RECRUITMENT',
          },
        }],
      }
    }
    if (path === '/v2/me/followed-companies') return []
    if (path === '/v2/me/saved-scenarios') return []
    if (path === '/v2/me/followed-companies/3' && options?.method === 'PUT') return true
    if (path === '/v2/me/followed-companies/3' && options?.method === 'DELETE') return true
    throw new Error('Unexpected path ' + path)
  })
  view('/companies/3', 'en', 'STUDENT')
  expect(await screen.findByRole('heading', { name: 'Fixture Company' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'API Engineer' }).getAttribute('href')).toBe('/simulations/practice')
  expect(screen.getByText('20M–30M VND')).toBeTruthy()
  expect(screen.getByText('First mission paragraph.')).toBeTruthy()
  expect(screen.getByText('Second engineering culture paragraph.')).toBeTruthy()
  expect(screen.getByText('1,000 employees')).toBeTruthy()
  expect(screen.getByText('Open positions', { selector: '.company-experience-count' }).textContent).toBe('Open positions 1')
  expect(screen.getByText('followers', { selector: '.company-follower-count' }).textContent).toBe('12 followers')
  const followBtn = screen.getByRole('button', { name: 'Follow' })
  fireEvent.click(followBtn)
  expect(await screen.findByRole('button', { name: 'Following' })).toBeTruthy()
  expect(screen.getByText('followers', { selector: '.company-follower-count' }).textContent).toBe('13 followers')
  const map = screen.getByTitle('Company location map')
  expect(map.getAttribute('loading')).toBe('lazy')
  expect(map.getAttribute('referrerpolicy')).toBe('no-referrer')
  expect(map.getAttribute('src')).toBe('https://www.google.com/maps?q=58%20Gaunt%20Street%2C%20Auckland&output=embed')
})

it('merges Saved Jobs & Following into Saved & Following with live counts, switches sub-tabs cleanly, and excludes Agent memory button from Hero', async () => {
  apiRequest.mockImplementation(async (path, options) => {
    if (path === '/v2/me/candidate-profile') return profile
    if (path === '/v2/me/saved-scenarios') {
      return [{
        id: '10',
        slug: 'react-engineer',
        enterpriseId: '3',
        enterpriseName: 'VietCloud Systems',
        metadata: { targetRole: 'Frontend Engineer', location: 'TP. Hồ Chí Minh', workMode: 'HYBRID', experienceLevel: 'Junior' },
      }]
    }
    if (path === '/v2/me/followed-companies') {
      return [{
        enterpriseId: '3',
        name: 'VietCloud Systems',
        industry: 'Cloud Infrastructure & SaaS',
        location: 'District 7, TP. Hồ Chí Minh',
        openJobCount: 2,
      }]
    }
    if (path === '/v2/me/followed-companies/3' && options?.method === 'DELETE') return true
    throw new Error('Unexpected path: ' + path)
  })
  view('/dashboard?tab=saved', 'en', 'STUDENT')
  expect(await screen.findByRole('heading', { name: 'Saved & Following' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Agent memory' })).toBeNull()
  expect(await screen.findByRole('link', { name: 'Frontend Engineer' })).toBeTruthy()
  expect(screen.getByRole('tab', { name: /Saved Jobs.*1/ }).getAttribute('aria-selected')).toBe('true')
  expect(screen.getByRole('tab', { name: /Followed Companies.*1/ }).getAttribute('aria-selected')).toBe('false')

  fireEvent.click(screen.getByRole('tab', { name: /Followed Companies/ }))
  expect(await screen.findByRole('link', { name: 'VietCloud Systems' })).toBeTruthy()
  expect(screen.getByText(/2\s*open positions/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Unfollow' }))
  expect(await screen.findByText('No followed companies yet')).toBeTruthy()
})

it('opens Followed Companies sub-tab directly when visiting /dashboard?tab=following', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me/candidate-profile') return profile
    if (path === '/v2/me/saved-scenarios') return []
    if (path === '/v2/me/followed-companies') {
      return [{ enterpriseId: '3', name: 'VietCloud Systems', industry: 'IT', location: 'HCMC', openJobCount: 2 }]
    }
    throw new Error('Unexpected path: ' + path)
  })
  view('/dashboard?tab=following', 'en', 'STUDENT')
  expect(await screen.findByRole('link', { name: 'VietCloud Systems' })).toBeTruthy()
  expect(screen.getByRole('tab', { name: /Followed Companies/ }).getAttribute('aria-selected')).toBe('true')
})

it('localizes Applications job title with translations, renders Negotiable salary, and omits Enterprise workspace back link on CompanyProfilePage', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me/candidate-profile') return profile
    if (path === '/v2/me/applications') {
      return {
        items: [{
          reference: '55',
          title: 'Product Manager',
          company: 'FinPulse Tech Vietnam',
          enterpriseId: '4',
          versionNumber: 1,
          sharedAt: '2026-12-01T08:00:00Z',
          sharingActive: true,
          salaryNegotiable: true,
          location: 'Hà Nội',
          workMode: 'HYBRID',
          translations: { vi: { title: 'Quản lý sản phẩm Fintech' } },
        }],
        nextBefore: null,
      }
    }
    return { name: 'Draft Company', location: 'Fixture Road', published: false, revision: 0 }
  })
  view('/dashboard?tab=applications', 'vi', 'STUDENT')
  expect(await screen.findByText('Quản lý sản phẩm Fintech')).toBeTruthy()
  expect(screen.getByText(/Thỏa thuận · Hà Nội/)).toBeTruthy()
})

it('keeps the unpublished company address out of the map frame without back link until the representative opens it', async () => {
  apiRequest.mockImplementation(async path => path.endsWith('/experiences') ? [] : {
    name: 'Draft Company', location: 'Fixture Road', published: false, revision: 0,
  })
  view('/enterprise/profile')
  expect(await screen.findByRole('heading', { name: 'Draft Company' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Enterprise workspace' })).toBeNull()
  expect(screen.queryByTitle('Company location map')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Load Google Map' }))
  expect(screen.getByTitle('Company location map').getAttribute('src')).toContain('Fixture%20Road')
})

it('saves private candidate phone on own profile without exposing it on public shared profile links', async () => {
  apiRequest.mockImplementation(async (path, options) => {
    if (path === '/v2/me/candidate-profile' && options?.method === 'PUT') {
      const body = JSON.parse(options.body)
      expect(body.phone).toBe('0909 111 222')
      return { ...profile, details: { ...profile.details, phone: body.phone, location: 'TP. Hồ Chí Minh', publicKey: 'shared-1' } }
    }
    if (path === '/v2/me/candidate-profile') return profile
    if (path === '/v2/public/candidate-profiles/shared-1') {
      return {
        displayName: 'Synthetic Candidate',
        headline: 'Backend learner',
        about: 'Building a sample app.',
        skills: ['Java'],
        projects: [],
        completedExperiences: [],
        practicedSkills: [],
        completedQuizzes: [],
        cvs: [],
        location: 'TP. Hồ Chí Minh',
      }
    }
    return {}
  })

  view('/dashboard', 'en', 'STUDENT')
  fireEvent.click(await screen.findByRole('button', { name: 'Contact info' }))
  const contactDialog = screen.getByRole('dialog', { name: 'Contact info' })
  fireEvent.change(within(contactDialog).getByLabelText('Phone number'), { target: { value: '0909 111 222' } })
  fireEvent.click(within(contactDialog).getByRole('button', { name: 'Save' }))
  expect(await screen.findByText(/0909 111 222/)).toBeTruthy()
  cleanup()

  view('/profiles/shared-1', 'en', 'STUDENT')
  expect(await screen.findByRole('heading', { name: 'Synthetic Candidate' })).toBeTruthy()
  expect(screen.queryByText(/0909 111 222/)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Contact info' }))
  expect(within(screen.getByRole('dialog', { name: 'Contact info' })).queryByText('Phone number')).toBeNull()
})

it('displays Re-applied attempt badge and HR decision & feedback inside Applications tab', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me/candidate-profile') return profile
    if (path === '/v2/me/applications') {
      return {
        items: [{
          reference: '99',
          title: 'Backend Engineer',
          company: 'TechNova Corp',
          enterpriseId: '4',
          versionNumber: 2,
          attemptNumber: 2,
          resubmittedAfterReview: true,
          hrDecision: 'SHORTLISTED',
          jobAvailability: 'ARCHIVED',
          hrFeedback: 'Great system design write-up! Please pick a time slot this week.',
          sharedAt: '2026-12-09T08:00:00Z',
          reviewedAt: '2026-12-09T10:00:00Z',
          invitedAt: '2026-12-09T11:00:00Z',
          sharingActive: true,
        }],
        nextBefore: null,
      }
    }
    return {}
  })
  view('/dashboard?tab=applications', 'en', 'STUDENT')
  expect(await screen.findByText(/Attempt #2.*Re-applied/)).toBeTruthy()
  expect(screen.getByText('Job archived')).toBeTruthy()
  expect(screen.getAllByText('Invited to interview').length).toBeGreaterThanOrEqual(1)
  expect(screen.getByText('Great system design write-up! Please pick a time slot this week.')).toBeTruthy()
})

it('opens SubmissionSummaryModal from Candidate Activity tab View submitted work button', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me/candidate-profile') return profile
    if (path === '/v2/me/applications') return { items: [], nextBefore: null }
    if (path === '/v2/guidance/dashboard') {
      return {
        enrollments: [
          {
            id: '71',
            scenarioId: '9',
            scenarioSlug: 'backend-api',
            metadata: { title: 'Backend Engineer', translations: {} },
            status: 'COMPLETED',
            requiredTasks: 1,
            finalRequiredTasks: 1,
          },
        ],
        assessments: [],
        completions: [],
        participation: [],
        legacyEvaluations: [],
        activePlan: null,
      }
    }
    if (path === '/v2/enrollments/71/submission-summary') {
      return {
        enrollmentId: '71',
        jobTitle: 'Backend Engineer',
        companyName: 'TechNova Corp',
        attemptNumber: 1,
        submittedAt: '2026-12-09T10:00:00Z',
        cvOnly: true,
        tasks: [],
      }
    }
    return {}
  })
  view('/dashboard?tab=activity', 'en', 'STUDENT')
  const viewBtn = await screen.findByRole('button', { name: 'Submitted work' })
  fireEvent.click(viewBtn)
  const dialog = await screen.findByRole('dialog', { name: 'Submitted work summary' })
  expect(await within(dialog).findByText('CV application recorded for employer review.')).toBeTruthy()
})
