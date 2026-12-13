// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../shared/api/httpClient.js'
import StudentAgentChat from './StudentAgentChat.jsx'
import ApplicantMemoryDialog from './ApplicantMemoryDialog.jsx'
import AdminVoiceCheck from '../admin/agents/AdminVoiceCheck.jsx'
import { ModelConnectionDialog } from '../admin/agents/AgentModelControls.jsx'
import AgentPreview from '../admin/agents/AgentPreview.jsx'
import { jobiConfiguration, validateConfiguration } from '../admin/agents/agentConfiguration.js'

vi.mock('../../shared/api/httpClient.js', () => ({
  apiRequest: vi.fn(),
  API_BASE_URL: '/api',
  ApiError: class ApiError extends Error {
    constructor(msg, extra = {}) { super(msg); Object.assign(this, extra) }
  },
  refreshCsrf: vi.fn().mockResolvedValue('csrf-test-token'),
  getAccountGeneration: () => 0,
  invalidateAccount: vi.fn(),
  subscribeAccount: () => () => {},
}))

vi.mock('./studentAgentApi.js', () => ({
  sessionPath: id => `/v2/agent-sessions/${id}`,
  runPath: id => `/v2/agent-executions/${id}`,
  streamExecution: vi.fn(),
}))

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  window.scrollTo = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  delete window.speechSynthesis
  delete window.SpeechSynthesisUtterance
})

it('opens unified Jobi Memory from chat header, renders non-PII synced profile signals, and saves or dismisses memorySuggestions', async () => {
  const putPayloads = []
  apiRequest.mockImplementation(async (path, options = {}) => {
    if (path === '/v2/agent-sessions?agentId=jobi&limit=100') return [{ id: 's1', title: 'Explore', configurationVersion: 2 }]
    if (path === '/v2/agent-sessions/s1') return { id: 's1', agentName: 'Jobi', title: 'Explore', configurationVersion: 2 }
    if (path === '/v2/agent-sessions/s1/tts/config') return { mode: 'DISABLED', voice: '' }
    if (path === '/v2/agent-sessions/s1/interactions') {
      return [{
        id: 'm1',
        actorType: 'ASSISTANT',
        content: {
          text: 'I found Backend Intern roles in Ho Chi Minh City.',
          memorySuggestions: [
            { field: 'preferredLocation', value: 'Ho Chi Minh City', reason: 'Mentioned city preference' },
            { field: 'preferredRole', value: 'Java Backend Intern', reason: 'Target role in question' },
          ],
        },
      }]
    }
    if (path === '/v2/me/candidate-profile') {
      return {
        displayName: 'Minh Nguyen',
        education: { major: 'Software Engineering', revision: 1 },
        details: {
          skills: ['Java', 'Docker'],
          location: 'HCMC',
          contactEmail: 'secret-private@example.com',
          phone: '0909123456',
          revision: 2,
        },
      }
    }
    if (path === '/v2/agents/jobi/memory') {
      if (options.method === 'PUT') {
        putPayloads.push({ headers: options.headers, body: JSON.parse(options.body) })
        return { enabled: true, goal: 'Land Backend Intern', preferredRole: '', preferredLocation: 'Ho Chi Minh City', revision: 4 }
      }
      return { enabled: false, goal: 'Land Backend Intern', preferredRole: '', preferredLocation: '', revision: 3 }
    }
    throw new Error(`Unexpected path ${path}`)
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <StudentAgentChat owner="7" agent={{ id: 'jobi', name: 'Jobi' }} id="s1" onSessionChange={() => {}} />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('I found Backend Intern roles in Ho Chi Minh City.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Read response aloud' })).toBeNull()

  // Save first memory suggestion chip & dismiss second
  const saveButtons = screen.getAllByRole('button', { name: 'Save to Jobi memory' })
  fireEvent.click(saveButtons[0])
  await screen.findByText('Saved')
  expect(putPayloads[0]).toEqual({
    headers: { 'Content-Type': 'application/json', 'If-Match': '3' },
    body: { revision: 3, enabled: true, goal: 'Land Backend Intern', preferredRole: '', preferredLocation: 'Ho Chi Minh City' },
  })

  const dismissButtons = screen.getAllByRole('button', { name: 'Dismiss preference suggestion' })
  fireEvent.click(dismissButtons[0])
  expect(screen.queryByText(/Java Backend Intern/)).toBeNull()

  // Open Memory dialog from chat header & verify synced profile signals without private contact info
  fireEvent.click(screen.getByRole('button', { name: 'Memory' }))
  const dialog = await screen.findByRole('dialog', { name: 'Agent memory' })
  expect(await within(dialog).findByText('Synced from your Profile')).toBeTruthy()
  expect(within(dialog).getByText('Software Engineering')).toBeTruthy()
  expect(within(dialog).getByText('Java')).toBeTruthy()
  expect(within(dialog).queryByText('secret-private@example.com')).toBeNull()
  expect(within(dialog).queryByText('0909123456')).toBeNull()
})

