// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import I18nProvider from '../../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../../shared/api/httpClient.js'
import SimulationCatalog from '../components/SimulationCatalog.jsx'
import CoreCatalogPage from './CoreCatalogPage.jsx'
import CoreSimulationPage from './CoreSimulationPage.jsx'
import CoreSimulationResultsPage from './CoreSimulationResultsPage.jsx'
import AccountPage from '../../identity/AccountPage.jsx'
import { LegacySimulationRedirect } from '../../../app/App.jsx'

vi.mock('../../../shared/api/httpClient.js', () => ({ apiRequest: vi.fn(), API_BASE_URL: '/api', getAccountGeneration: () => 0, subscribeAccount: () => () => {} }))

beforeEach(() => { vi.resetAllMocks(); sessionStorage.clear() })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

function LocationProbe() {
  const location = useLocation()
  return <output aria-label="location">{location.pathname}{location.search}</output>
}

function BackButton() {
  const navigate = useNavigate()
  return <button type="button" onClick={() => navigate(-1)}>Back</button>
}

function renderLegacyRedirect(initialEntry) {
  return render(<MemoryRouter initialEntries={['/before', initialEntry]} initialIndex={1}><Routes>
    <Route path="/before" element={<p>Before alias</p>} />
    <Route path="/simulation" element={<LegacySimulationRedirect />} />
    <Route path="/simulation/:slug" element={<LegacySimulationRedirect detail />} />
    <Route path="/simulations" element={<><LocationProbe /><BackButton /></>} />
    <Route path="/simulations/:slug" element={<><LocationProbe /><BackButton /></>} />
  </Routes></MemoryRouter>)
}

function renderRoute(element, initialEntry = '/simulations') {
  return render(<I18nProvider initialLocale="en"><MemoryRouter initialEntries={[initialEntry]}><Routes><Route path="/simulations" element={<>{element}<LocationProbe /></>} /><Route path="/simulations/:slug" element={element} /><Route path="/account" element={<><p>Account destination</p><LocationProbe /></>} /></Routes></MemoryRouter></I18nProvider>)
}

function renderAccount(initialEntry = '/account') {
  return render(<I18nProvider initialLocale="en"><MemoryRouter initialEntries={[initialEntry]}><Routes><Route path="/account" element={<AccountPage />} /><Route path="/simulations/:slug" element={<p>Returned simulation detail</p>} /><Route path="/" element={<p>Student workspace</p>} /><Route path="/assessment" element={<p>Assessment workspace</p>} /></Routes></MemoryRouter></I18nProvider>)
}

const published = {
  id: '10', slug: 'api-triage', scenarioVersionId: '20', enterpriseName: 'CareerSim Studio', industryCode: 'IT',
  metadata: { title: 'API Triage', targetRole: 'Backend developer', careerTrack: 'Backend Development', summary: 'Investigate a production API issue.', introduction: 'Practice a representative incident investigation.', difficulty: 'INTERMEDIATE', estimatedMinutes: 45, translations: {} },
  media: { cardImageUrl: 'https://cdn.theforage.com/card.png', heroImageUrl: 'https://cdn.theforage.com/hero.png', companyLogoUrl: 'https://cdn.theforage.com/logo.png', overviewVideoUrl: null },
  skills: ['API debugging', 'Incident triage'],
  taskOutline: [{ id: '31', position: 1, title: 'Inspect the incident', description: '<p>Review the incident context &amp; identify the affected API.</p>', taskType: 'PRACTICAL' }],
}

