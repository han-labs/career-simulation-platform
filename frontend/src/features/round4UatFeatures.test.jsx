// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import I18nProvider from '../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../shared/api/httpClient.js'
import JobiMascot from './agents/JobiMascot.jsx'
import StudentAgentLauncher from './agents/StudentAgentLauncher.jsx'
import CoreDashboardPage from './guidance/pages/CoreDashboardPage.jsx'
import CandidateProfilePage from './profiles/CandidateProfilePage.jsx'
import { agentTools, jobiConfiguration } from './admin/agents/agentConfiguration.js'
import AgentConfigurationForm from './admin/agents/AgentConfigurationForm.jsx'
import UsageTrend from './admin/usage/UsageTrend.jsx'
import { validateCustomRange } from './admin/usage/usageDashboard.js'

vi.mock('../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
  getAccountGeneration: () => 0,
  invalidateAccount: vi.fn(),
}))

vi.mock('./agents/studentAgentApi.js', () => ({
  sessionPath: id => `/v2/agent-sessions/${id}`,
  runPath: id => `/v2/agent-executions/${id}`,
  streamExecution: vi.fn(),
}))

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(cleanup)

it('WS1: renders compact "Submitted work" action and moves status badge onto metadata line in My Activity', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/guidance/dashboard') {
      return {
        enrollments: [
          {
            id: '88',
            scenarioId: '12',
            scenarioSlug: 'backend-api',
            metadata: { title: 'Very Long Backend API Microservices Engineer Simulation Title' },
            companyName: 'VNG Cloud',
            status: 'COMPLETED',
            requiredTasks: 3,
            finalRequiredTasks: 3,
            updatedAt: '2026-12-20T09:00:00Z',
          },
        ],
        assessments: [],
        completions: [],
        participation: [],
        legacyEvaluations: [],
        activePlan: null,
      }
    }
    if (path === '/v2/me/applications') return { items: [], nextBefore: null }
    return {}
  })

  const { container } = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <CoreDashboardPage embedded />
      </MemoryRouter>
    </I18nProvider>,
  )

  const submitBtn = await screen.findByRole('button', { name: 'Submitted work' })
  expect(submitBtn.className).toContain('activity-view-work-btn')
  expect(screen.queryByRole('button', { name: 'View submitted work' })).toBeNull()

  const headingRow = container.querySelector('.activity-item-heading')
  const metaRow = container.querySelector('.activity-experience-meta')
  expect(headingRow.querySelector('.profile-status')).toBeNull()
  expect(metaRow.querySelector('.profile-status').textContent).toBe('Completed')
  expect(metaRow.textContent).toContain('3/3 tasks')
})

it('WS2 & WS3: supports vertically scrollable recommendations under Profile Overview, slim skill pills, and centered Bell badge CSS', async () => {
  const recoCss = readFileSync('src/features/simulations/components/recommendations.css', 'utf8')
  expect(recoCss).toMatch(/\.reco-section--compact-vertical \.reco-grid\s*\{[^}]*max-height:\s*320px/s)
  expect(recoCss).toMatch(/\.reco-section--compact-vertical \.reco-grid\s*\{[^}]*overflow-y:\s*auto/s)

  const profilesCss = readFileSync('src/features/profiles/profiles.css', 'utf8')
  expect(profilesCss).toMatch(/\.profile-tags li\s*\{[^}]*padding:\s*4px 10px;\s*[^}]*font-size:\s*0\.8rem/s)

  const bellCss = readFileSync('src/shared/layout/NotificationBell.css', 'utf8')
  expect(bellCss).toContain('min-width: 19px;')
  expect(bellCss).toContain('height: 19px;')
  expect(bellCss).toContain('justify-content: center;')
  expect(bellCss).toContain('font-variant-numeric: tabular-nums;')

  apiRequest.mockImplementation(async path => {
    if (path === '/v2/me/candidate-profile') {
      return {
        displayName: 'Lan Nguyen',
        details: { headline: 'Backend learner', about: 'Hi', skills: ['Java', 'Docker'], projects: [], extraSections: [], publicKey: '' },
        education: {},
        cvs: [],
      }
    }
    if (path.startsWith('/v2/me/recommendations')) {
      return {
        coldStart: false,
        provenance: 'DETERMINISTIC',
        items: Array.from({ length: 4 }, (_, i) => ({
          scenarioId: 10 + i,
          slug: `job-${i}`,
          title: `IT Role ${i + 1}`,
          enterpriseName: 'Corp',
          matchScore: 85 - i,
          fitTier: 'STRONG',
          matchedSkills: ['Java'],
          missingSkills: [],
          reasons: ['Strong skill fit'],
        })),
      }
    }
    return {}
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<Outlet context={{ role: 'STUDENT' }} />}>
            <Route index element={<CandidateProfilePage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('IT Role 4')).toBeTruthy()
  expect(apiRequest).toHaveBeenCalledWith('/v2/me/recommendations?limit=6&refreshAi=false')
})