it('renders standalone ApplicantMemoryDialog via /v2/agents fallback without leaking contact details', async () => {
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/agents') return [{ id: 'jobi', name: 'Jobi' }]
    if (path === '/v2/agents/jobi/memory') return { enabled: true, goal: 'QA', preferredRole: 'QA Engineer', preferredLocation: 'Remote', revision: 1 }
    if (path === '/v2/me/candidate-profile') return { education: { major: 'IT' }, details: { skills: ['Playwright'], contactEmail: 'hidden@example.com' } }
    throw new Error(`Unexpected path ${path}`)
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <ApplicantMemoryDialog onClose={() => {}} />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Synced from your Profile')).toBeTruthy()
  expect(screen.getByText('Playwright')).toBeTruthy()
  expect(screen.queryByText('hidden@example.com')).toBeNull()
})

it('speaks assistant messages via Browser SpeechSynthesis when TTS mode is BROWSER and fetches audio blob when OPENAI', async () => {
  const speakSpy = vi.fn()
  const cancelSpy = vi.fn()
  window.speechSynthesis = {
    speak: speakSpy,
    cancel: cancelSpy,
    getVoices: () => [{ lang: 'vi-VN', name: 'Vietnamese' }],
  }
  window.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text
      this.lang = ''
    }
  }

  let ttsMode = 'BROWSER'
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/agent-sessions?agentId=jobi&limit=100') return [{ id: 's1', title: 'Chat', configurationVersion: 1 }]
    if (path === '/v2/agent-sessions/s1') return { id: 's1', agentName: 'Jobi', title: 'Chat', configurationVersion: 1 }
    if (path === '/v2/agent-sessions/s1/tts/config') return { mode: ttsMode, voice: 'alloy' }
    if (path === '/v2/agent-sessions/s1/interactions') {
      return [{ id: 'a1', actorType: 'ASSISTANT', content: { text: '**Xin chào** từ Jobi!' } }]
    }
    throw new Error(`Unexpected path ${path}`)
  })

  const { unmount } = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <StudentAgentChat owner="7" agent={{ id: 'jobi', name: 'Jobi' }} id="s1" onSessionChange={() => {}} />
      </MemoryRouter>
    </I18nProvider>,
  )

  const listenButton = await screen.findByRole('button', { name: 'Read response aloud' })
  fireEvent.click(listenButton)
  expect(speakSpy).toHaveBeenCalledTimes(1)
  expect(speakSpy.mock.calls[0][0].text).toBe('Xin chào từ Jobi!')
  expect(speakSpy.mock.calls[0][0].lang).toBe('vi-VN')

  const stopButton = await screen.findByRole('button', { name: 'Stop reading response' })
  fireEvent.click(stopButton)
  expect(cancelSpy).toHaveBeenCalled()
  unmount()

  // Verify OPENAI mode truncates speech >1200 chars, calls /v2/agent-sessions/s1/tts binary fetch, and plays object URL cleanly
  ttsMode = 'OPENAI'
  const longText = `${'Java Backend Intern '.repeat(70)}end.`
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/agent-sessions?agentId=jobi&limit=100') return [{ id: 's1', title: 'Chat', configurationVersion: 1 }]
    if (path === '/v2/agent-sessions/s1') return { id: 's1', agentName: 'Jobi', title: 'Chat', configurationVersion: 1 }
    if (path === '/v2/agent-sessions/s1/tts/config') return { mode: ttsMode, voice: 'alloy', available: true }
    if (path === '/v2/agent-sessions/s1/interactions') {
      return [{ id: 'a1', actorType: 'ASSISTANT', content: { text: longText } }]
    }
    throw new Error(`Unexpected path ${path}`)
  })
  const createObjectUrl = vi.fn(() => 'blob:tts-audio')
  const revokeObjectUrl = vi.fn()
  vi.stubGlobal('URL', { createObjectURL: createObjectUrl, revokeObjectURL: revokeObjectUrl })
  const audioPlay = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('Audio', class {
    constructor(src) { this.src = src }
    play() { return audioPlay(this.src) }
    pause() {}
  })
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    headers: new Headers({ 'content-type': 'audio/mpeg' }),
    blob: async () => new Blob(['fake-mp3'], { type: 'audio/mpeg' }),
  })

  const { unmount: unmountOpenAi } = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <StudentAgentChat owner="7" agent={{ id: 'jobi', name: 'Jobi' }} id="s1" onSessionChange={() => {}} />
      </MemoryRouter>
    </I18nProvider>,
  )

  const openAiListen = await screen.findByRole('button', { name: 'Read response aloud' })
  fireEvent.click(openAiListen)
  await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  expect(fetchMock.mock.calls[0][0]).toBe('/api/v2/agent-sessions/s1/tts')
  const spokenPayload = JSON.parse(fetchMock.mock.calls[0][1].body)
  expect(spokenPayload.text.length).toBeLessThanOrEqual(1200)
  await waitFor(() => expect(audioPlay).toHaveBeenCalledWith('blob:tts-audio'))
  unmountOpenAi()

  // Verify OPENAI mode with available: false falls back cleanly to browser TTS without calling /tts
  apiRequest.mockImplementation(async path => {
    if (path === '/v2/agent-sessions?agentId=jobi&limit=100') return [{ id: 's1', title: 'Chat', configurationVersion: 1 }]
    if (path === '/v2/agent-sessions/s1') return { id: 's1', agentName: 'Jobi', title: 'Chat', configurationVersion: 1 }
    if (path === '/v2/agent-sessions/s1/tts/config') return { mode: 'OPENAI', voice: 'alloy', available: false }
    if (path === '/v2/agent-sessions/s1/interactions') {
      return [{ id: 'a1', actorType: 'ASSISTANT', content: { text: 'Fallback browser check' } }]
    }
    throw new Error(`Unexpected path ${path}`)
  })
  speakSpy.mockClear()
  fetchMock.mockClear()

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <StudentAgentChat owner="7" agent={{ id: 'jobi', name: 'Jobi' }} id="s1" onSessionChange={() => {}} />
      </MemoryRouter>
    </I18nProvider>,
  )

  fireEvent.click(await screen.findByRole('button', { name: 'Read response aloud' }))
  expect(fetchMock).not.toHaveBeenCalled()
  expect(speakSpy).toHaveBeenCalledTimes(1)
})