it('replaces the singular catalogue alias and preserves its query', async () => {
  renderLegacyRedirect('/simulation?q=api&sort=TITLE_ASC')
  expect(await screen.findByText('/simulations?q=api&sort=TITLE_ASC')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(await screen.findByText('Before alias')).toBeTruthy()
})

it('replaces the singular detail alias and preserves slug and query', async () => {
  renderLegacyRedirect('/simulation/api-triage?source=legacy')
  expect(await screen.findByText('/simulations/api-triage?source=legacy')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(await screen.findByText('Before alias')).toBeTruthy()
})

it('keeps job catalogue criteria in the URL, sends IT/workMode/experienceLevel filters, and resets cursor after search', async () => {
  apiRequest.mockResolvedValue({ items: [published], nextCursor: 'next-token' })
  renderRoute(<CoreCatalogPage />, '/simulations?q=api&careerTrack=Backend&workMode=HYBRID&sort=NEWEST&cursor=old-token')
  await screen.findByRole('link', { name: /Backend developer/ })
  expect(apiRequest.mock.calls[0][0]).toContain('industry=IT')
  expect(apiRequest.mock.calls[0][0]).toContain('workMode=HYBRID')
  expect(apiRequest.mock.calls[0][0]).toContain('cursor=old-token')
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search jobs' }), { target: { value: 'security' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() => expect(screen.getByLabelText('location').textContent).toContain('q=security'))
  expect(screen.getByLabelText('location').textContent).not.toContain('cursor=')
  expect(screen.getByLabelText('location').textContent).toContain('industry=IT')
})

it('renders one decluttered JobListingCard with clickable company link, salary, location, heart save button, and Job Explore hours', () => {
  const toggleSave = vi.fn()
  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <SimulationCatalog
          variant="core"
          status="ready"
          savedIds={new Set(['10'])}
          onToggleSave={toggleSave}
          simulations={[{
            id: '10',
            slug: published.slug,
            ...published.metadata,
            description: published.metadata.summary,
            enterpriseId: '4',
            enterpriseName: published.enterpriseName,
            industryCode: 'IT',
            media: published.media,
            salaryMin: 20000000,
            salaryMax: 30000000,
            salaryCurrency: 'VND',
            workMode: 'HYBRID',
            location: 'Ho Chi Minh City',
            experienceLevel: 'Mid-level',
            skills: ['Java 21', 'Spring Boot'],
            taskOutline: published.taskOutline,
          }]}
        />
      </MemoryRouter>
    </I18nProvider>,
  )
  const link = screen.getByRole('link', { name: 'Backend developer' })
  expect(link.getAttribute('href')).toBe('/simulations/api-triage')
  const companyLink = screen.getByRole('link', { name: 'CareerSim Studio' })
  expect(companyLink.getAttribute('href')).toBe('/companies/4')
  expect(screen.queryByText('View job')).toBeNull()
  expect(screen.queryByText('Java 21')).toBeNull()
  expect(screen.getByText('20M–30M VND')).toBeTruthy()
  expect(screen.getByText('Ho Chi Minh City')).toBeTruthy()
  expect(screen.getByText('Hybrid')).toBeTruthy()
  expect(screen.getByText('Experience required · Mid-level')).toBeTruthy()
  expect(screen.getByText(/Job Explore · ~1h/)).toBeTruthy()
  const saveBtn = screen.getByRole('button', { name: 'Remove from saved jobs' })
  expect(saveBtn.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(saveBtn)
  expect(toggleSave).toHaveBeenCalledOnce()
})

it('offers unique API career tracks independently of filtered results and submits the exact selected value', async () => {
  apiRequest.mockImplementation(path => Promise.resolve(path.includes('paged=true')
    ? { items: [], nextCursor: null }
    : [published, published, { ...published, metadata: { ...published.metadata, careerTrack: 'Cybersecurity' } }]))
  renderRoute(<CoreCatalogPage />, '/simulations?q=missing&cursor=old-token')
  await screen.findByRole('option', { name: 'Cybersecurity' })
  const track = screen.getByRole('combobox', { name: 'Career track' })
  expect(screen.getAllByRole('option', { name: 'Backend Development' })).toHaveLength(1)
  fireEvent.change(track, { target: { value: 'Cybersecurity' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() => expect(screen.getByLabelText('location').textContent).toContain('careerTrack=Cybersecurity'))
  expect(screen.getByLabelText('location').textContent).not.toContain('cursor=')
  fireEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0])
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Career track' }).value).toBe(''))
})

it('renders inline search, compact sidebar checkboxes, Job Explore card, singular/plural job count, and guest Heart AuthPromptDialog on IT Jobs page', async () => {
  const manyTracks = ['Frontend Engineering', 'Backend Engineering', 'Cloud & DevOps', 'Cybersecurity', 'Data Analytics', 'Quality Assurance']
    .map((careerTrack, i) => ({ ...published, id: String(i + 1), slug: `role-${i}`, metadata: { ...published.metadata, careerTrack } }))
  apiRequest.mockImplementation(path => {
    if (path.includes('paged=true')) {
      return Promise.resolve({ items: [published], nextCursor: null, totalCount: path.includes('q=singular') ? 1 : 15 })
    }
    return Promise.resolve(manyTracks)
  })
  renderRoute(<CoreCatalogPage />)
  expect(screen.getByRole('searchbox', { name: 'Search jobs' })).toBeTruthy()
  expect(screen.getByRole('combobox', { name: 'Location' })).toBeTruthy()
  expect(screen.getByRole('checkbox', { name: 'Junior' })).toBeTruthy()
  expect(screen.getByRole('combobox', { name: 'Work mode' })).toBeTruthy()
  expect(screen.getByRole('combobox', { name: 'Sort by' })).toBeTruthy()
  const countLabel = await screen.findByText(/IT Jobs available/)
  expect(countLabel.closest('[role="status"]').textContent).toMatch(/15\s*IT Jobs available/)

  // Top 5 specialty checkboxes visible + Show more expands remaining
  expect(screen.getByRole('button', { name: 'Show more' })).toBeTruthy()
  expect(screen.queryByRole('checkbox', { name: 'Quality Assurance' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Show more' }))
  expect(screen.getByRole('checkbox', { name: 'Quality Assurance' })).toBeTruthy()

  // Selecting Job Explore = true & duration <= 1.5h sends hasExplore=true & maxMinutes=90
  fireEvent.click(screen.getByRole('radio', { name: 'Includes Job Explore' }))
  await waitFor(() => expect(apiRequest.mock.calls.some(([p]) => p.includes('hasExplore=true'))).toBe(true))
  fireEvent.click(screen.getByRole('button', { name: '≤ 1.5h' }))
  await waitFor(() => expect(apiRequest.mock.calls.some(([p]) => p.includes('maxMinutes=90'))).toBe(true))

  // Selecting CV only disables duration and clears maxMinutes
  fireEvent.click(screen.getByRole('radio', { name: 'CV only' }))
  await waitFor(() => expect(screen.getByRole('button', { name: '≤ 1.5h' }).disabled).toBe(true))
  expect(screen.getByLabelText('location').textContent).toContain('hasExplore=false')
  expect(screen.getByLabelText('location').textContent).not.toContain('maxMinutes=')

  // Guest clicking Save heart opens AuthPromptDialog
  fireEvent.click(screen.getByRole('button', { name: 'Save job' }))
  expect(await screen.findByRole('dialog', { name: 'Sign in to save jobs' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Not now' }))

  // Selecting Highest salary sends sort=SALARY_DESC
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), { target: { value: 'SALARY_DESC' } })
  await waitFor(() => expect(apiRequest.mock.calls.some(([p]) => p.includes('sort=SALARY_DESC'))).toBe(true))

  // Singular 1 IT Job available
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search jobs' }), { target: { value: 'singular' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  const singularCount = await screen.findByText(/IT Job available/)
  expect(singularCount.closest('[role="status"]').textContent).toMatch(/1\s*IT Job available/)
})

it('distinguishes loading, no-match, and retryable error states', () => {
  const retry = vi.fn(), clear = vi.fn()
  const view = render(<I18nProvider initialLocale="en"><MemoryRouter><SimulationCatalog variant="core" status="loading" simulations={[]} /></MemoryRouter></I18nProvider>)
  expect(screen.getByLabelText('Loading job experiences')).toBeTruthy()
  view.rerender(<I18nProvider initialLocale="en"><MemoryRouter><SimulationCatalog variant="core" status="ready" emptyState="no-match" simulations={[]} onClear={clear} /></MemoryRouter></I18nProvider>)
  expect(screen.getByText('No jobs match your search. Try changing the filters.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(clear).toHaveBeenCalledOnce()
  view.rerender(<I18nProvider initialLocale="en"><MemoryRouter><SimulationCatalog variant="core" status="ready" simulations={[]} /></MemoryRouter></I18nProvider>)
  expect(screen.getByText('No jobs are currently available. Please check back later.')).toBeTruthy()
  view.rerender(<I18nProvider initialLocale="en"><MemoryRouter><SimulationCatalog variant="core" status="error" simulations={[]} onRetry={retry} /></MemoryRouter></I18nProvider>)
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(retry).toHaveBeenCalledOnce()
  expect(screen.getByText('The job catalogue could not be loaded. Please try again.')).toBeTruthy()
})

it('shows 2-tab public job detail (JD default + Job Explore) without leaking model answers', async () => {
  apiRequest.mockResolvedValue({
    ...published,
    metadata: {
      ...published.metadata,
      jobDescription: 'Build resilient APIs with Java and Spring Boot.',
      learningObjectives: '<ul><li>Trace requests &amp; logs</li><li>Explain the failure<ul><li>Identify the root cause</li></ul></li></ul>',
    },
  })
  renderRoute(<CoreSimulationPage />, '/simulations/api-triage')
  expect(await screen.findByRole('heading', { level: 1, name: 'Backend developer' })).toBeTruthy()
  expect(screen.getByText('CareerSim Studio')).toBeTruthy()
  expect(screen.queryByText('~45 min')).toBeNull()
  expect(screen.getAllByRole('button', { name: 'Apply now' }).length).toBeGreaterThanOrEqual(1)
  expect(screen.getByText('Build resilient APIs with Java and Spring Boot.')).toBeTruthy()
  expect(screen.getByText('Interested in this position?')).toBeTruthy()
  expect(screen.getByRole('button', { name: /Preview Job Explore/ })).toBeTruthy()

  // Switch to Tab 2: Job Explore
  fireEvent.click(screen.getByRole('tab', { name: /Job Explore/ }))
  expect(screen.getByText('Trace requests & logs')).toBeTruthy()
  expect(screen.getByText('Explain the failure')).toBeTruthy()
  expect(screen.getByText('API debugging')).toBeTruthy()
  expect(screen.getByText('Incident triage')).toBeTruthy()
  expect(screen.queryByText(/model answer/i)).toBeNull()
  expect(apiRequest).toHaveBeenCalledWith('/v2/scenarios/api-triage')
})

it.each([
  [404, 'This job experience is unavailable.', false],
  [500, 'Job experience details could not be loaded. Please try again.', true],
])('shows the approved public detail error for status %s', async (status, message, retryable) => {
  apiRequest.mockRejectedValue(Object.assign(new Error('Raw API error'), { status }))
  renderRoute(<CoreSimulationPage />, '/simulations/api-triage')
  expect((await screen.findByRole('alert')).textContent).toContain(message)
  expect(Boolean(screen.queryByRole('button', { name: 'Try again' }))).toBe(retryable)
})

it('stores the selected detail path and opens account when Apply now is unauthenticated', async () => {
  apiRequest.mockImplementation(path => path === '/v2/scenarios/api-triage' ? Promise.resolve(published) : Promise.reject(Object.assign(new Error('Sign in is required.'), { status: 401 })))
  renderRoute(<CoreSimulationPage />, '/simulations/api-triage')
  const applyButtons = await screen.findAllByRole('button', { name: 'Apply now' })
  fireEvent.click(applyButtons[0])
  expect(await screen.findByText('Account destination')).toBeTruthy()
  expect(sessionStorage.getItem('careersim_pending_simulation_path')).toBe('/simulations/api-triage')
  expect(apiRequest.mock.calls.some(([path]) => path.includes('/enrollments'))).toBe(false)
})

it('completes the 2-step Apply modal: pre-fills phone & default CV, validates required fields, advances to Ready gate, and enrolls on Start job experience', async () => {
  apiRequest.mockImplementation(async (path, options) => {
    if (path === '/v2/scenarios/api-triage') return published
    if (path === '/v2/me') return { id: '7', role: 'STUDENT', displayName: 'Minh Anh', email: 'minh@example.com' }
    if (path === '/v2/me/candidate-profile') return { displayName: 'Minh Anh', details: { phone: '0901 234 567' } }
    if (path === '/v2/me/cvs') return [
      { id: '101', title: 'Default portfolio', defaultCv: true },
      { id: '102', title: 'Backend portfolio', defaultCv: false },
    ]
    if (path === '/v2/scenario-versions/20/enrollments') {
      expect(JSON.parse(options.body)).toEqual({
        cvId: '102',
        applicantName: 'Minh Anh',
        applicantEmail: 'minh@example.com',
        applicantPhone: '0901 234 567',
        recruitmentConsentAccepted: true,
      })
      return { id: '44', tasks: [], metadata: published.metadata }
    }
    if (path === '/v2/enrollments/44') return { id: '44', tasks: [], metadata: published.metadata }
    if (path === '/v2/enrollments/44/results') return {}
    throw new Error('Unexpected path')
  })
  renderRoute(<CoreSimulationPage />, '/simulations/api-triage')
  const applyButtons = await screen.findAllByRole('button', { name: 'Apply now' })
  fireEvent.click(applyButtons[0])

  const step1Dialog = await screen.findByRole('dialog', { name: 'Application details' })
  expect(within(step1Dialog).getByRole('radio', { name: /Default portfolio/ }).checked).toBe(true)
  expect(within(step1Dialog).getByLabelText(/Phone number/).value).toBe('0901 234 567')
  expect(apiRequest.mock.calls.some(([path]) => path.endsWith('/enrollments'))).toBe(false)

  fireEvent.change(within(step1Dialog).getByLabelText(/Phone number/), { target: { value: '' } })
  fireEvent.click(within(step1Dialog).getByRole('button', { name: 'Submit profile & continue' }))
  expect(await within(step1Dialog).findByText('Please enter a valid phone number.')).toBeTruthy()
  fireEvent.change(within(step1Dialog).getByLabelText(/Phone number/), { target: { value: '0901 234 567' } })

  const consentCheckbox = within(step1Dialog).getByRole('checkbox', { name: /I consent to share my profile, contact info, CV, and Job Explore work with CareerSim Studio/ })
  expect(consentCheckbox.checked).toBe(true)
  fireEvent.click(consentCheckbox)
  fireEvent.click(within(step1Dialog).getByRole('button', { name: 'Submit profile & continue' }))
  expect(await within(step1Dialog).findByText('Please confirm sharing consent before submitting your application.')).toBeTruthy()
  fireEvent.click(consentCheckbox)

  fireEvent.click(within(step1Dialog).getByRole('radio', { name: /Backend portfolio/ }))
  fireEvent.click(within(step1Dialog).getByRole('button', { name: 'Submit profile & continue' }))

  const step2Dialog = await screen.findByRole('dialog', { name: 'Ready for Job Explore' })
  expect(within(step2Dialog).getByText(/Your application details are saved!/)).toBeTruthy()
  expect(within(step2Dialog).getByText('~1h')).toBeTruthy()
  fireEvent.click(within(step2Dialog).getByRole('button', { name: 'Start Job Explore' }))

  await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('/v2/scenario-versions/20/enrollments',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        cvId: '102',
        applicantName: 'Minh Anh',
        applicantEmail: 'minh@example.com',
        applicantPhone: '0901 234 567',
        recruitmentConsentAccepted: true,
      }),
    })))
})

it('returns to the selected detail after successful regular login without enrolling', async () => {
  sessionStorage.setItem('careersim_pending_simulation_path', '/simulations/api-triage')
  let signedIn = false
  apiRequest.mockImplementation((path, options = {}) => {
    if (path === '/v2/auth/providers') return Promise.resolve({ google: false })
    if (path === '/v2/me') return signedIn ? Promise.resolve({ id: '7', displayName: 'Student', role: 'STUDENT' }) : Promise.reject(Object.assign(new Error('Sign in is required.'), { status: 401 }))
    if (path === '/v2/auth/login' && options.method === 'POST') { signedIn = true; return Promise.resolve({ id: '7', displayName: 'Student', role: 'STUDENT' }) }
    return Promise.reject(new Error('Unexpected request'))
  })
  renderAccount()
  fireEvent.change(await screen.findByRole('textbox', { name: 'Email *' }), { target: { value: 'student@example.test' } })
  fireEvent.change(screen.getByLabelText('Password *'), { target: { value: 'test-password' } })
  fireEvent.submit(screen.getByLabelText('Password *').closest('form'))
  expect(await screen.findByText('Returned simulation detail')).toBeTruthy()
  expect(sessionStorage.getItem('careersim_pending_simulation_path')).toBeNull()
  expect(apiRequest.mock.calls.some(([path]) => path.includes('/enrollments'))).toBe(false)
})

it('returns after OAuth success is confirmed by the current-session request', async () => {
  sessionStorage.setItem('careersim_pending_simulation_path', '/simulations/api-triage')
  apiRequest.mockImplementation(path => path === '/v2/auth/providers' ? Promise.resolve({ google: true }) : Promise.resolve({ id: '7', displayName: 'Student', role: 'STUDENT' }))
  renderAccount('/account?oauth=success')
  expect(await screen.findByText('Returned simulation detail')).toBeTruthy()
  expect(sessionStorage.getItem('careersim_pending_simulation_path')).toBeNull()
})

it('clears and ignores an invalid stored destination after authentication', async () => {
  sessionStorage.setItem('careersim_pending_simulation_path', 'https://evil.example/simulations/api-triage')
  apiRequest.mockImplementation(path => path === '/v2/auth/providers' ? Promise.resolve({ google: true }) : Promise.resolve({ id: '7', displayName: 'Student', role: 'STUDENT' }))
  renderAccount('/account?oauth=success')
  expect(await screen.findByText('Student workspace')).toBeTruthy()
  expect(sessionStorage.getItem('careersim_pending_simulation_path')).toBeNull()
  expect(screen.queryByText('Returned simulation detail')).toBeNull()
})

it.each(['en', 'vi'])('shows only the current task references in Resources without changing submission state (%s)', async locale => {
  const tasks = [
    { id: 't1', position: 1, title: 'Create a Proposal for a RESTful Web Service', instructions: 'Prepare your own proposal.', resources: [], definitions: [], translations: {} },
    { id: 't2', position: 2, title: 'Build a Basic RESTful Web Service', instructions: 'Build your own service.', resources: [], definitions: [], translations: {} },
  ]
  const enrollment = {
    id: 'e1', scenarioVersionId: 'old-pinned-version', metadata: { ...published.metadata, title: 'Software Engineering', targetRole: 'Software Engineer', careerTrack: 'Software Engineering', learningObjectives: '', provenance: {} },
    tasks, requiredTasks: 2, finalRequiredTasks: 0, progression: tasks.map(task => ({ taskId: task.id, accessible: true })),
  }
  apiRequest.mockImplementation(path => {
    if (path === '/v2/me') return Promise.resolve({ id: 'student', role: 'STUDENT' })
    if (path === '/v2/enrollments/e1') return Promise.resolve(enrollment)
    if (path.endsWith('/results')) return Promise.resolve({ tasks: [], practicedSkills: [] })
    if (path.endsWith('/submission')) return Promise.resolve({ status: 'DRAFT', revision: 0, items: [] })
    return Promise.reject(new Error('Unexpected request'))
  })
  render(<I18nProvider initialLocale={locale}><MemoryRouter initialEntries={['/simulations/hpe-software-engineering?enrollment=e1']}><Routes><Route path="/simulations/:slug" element={<CoreSimulationPage />} /></Routes></MemoryRouter></I18nProvider>)
  const region = await screen.findByRole('region', { name: locale === 'vi' ? 'Tài nguyên' : 'Resources' })
  const spring = within(region).getByRole('link', { name: locale === 'vi' ? /Tìm hiểu Java Spring Boot/ : /Learn about Java Spring Boot/ })
  expect(spring.getAttribute('href')).toBe('https://www.ibm.com/cloud/learn/java-spring-boot#toc-what-is-ja-WZk7U3ur')
  expect(spring.getAttribute('target')).toBe('_blank')
  expect(spring.getAttribute('rel')).toContain('noreferrer')
  expect(within(region).queryByRole('link', { name: locale === 'vi' ? /Cài đặt Gradle/ : /Gradle Install/ })).toBeNull()
  expect(within(region).queryByRole('link', { name: /Example Answer|Model Answer/ })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: locale === 'vi' ? /2\. Xây dựng dịch vụ web RESTful cơ bản/ : /2\. Build a Basic RESTful Web Service/ }))
  await waitFor(() => expect(within(region).getByRole('link', { name: locale === 'vi' ? /Cài đặt Gradle/ : /Gradle Install/ })).toBeTruthy())
  expect(within(region).queryByRole('link', { name: locale === 'vi' ? /Video giới thiệu HPE GreenLake/ : /HPE Greenlake Video/ })).toBeNull()
  expect(apiRequest.mock.calls.every(([, options]) => !options?.method || options.method === 'GET')).toBe(true)
})

function integrityFixture(researchAllowed, record = () => ({ recorded: true })) {
  const task = { id: '36', position: 1, title: 'Review a work sample',
    instructions: '<p><a href="https://example.test/manual">External guideline</a></p>',
    definitions: [{ id: 'text', name: 'Response', required: true, format: 'TEXT', validationConfig: { maxLength: 300 } }],
    resources: [{ id: 'manual', title: 'Reference document', fileAssetId: '13', releasePolicy: 'TASK_ACCESS' },
      { id: 'external', title: 'External resource', externalUrl: 'https://example.test/guide', releasePolicy: 'TASK_ACCESS' }],
    translations: {},
  }
  const enrollment = { id: '77', metadata: { ...published.metadata, researchAllowed }, tasks: [task],
    requiredTasks: 1, finalRequiredTasks: 0, progression: [{ taskId: task.id, accessible: true }] }
  apiRequest.mockImplementation(async (path, options) => {
    if (path === '/v2/me') return { id: '1', role: 'STUDENT' }
    if (path === '/v2/enrollments/77') return enrollment
    if (path.endsWith('/results')) return { tasks: [], practicedSkills: [] }
    if (path.endsWith('/submission')) return { status: 'DRAFT', revision: 0, items: [] }
    if (path.endsWith('/integrity-events')) return record(JSON.parse(options.body), options)
    throw new Error('Unexpected request ' + path)
  })
}

it('preserves the draft on tab/fullscreen interruption and reuses the event ID after a network failure', async () => {
  localStorage.clear()
  let fullscreen = null
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const root = document.documentElement
  const request = vi.fn(async () => { fullscreen = root })
  Object.defineProperty(root, 'requestFullscreen', { value: request, configurable: true })
  Object.defineProperty(document, 'fullscreenElement', { get: () => fullscreen, configurable: true })
  const record = vi.fn()
    .mockRejectedValueOnce(new Error('Offline')).mockResolvedValue({ recorded: true })
  integrityFixture(false, record)
  const view = renderRoute(<CoreSimulationPage />, '/simulations/api-triage?enrollment=77')
  try {
    const start = await screen.findByRole('dialog', { name: 'Restricted attempt' })
    expect((await screen.findByLabelText('Response *')).matches(':disabled')).toBe(true)
    fireEvent.click(within(start).getByRole('button', { name: 'Enter attempt' }))
    await waitFor(() => expect(screen.getByLabelText('Response *').disabled).toBe(false))
    expect(request).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('link', { name: /External guideline|External resource/ })).toBeNull()
    expect(screen.getByRole('link', { name: /Reference document/ }).hasAttribute('download')).toBe(true)
    fireEvent.change(screen.getByLabelText('Response *'), { target: { value: 'Draft retained through pause' } })
    hidden.mockReturnValue(true)
    fireEvent(document, new Event('visibilitychange'))
    fullscreen = null
    fireEvent(document, new Event('fullscreenchange'))
    const paused = await screen.findByRole('dialog', { name: 'Attempt paused' })
    expect(screen.getByLabelText('Response *').matches(':disabled')).toBe(true)
    expect(screen.getByLabelText('Response *').value).toBe('Draft retained through pause')
    await waitFor(() => expect(record).toHaveBeenCalledTimes(1))
    expect(record.mock.calls[0][0]).toMatchObject({ taskId: '36', kind: 'TAB_HIDDEN' })
    expect(record.mock.calls[0][1].keepalive).toBe(true)
    hidden.mockReturnValue(false)
    fireEvent(document, new Event('visibilitychange'))
    fireEvent.click(within(paused).getByRole('button', { name: 'Resume attempt' }))
    await waitFor(() => expect(screen.getByLabelText('Response *').disabled).toBe(false))
    await waitFor(() => expect(record).toHaveBeenCalledTimes(2))
    expect(record.mock.calls[1][0]).toEqual(record.mock.calls[0][0])
    expect(screen.getByLabelText('Response *').value).toBe('Draft retained through pause')
    await act(async () => {
      fullscreen = null
      fireEvent(document, new Event('fullscreenchange'))
    })
    expect(screen.getByRole('dialog', { name: 'Attempt paused' })).toBeTruthy()
    await waitFor(() => expect(record).toHaveBeenCalledTimes(3))
    expect(record.mock.calls[2][0]).toMatchObject({ taskId: '36', kind: 'FULLSCREEN_EXIT' })
    expect(apiRequest.mock.calls.some(([path, request]) => path.includes('/finalize') || request?.method === 'PUT')).toBe(false)
  } finally {
    view.unmount()
    delete root.requestFullscreen
    delete document.fullscreenElement
    localStorage.clear()
  }
})