it('WS4: renders unique JobiMascot SVGs in launcher, chat header, greeting, and bubbles with sharp CSS + smooth transition', async () => {
  const { container } = render(
    <div>
      <JobiMascot size={30} variant="launcher" decorative />
      <JobiMascot size={20} variant="badge" decorative />
    </div>,
  )
  const svgs = container.querySelectorAll('svg.jobi-mascot')
  expect(svgs).toHaveLength(2)
  const gradIds = [...svgs].map(svg => svg.querySelector('linearGradient')?.id)
  expect(new Set(gradIds).size).toBe(2)

  apiRequest.mockImplementation(async path => {
    if (path === '/v2/agents') return [{ id: 'jobi-1', name: 'Jobi', runtimeAvailable: true }]
    if (path.startsWith('/v2/agent-sessions?')) return [{ id: 's1', title: 'New conversation', configurationVersion: 2 }]
    if (path === '/v2/agent-sessions/s1') return { id: 's1', agentName: 'Jobi', title: 'New conversation', configurationVersion: 2 }
    if (path === '/v2/agent-sessions/s1/interactions') return [{ id: 'a1', actorType: 'ASSISTANT', content: { text: 'Hello from Jobi!' } }]
    return {}
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <StudentAgentLauncher
          account={{ id: 'u1' }}
          request={{ open: true, activated: true, agentId: 'jobi-1', sessionId: 's1' }}
          onOpen={() => {}}
          onClose={() => {}}
          onSessionChange={() => {}}
        />
      </MemoryRouter>
    </I18nProvider>,
  )

  const headerMascot = await screen.findByText('Jobi', { selector: 'h2' })
  expect(headerMascot.closest('.student-chat-header').querySelector('svg.jobi-mascot')).toBeTruthy()
  expect(await screen.findByText('Hello from Jobi!')).toBeTruthy()
  const bubbleSpeaker = document.querySelector('.student-chat-speaker--agent')
  expect(bubbleSpeaker.querySelector('svg.jobi-mascot')).toBeTruthy()
  const launcherBtn = screen.getByRole('button', { name: 'Career Agent' })
  expect(launcherBtn.querySelector('svg.jobi-mascot')).toBeTruthy()
  fireEvent.click(launcherBtn)

  const chatCss = readFileSync('src/features/agents/studentAgent.css', 'utf8')
  expect(chatCss).toContain('#0d2444')
  expect(chatCss).toContain('#005b99')
  expect(chatCss).toContain('prefers-reduced-motion:reduce')
})

it('WS5: exposes all 6 agent tools in 2-col grid and configures Jobi with maxToolCalls=6 + warm instructions', () => {
  expect(agentTools.map(([code]) => code)).toEqual([
    'kb.search',
    'assessment.lookup',
    'simulation.explore',
    'simulation.myEvidence',
    'profile.me',
    'jobs.recommend',
  ])

  const options = {
    models: [{ key: 'gemini/flash', provider: 'gemini', model: 'flash', available: true }],
    tools: agentTools.map(([code]) => ({ code })),
    promptTemplateRef: 'ref@1',
    defaultToolPolicy: { enabled: [], maxRounds: 2, maxToolCalls: 2, topK: 5, timeoutSeconds: 30 },
    defaultMemoryPolicy: { enabled: false },
    defaultOutputPolicy: { schemaVersion: 1, grounding: 'GENERAL_ALLOWED', maxCharacters: 4000 },
  }

  const jobi = jobiConfiguration(options, { name: 'Jobi', purpose: 'Guide' })
  expect(jobi.toolPolicy.maxToolCalls).toBe(6)
  expect(jobi.toolPolicy.enabled).toContain('profile.me')
  expect(jobi.toolPolicy.enabled).toContain('jobs.recommend')
  expect(jobi.promptTemplate).toContain('warm, encouraging')
  expect(jobi.promptTemplate).not.toContain('without greetings or repeated introductions')

  const { container } = render(
    <I18nProvider initialLocale="en">
      <AgentConfigurationForm
        area="integrations"
        active
        draft={jobi}
        edit={() => {}}
        options={options}
        bases={[]}
        busy={false}
        archived={false}
        errors={{}}
        identity={null}
      />
    </I18nProvider>,
  )

  const grid = container.querySelector('.agent-tools-grid')
  expect(grid).toBeTruthy()
  expect(within(grid).getAllByRole('checkbox')).toHaveLength(6)
})

it('WS6: supports hour/month UsageTrend buckets and validates max 3660d custom date range', () => {
  expect(validateCustomRange('2026-01-01', '2026-01-10')).toBe('')
  expect(validateCustomRange('2015-01-01', '2026-12-31')).toBe('Custom date range cannot exceed 3660 days.')

  const { rerender } = render(
    <I18nProvider initialLocale="en">
      <UsageTrend
        unit="hour"
        data={[{ startedAt: '2026-12-20T09:00:00Z', requests: 4, succeeded: 3, refused: 1, failed: 0, cancelled: 0, pending: 0 }]}
      />
    </I18nProvider>,
  )
  expect(screen.getByText(/Hourly buckets, UTC/)).toBeTruthy()

  rerender(
    <I18nProvider initialLocale="en">
      <UsageTrend
        unit="month"
        data={[{ startedAt: '2026-12-01T00:00:00Z', requests: 10, succeeded: 8, refused: 1, failed: 1, cancelled: 0, pending: 0 }]}
      />
    </I18nProvider>,
  )
  expect(screen.getByText(/Monthly buckets, UTC/)).toBeTruthy()
})