it('supports reusing saved managed provider API keys, Groq chat option, and cross-provider fallbacks in ModelConnectionDialog and validateConfiguration', async () => {
  const managedGeminiKey = 'gemini/managed-11111111-1111-1111-1111-111111111111'
  const managedOpenAiKey = 'openai/managed-22222222-2222-2222-2222-222222222222'
  const models = [
    { key: 'gemini/gemini-3.5-flash-lite', provider: 'gemini', model: 'gemini-3.5-flash-lite', available: true, managed: false },
    { key: managedGeminiKey, provider: 'gemini', model: 'gemini-2.5-flash', available: true, managed: true },
    { key: managedOpenAiKey, provider: 'openai', model: 'gpt-4o-mini', available: true, managed: true },
  ]
  const options = {
    models,
    tools: ['kb.search', 'assessment.lookup', 'simulation.explore', 'simulation.myEvidence', 'profile.me', 'jobs.recommend'].map(code => ({ code })),
    promptTemplateRef: 'tpl@1',
    defaultToolPolicy: { enabled: [], maxRounds: 2, maxToolCalls: 8, topK: 5, timeoutSeconds: 30 },
    defaultMemoryPolicy: { enabled: false },
    defaultOutputPolicy: { schemaVersion: 1, grounding: 'GENERAL_ALLOWED', maxCharacters: 4000 },
  }

  // jobiConfiguration auto-enables up to 5 Jobi tools including profile.me and jobs.recommend
  const jobiDraft = jobiConfiguration(options, { name: 'Jobi', purpose: 'Guide' })
  expect(jobiDraft.toolPolicy.enabled).toContain('profile.me')
  expect(jobiDraft.toolPolicy.enabled).toContain('jobs.recommend')

  // Cross-provider fallback passes validateConfiguration without provider-lock error
  jobiDraft.experienceConfig.fallbackModelKeys = [managedOpenAiKey]
  jobiDraft.toolPolicy.enabled = options.tools.map(t => t.code)
  expect(validateConfiguration(jobiDraft, options, [])).toEqual({})

  const onSaved = vi.fn()
  apiRequest.mockResolvedValue({ key: 'gemini/managed-33333333-3333-3333-3333-333333333333', provider: 'gemini', model: 'gemini-2.5-pro', available: true, managed: true })

  render(
    <I18nProvider initialLocale="en">
      <ModelConnectionDialog initialProvider="gemini" existingModels={models} onClose={() => {}} onSaved={onSaved} />
    </I18nProvider>,
  )

  expect(screen.getByRole('option', { name: 'Groq' })).toBeTruthy()
  fireEvent.change(screen.getByLabelText(/Model ID/), { target: { value: 'gemini-2.5-pro' } })
  fireEvent.click(screen.getByLabelText('Reuse saved provider API key'))

  // Ensure non-managed Server key ('gemini-3.5-flash-lite') is excluded from reuse dropdown
  const reuseSelect = screen.getByLabelText(/Reuse key from connection/)
  expect(within(reuseSelect).queryByText(/gemini-3.5-flash-lite/)).toBeNull()
  expect(within(reuseSelect).getByText(/gemini-2.5-flash/)).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(onSaved).toHaveBeenCalled())
  const [, req] = apiRequest.mock.calls[0]
  expect(JSON.parse(req.body)).toEqual({
    provider: 'gemini',
    model: 'gemini-2.5-pro',
    reuseKeyFromModelKey: managedGeminiKey,
  })
})