it('keeps open research unmonitored and external references clickable', async () => {
  const record = vi.fn()
  integrityFixture(true, record)
  renderRoute(<CoreSimulationPage />, '/simulations/api-triage?enrollment=77')
  expect((await screen.findByLabelText('Response *')).disabled).toBe(false)
  expect(screen.getByRole('link', { name: 'External guideline' })).toBeTruthy()
  expect(screen.getByRole('link', { name: /External resource/ })).toBeTruthy()
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  fireEvent(document, new Event('visibilitychange'))
  expect(screen.queryByRole('dialog', { name: 'Attempt paused' })).toBeNull()
  expect(record).not.toHaveBeenCalled()
})

it('uses tab visibility when fullscreen is unavailable', async () => {
  const record = vi.fn(() => ({ recorded: true }))
  integrityFixture(false, record)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  renderRoute(<CoreSimulationPage />, '/simulations/api-triage?enrollment=77')
  const start = await screen.findByRole('dialog', { name: 'Restricted attempt' })
  expect(within(start).getByText('This device uses tab visibility to pause the attempt.')).toBeTruthy()
  fireEvent.click(within(start).getByRole('button', { name: 'Enter attempt' }))
  expect(screen.getByLabelText('Response *').disabled).toBe(false)
  hidden.mockReturnValue(true)
  fireEvent(document, new Event('visibilitychange'))
  expect(screen.getByRole('dialog', { name: 'Attempt paused' })).toBeTruthy()
  await waitFor(() => expect(record).toHaveBeenCalledTimes(1))
})