it('renders Admin Voice STT & TTS sections, hydrates reuseVoiceKey accurately, handles failed test cleanly, and updates TTS settings', async () => {
  const putTtsBodies = []
  apiRequest.mockImplementation(async (path, options = {}) => {
    if (path.startsWith('/v2/admin/jobi-voice/connection')) {
      return { activeProvider: 'groq', provider: 'groq', model: 'whisper-large-v3-turbo', stored: true }
    }
    if (path === '/v2/admin/jobi-voice/tts') {
      if (options.method === 'PUT') {
        const body = JSON.parse(options.body)
        putTtsBodies.push(body)
        return { ...body, stored: true, canReuseOpenAiKey: true }
      }
      return { mode: 'BROWSER', model: 'gpt-4o-mini-tts', voice: 'alloy', stored: false, reuseVoiceKey: false, canReuseOpenAiKey: true }
    }
    throw new Error(`Unexpected path ${path}`)
  })

  render(
    <I18nProvider initialLocale="en">
      <AdminVoiceCheck />
    </I18nProvider>,
  )

  expect(await screen.findByRole('heading', { name: 'Speech to text' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Text to speech (Read Replies Aloud)' })).toBeTruthy()

  fireEvent.change(screen.getByLabelText('Speech output mode'), { target: { value: 'OPENAI' } })
  fireEvent.change(screen.getByLabelText('Voice profile'), { target: { value: 'nova' } })
  const reuseCheckbox = screen.getByLabelText('Reuse saved OpenAI API key from model pool')
  expect(reuseCheckbox.checked).toBe(false)
  fireEvent.click(reuseCheckbox)
  expect(reuseCheckbox.checked).toBe(true)

  // Verify failed /tts/test never displays success banner alongside error
  const fetchFail = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
    ok: false,
    status: 429,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => ({ message: 'Rate limited' }),
  })
  fireEvent.click(screen.getByRole('button', { name: 'Test TTS playback' }))
  expect(await screen.findByText('Daily AI usage quota reached. Try again later.')).toBeTruthy()
  expect(screen.queryByText('Text-to-speech playback succeeded.')).toBeNull()
  fetchFail.mockRestore()

  fireEvent.click(screen.getByRole('button', { name: 'Save TTS settings' }))
  expect(await screen.findByText('Text-to-speech settings saved.')).toBeTruthy()
  expect(putTtsBodies[0]).toEqual({
    mode: 'OPENAI',
    model: 'gpt-4o-mini-tts',
    voice: 'nova',
    apiKey: '',
    reuseVoiceKey: true,
  })
})

it('sends simulateStudent sandbox flag and triggers 1-click Save & apply to preview in AgentPreview', async () => {
  const messageBodies = []
  const onRequestSave = vi.fn()
  apiRequest.mockImplementation(async (path, options = {}) => {
    if (path.includes('/preview-conversations?')) return { items: [{ id: 'c1', updatedAt: '2026-12-01T10:00:00Z' }], nextOffset: null }
    if (path === '/v2/admin/agents/a1/preview-conversations/c1?limit=50') {
      return {
        agentName: 'Jobi',
        greeting: 'Hi',
        configurationVersion: 3,
        canSend: true,
        turns: [],
        conversation: { id: 'c1', configurationId: 'cfg-3', revision: 1 },
      }
    }
    if (path === '/v2/admin/agents/a1/preview-conversations/c1/messages') {
      messageBodies.push(JSON.parse(options.body))
      return { id: 'exec-1', status: 'SUCCEEDED', inputSnapshot: { query: 'Test query' }, output: { text: 'Sandbox reply' } }
    }
    throw new Error(`Unexpected path ${path}`)
  })

  render(
    <I18nProvider initialLocale="en">
      <AgentPreview
        owner="5"
        agent={{ id: 'a1', name: 'Jobi', status: 'DRAFT' }}
        selected={{ id: 'cfg-3', versionNumber: 3 }}
        hasEdits
        onRequestSave={onRequestSave}
      />
    </I18nProvider>,
  )

  fireEvent.click(await screen.findByRole('button', { name: 'Save & apply to preview' }))
  expect(onRequestSave).toHaveBeenCalledTimes(1)

  const sandboxToggle = screen.getByLabelText('Test as Demo Candidate (Sandbox)')
  expect(sandboxToggle.checked).toBe(false)
  fireEvent.click(sandboxToggle)
  expect(sandboxToggle.checked).toBe(true)

  fireEvent.change(screen.getByPlaceholderText('Message to Agent'), { target: { value: 'Recommend jobs for me' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))

  await waitFor(() => expect(messageBodies).toHaveLength(1))
  expect(messageBodies[0].query).toBe('Recommend jobs for me')
  expect(messageBodies[0].simulateStudent).toBe(true)
})