it('supports CV_ONLY jobs across C1 card, C2 detail, direct CV submission, and results completion', async () => {
  const cvOnlyCatalogItem = {
    ...published,
    id: '99',
    slug: 'hr-specialist-cv-only',
    scenarioVersionId: '990',
    taskOutline: [],
    metadata: {
      ...published.metadata,
      targetRole: 'HR Specialist',
      experienceMode: 'CV_ONLY',
    },
  }
  apiRequest.mockImplementation(async (path, options) => {
    if (path.startsWith('/v2/scenarios?paged=true')) {
      return { items: [cvOnlyCatalogItem], nextCursor: null }
    }
    if (path.startsWith('/v2/scenarios?industry=IT')) return [cvOnlyCatalogItem]
    if (path === '/v2/scenarios/hr-specialist-cv-only') return cvOnlyCatalogItem
    if (path === '/v2/me') return { id: '7', role: 'STUDENT', displayName: 'Minh Anh', email: 'minh@example.com' }
    if (path === '/v2/me/candidate-profile') return { displayName: 'Minh Anh', details: { phone: '0908887777' } }
    if (path === '/v2/me/cvs') return [{ id: '101', title: 'Default portfolio', defaultCv: true }]
    if (path === '/v2/scenario-versions/990/enrollments') {
      expect(JSON.parse(options.body)).toEqual({
        cvId: '101',
        applicantName: 'Minh Anh',
        applicantEmail: 'minh@example.com',
        applicantPhone: '0908887777',
        recruitmentConsentAccepted: true,
      })
      return { id: '88', tasks: [], status: 'COMPLETED', completionId: '501', metadata: cvOnlyCatalogItem.metadata }
    }
    if (path === '/v2/enrollments/88') return { id: '88', tasks: [], status: 'COMPLETED', completionId: '501', metadata: cvOnlyCatalogItem.metadata }
    if (path === '/v2/enrollments/88/results') return { completion: { id: '501', completedAt: '2026-12-08T10:00:00Z' }, practicedSkills: [], tasks: [] }
    return {}
  })

  // C1 catalog shows CV only badge
  const catalogView = renderRoute(<CoreCatalogPage />, '/simulations')
  expect(await screen.findByText('CV only')).toBeTruthy()
  catalogView.unmount()

  // C2 + Apply + Results
  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/simulations/hr-specialist-cv-only']}>
        <Routes>
          <Route path="/simulations/:slug" element={<CoreSimulationPage />} />
          <Route path="/simulations/:slug/results" element={<><CoreSimulationResultsPage /><LocationProbe /></>} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByRole('heading', { name: 'HR Specialist' })).toBeTruthy()
  expect(screen.queryByRole('tab', { name: /Job Explore/i })).toBeNull()
  expect(screen.queryByRole('button', { name: /Preview Job Explore/i })).toBeNull()
  expect(screen.getAllByText('CV only').length).toBeGreaterThanOrEqual(1)

  fireEvent.click(screen.getAllByRole('button', { name: 'Apply now' })[0])
  const dialog = await screen.findByRole('dialog', { name: 'Application details' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Submit application' }))

  expect(await screen.findByText('/simulations/hr-specialist-cv-only/results?enrollment=88')).toBeTruthy()
  expect(await screen.findByRole('heading', { name: 'CV application submitted!' })).toBeTruthy()
  expect(screen.getByText(/Your CV has been sent to CareerSim Studio for HR Specialist/)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'View submitted work' })).toBeTruthy()
  expect(screen.queryByText('Skills you practiced & demonstrated')).toBeNull()
})

it('renders structured JD formatting, position sidebar, and full public company profile on JobDetailView', async () => {
  const fullJob = {
    ...published,
    id: '55',
    slug: 'backend-api-dev',
    enterpriseId: '5',
    enterpriseName: 'TechNova Corp',
    skills: ['Java 21', 'Spring Boot', 'PostgreSQL'],
    taskOutline: [
      {
        id: '31',
        position: 1,
        title: 'Inspect the incident',
        description: '<p>Review the incident context &amp; identify the affected API.</p>',
        taskType: 'PRACTICAL',
      },
    ],
    metadata: {
      ...published.metadata,
      targetRole: 'Senior Backend Engineer',
      careerTrack: 'Backend Development',
      experienceLevel: 'Senior',
      workMode: 'HYBRID',
      location: 'Ho Chi Minh City',
      salaryMin: 30000000,
      salaryMax: 50000000,
      salaryCurrency: 'VND',
      applicationDeadline: '2026-12-31T23:59:59Z',
      jobDescription: 'Responsibilities:\n- Design scalable Java Spring Boot microservices\n- Tune PostgreSQL queries\n\nRequirements:\n- 3+ years Java experience\n\nBenefits:\n1. Base salary:\n- Competitive pay\n2. Performance bonus:\n- Year-end bonus',
    },
  }
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/scenarios/backend-api-dev') return fullJob
    if (path === '/v2/public/company-profiles/5') {
      return {
        name: 'TechNova Corp',
        about: 'Leading fintech engineering firm.',
        industry: 'FinTech & SaaS',
        location: '123 Le Loi, District 1, HCMC',
        website: 'https://technova.example/careers',
        logo: true,
        cover: false,
        experiences: [{ id: '55', slug: 'backend-api-dev', metadata: {}, media: {} }],
        companySize: '250-500 employees',
      }
    }
    throw new Error('Unexpected path ' + path)
  })

  renderRoute(<CoreSimulationPage />, '/simulations/backend-api-dev')

  expect(await screen.findByRole('heading', { level: 1, name: 'Senior Backend Engineer' })).toBeTruthy()
  expect(screen.getByRole('heading', { level: 3, name: 'Responsibilities' })).toBeTruthy()
  expect(screen.getByRole('heading', { level: 3, name: 'Requirements' })).toBeTruthy()
  expect(screen.getByRole('heading', { level: 3, name: 'Benefits' })).toBeTruthy()
  expect(screen.getByText('Base salary:').closest('li').getAttribute('value')).toBe('1')
  expect(screen.getByText('Performance bonus:').closest('li').getAttribute('value')).toBe('2')
  expect(screen.getByRole('heading', { level: 3, name: 'Tech stack & skills' })).toBeTruthy()
  expect(screen.getByText('Java 21')).toBeTruthy()
  expect(screen.getByText('Spring Boot')).toBeTruthy()
  expect(screen.getByText('Design scalable Java Spring Boot microservices')).toBeTruthy()
  expect(screen.queryByText('Leading fintech engineering firm.')).toBeNull()
  expect((await screen.findAllByText('Verified employer')).length).toBeGreaterThanOrEqual(1)
  expect(screen.getByText('FinTech & SaaS')).toBeTruthy()
  expect(screen.getByText('250-500 employees')).toBeTruthy()
  expect(screen.getByText('123 Le Loi, District 1, HCMC')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'technova.example' }).getAttribute('href')).toBe('https://technova.example/careers')
  expect(screen.getByRole('link', { name: 'View company page' })).toBeTruthy()

  // Switch to Job Explore tab -> shows login & CV requirement reminder
  fireEvent.click(screen.getByRole('tab', { name: /Job Explore/ }))
  expect(screen.getByText('Choose your CV before starting Job Explore')).toBeTruthy()
  expect(screen.getByText(/Sign in and attach or upload your CV/)).toBeTruthy()
})

it('displays No experience required on entry-level cards and scrolls to top on Next page pagination', async () => {
  const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  apiRequest.mockImplementation(path => {
    if (path.includes('paged=true')) {
      return Promise.resolve({
        items: [{
          ...published,
          metadata: { ...published.metadata, experienceLevel: 'Fresher', targetRole: 'Fresher Backend Dev' },
        }],
        nextCursor: 'cursor-page-2',
        totalCount: 25,
      })
    }
    return Promise.resolve([])
  })
  renderRoute(<CoreCatalogPage />)
  expect(await screen.findByText('No experience required')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  expect(scrollSpy).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
  scrollSpy.mockRestore()
})

it('shows View submitted application and Re-apply / Try again for completed job and submits resubmit=true', async () => {
  apiRequest.mockImplementation(async (path, options) => {
    if (path === '/v2/scenarios/api-triage') return published
    if (path === '/v2/enrollments?scenarioVersionId=20&limit=5') {
      return {
        items: [{
          id: '70',
          scenarioVersionId: '20',
          status: 'COMPLETED',
          attemptNumber: 1,
          applicantName: 'Minh Anh',
          applicantEmail: 'minh@example.com',
          applicantPhone: '0901 234 567',
        }],
      }
    }
    if (path === '/v2/me/saved-scenarios') return []
    if (path === '/v2/me') return { id: '7', role: 'STUDENT', displayName: 'Minh Anh', email: 'minh@example.com' }
    if (path === '/v2/me/candidate-profile') return { displayName: 'Minh Anh', details: { phone: '0901 234 567' } }
    if (path === '/v2/me/cvs') return [{ id: '101', title: 'Default portfolio', defaultCv: true }]
    if (path === '/v2/scenario-versions/20/enrollments' && options?.method === 'POST') {
      expect(JSON.parse(options.body)).toMatchObject({
        cvId: '101',
        applicantPhone: '0901 234 567',
        recruitmentConsentAccepted: true,
        resubmit: true,
      })
      return { id: '71', tasks: [], metadata: published.metadata, attemptNumber: 2 }
    }
    if (path === '/v2/enrollments/71') return { id: '71', tasks: [], metadata: published.metadata }
    if (path === '/v2/enrollments/71/results') return {}
    return []
  })

  const { Outlet } = await import('react-router-dom')
  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/simulations/api-triage']}>
        <Routes>
          <Route element={<Outlet context={{ role: 'STUDENT' }} />}>
            <Route path="/simulations/:slug" element={<CoreSimulationPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findAllByRole('button', { name: 'View submitted application' })).toBeTruthy()
  const reapplyButtons = await screen.findAllByRole('button', { name: 'Re-apply / Try again' })
  fireEvent.click(reapplyButtons[0])

  const modal = await screen.findByRole('dialog', { name: 'Application details' })
  expect(within(modal).getByText('Re-applying for this position')).toBeTruthy()
  fireEvent.click(within(modal).getByRole('button', { name: 'Submit profile & continue' }))
  const ready = await screen.findByRole('dialog', { name: 'Ready for Job Explore' })
  fireEvent.click(within(ready).getByRole('button', { name: 'Start Job Explore' }))

  await waitFor(() =>
    expect(apiRequest).toHaveBeenCalledWith(
      '/v2/scenario-versions/20/enrollments',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"resubmit":true'),
      }),
    ),
  )
})
