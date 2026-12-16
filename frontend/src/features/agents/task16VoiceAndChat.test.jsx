// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import I18nProvider from '../../shared/i18n/I18nProvider.jsx'
import { apiRequest } from '../../shared/api/httpClient.js'
import StudentAgentChat from './StudentAgentChat.jsx'
import AdminVoiceCheck from '../admin/agents/AdminVoiceCheck.jsx'
import AdminVoiceTtsCard from '../admin/agents/AdminVoiceTtsCard.jsx'
import AgentPreview from '../admin/agents/AgentPreview.jsx'
import { buildVoiceAudioBlob } from './jobiVoiceApi.js'
import { createTtsController } from './ttsPlayer.js'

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

function installMockMediaRecorder() {
  const instances = []
  const tracks = [{ stop: vi.fn() }]
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => tracks }),
    },
  })
  globalThis.MediaRecorder = class MockMediaRecorder {
    static isTypeSupported = vi.fn(type => type.startsWith('audio/webm'))
    constructor(stream, options = {}) {
      this.stream = stream
      this.mimeType = options.mimeType || 'video/webm'
      this.state = 'inactive'
      this.ondataavailable = null
      this.onstop = null
      this.onerror = null
      this.start = vi.fn(() => {
        this.state = 'recording'
      })
      this.stop = vi.fn(() => {
        this.state = 'inactive'
        this.ondataavailable?.({ data: new Blob(['fake-audio-bytes'], { type: this.mimeType }) })
        this.onstop?.()
      })
      instances.push(this)
    }
  }
  return { instances, tracks }
}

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

it('renders safe markdown, fixed green plan confirmation banner, and outdated Jobi chat banner with Start new chat', async () => {
  let createdCount = 0
  apiRequest.mockImplementation(async (path, options = {}) => {
    if (path === '/v2/agent-sessions?agentId=a1&limit=100') {
      return [{ id: 's1', title: 'Explore', configurationVersion: 1 }]
    }
    if (path === '/v2/agent-sessions/s1') {
      return {
        id: 's1',
        agentName: 'Jobi',
        title: 'Explore',
        configurationVersion: 1,
        newerConfigAvailable: true,
        latestPublishedVersion: 3,
      }
    }
    if (path === '/v2/agent-sessions/s1/voice') return { available: false }
    if (path === '/v2/agent-sessions/s1/tts/config') return { mode: 'DISABLED' }
    if (path === '/v2/agent-sessions/s1/interactions') {
      return [{
        id: 'm1',
        actorType: 'ASSISTANT',
        content: {
          text: '**Action Plan**\n- Review `PostgreSQL`\n<script>alert(1)</script>',
        },
      }]
    }
    if (path === '/v2/agent-sessions/s1/plan-suggestions') {
      return {
        id: 'run-p1',
        status: 'SUCCEEDED',
        taskType: 'PLAN_SUGGESTION',
        planContentHash: 'h1',
        output: { text: 'Suggested draft.', planSuggestion: { title: 'Backend Roadmap', steps: ['Practice idempotency'] } },
      }
    }
    if (path === '/v2/agent-executions/run-p1') {
      return {
        id: 'run-p1',
        status: 'SUCCEEDED',
        taskType: 'PLAN_SUGGESTION',
        planContentHash: 'h1',
        output: { text: 'Suggested draft.', planSuggestion: { title: 'Backend Roadmap', steps: ['Practice idempotency'] } },
      }
    }
    if (path === '/v2/guidance/dashboard') return { activePlan: { id: 'p0', revision: 2 } }
    if (path === '/v2/exploration-plans/confirm-suggestion') return { id: 'p1' }
    if (path === '/v2/agents/a1/sessions' && options.method === 'POST') {
      createdCount += 1
      return { id: 's2', agentName: 'Jobi', title: 'New conversation', configurationVersion: 3, newerConfigAvailable: false }
    }
    if (path === '/v2/agent-sessions/s2') {
      return { id: 's2', agentName: 'Jobi', title: 'New conversation', configurationVersion: 3, newerConfigAvailable: false }
    }
    if (path === '/v2/agent-sessions/s2/interactions') return []
    if (path === '/v2/agent-sessions/s2/voice') return { available: false }
    if (path === '/v2/agent-sessions/s2/tts/config') return { mode: 'DISABLED' }
    throw new Error(`Unexpected request ${path}`)
  })

  const onSessionChange = vi.fn()
  const view = render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <StudentAgentChat owner="7" agent={{ id: 'a1', name: 'Jobi' }} id="s1" onSessionChange={onSessionChange} />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(await screen.findByText('Action Plan')).toBeTruthy()
  expect(screen.getByText('PostgreSQL').tagName).toBe('CODE')
  expect(screen.getByText('<script>alert(1)</script>')).toBeTruthy()
  expect(document.querySelector('script')).toBeNull()

  // Fixed green success notice on plan confirm instead of error box
  fireEvent.click(screen.getByRole('button', { name: 'Suggest draft plan' }))
  await screen.findByText('Backend Roadmap')
  fireEvent.click(screen.getByRole('button', { name: 'Confirm and save this plan' }))
  const confirmed = await screen.findByText('Exploration plan confirmed. View it on your dashboard.')
  expect(confirmed.closest('.cs-feedback')?.className).toContain('cs-feedback--success')

  // Outdated chat banner renders v3 and creates new session
  expect(screen.getByText(/Newer version of Jobi \(v3\) is available/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Start new chat' }))
  await waitFor(() => expect(createdCount).toBe(1))
  expect(onSessionChange).toHaveBeenCalledWith('s2')
  view.unmount()
})

it('normalizes video/webm -> audio/webm, persists 1-click consent, records with 250ms timeslice, and transcribes in StudentVoiceInput', async () => {
  const { audio, filename } = buildVoiceAudioBlob([new Blob(['ok'], { type: 'video/webm' })], 'video/webm;codecs=vp8,opus')
  expect(audio.type).toBe('audio/webm')
  expect(filename).toBe('recording.webm')

  const { instances } = installMockMediaRecorder()
  let voicePosts = 0
  apiRequest.mockImplementation(async (path, options = {}) => {
    if (path === '/v2/agent-sessions?agentId=a1&limit=100') return [{ id: 's1', title: 'Voice Chat', configurationVersion: 1 }]
    if (path === '/v2/agent-sessions/s1') return { id: 's1', agentName: 'Jobi', title: 'Voice Chat', configurationVersion: 1 }
    if (path === '/v2/agent-sessions/s1/interactions') return []
    if (path === '/v2/agent-sessions/s1/tts/config') return { mode: 'DISABLED' }
    if (path === '/v2/agent-sessions/s1/voice') {
      if (options.method === 'POST') {
        voicePosts += 1
        return { text: 'Tell me about Backend Internships' }
      }
      return { available: true, provider: 'groq' }
    }
    throw new Error(`Unexpected path ${path}`)
  })

  render(
    <I18nProvider initialLocale="en">
      <MemoryRouter>
        <StudentAgentChat owner="7" agent={{ id: 'a1', name: 'Jobi' }} id="s1" onSessionChange={() => {}} />
      </MemoryRouter>
    </I18nProvider>,
  )

  const micBtn = await screen.findByRole('button', { name: 'Voice input' })
  await waitFor(() => expect(micBtn.disabled).toBe(false))

  // First click opens consent notice
  fireEvent.click(micBtn)
  expect(await screen.findByText(/Record up to 45 seconds/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Start recording' }))

  await waitFor(() => expect(instances).toHaveLength(1))
  expect(instances[0].start).toHaveBeenCalledWith(250)
  expect(screen.getByText(/00:00 \/ 00:45/)).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
  await waitFor(() => expect(voicePosts).toBe(1))
  expect(screen.getByLabelText('Message to Agent').value).toBe('Tell me about Backend Internships')
  expect(screen.getByText('Transcript ready — review and press Send.')).toBeTruthy()
  expect(sessionStorage.getItem('careersim_voice_consent_7_groq')).toBe('1')

  // Second click starts recording directly in 1 click without reopening notice
  fireEvent.click(screen.getByRole('button', { name: 'Voice input' }))
  await waitFor(() => expect(instances).toHaveLength(2))
  expect(screen.queryByText(/Record up to 45 seconds/)).toBeNull()
})

it('supports Admin Test with Microphone, hides OpenAI voice dropdown in BROWSER TTS mode, and supports Preview Mic', async () => {
  installMockMediaRecorder()
  const adminFormPosts = []
  apiRequest.mockImplementation(async (path, options = {}) => {
    if (path.startsWith('/v2/admin/jobi-voice/connection')) {
      return { activeProvider: 'groq', provider: 'groq', model: 'whisper-large-v3-turbo', stored: true }
    }
    if (path === '/v2/admin/jobi-voice/tts') {
      return { mode: 'BROWSER', model: 'gpt-4o-mini-tts', voice: 'alloy', stored: false, reuseVoiceKey: false }
    }
    if (path === '/v2/admin/jobi-voice/transcribe' && options.method === 'POST') {
      adminFormPosts.push(options.body)
      return { text: 'Live admin test audio' }
    }
    if (path.includes('/preview-conversations?')) return { items: [{ id: 'c1', updatedAt: '2026-12-01T10:00:00Z' }], nextOffset: null }
    if (path === '/v2/admin/agents/a1/preview-conversations/c1?limit=50') {
      return { agentName: 'Jobi', greeting: 'Hi', configurationVersion: 2, canSend: true, turns: [], conversation: { id: 'c1', configurationId: 'cfg-2', revision: 1 } }
    }
    throw new Error(`Unexpected path ${path}`)
  })

  render(
    <I18nProvider initialLocale="en">
      <AdminVoiceCheck />
    </I18nProvider>,
  )

  expect(await screen.findByText(/Using the candidate’s browser\/system voice automatically/)).toBeTruthy()
  expect(screen.queryByLabelText('Voice profile')).toBeNull()

  const micTestBtn = await screen.findByRole('button', { name: 'Test with Microphone' })
  await waitFor(() => expect(micTestBtn.disabled).toBe(false))
  fireEvent.click(micTestBtn)
  fireEvent.click(await screen.findByRole('button', { name: 'Stop' }))

  expect(await screen.findByText('Live admin test audio')).toBeTruthy()
  expect(adminFormPosts[0].get('provider')).toBe('groq')
  expect(adminFormPosts[0].get('model')).toBe('whisper-large-v3-turbo')

  cleanup()

  render(
    <I18nProvider initialLocale="en">
      <AgentPreview owner="5" agent={{ id: 'a1', name: 'Jobi', status: 'DRAFT' }} selected={{ id: 'cfg-2', versionNumber: 2 }} hasEdits={false} />
    </I18nProvider>,
  )

  const previewMic = await screen.findByRole('button', { name: 'Voice input' })
  await waitFor(() => expect(previewMic.disabled).toBe(false))
  fireEvent.click(previewMic)
  fireEvent.click(await screen.findByRole('button', { name: 'Stop' }))

  await waitFor(() => expect(screen.getByPlaceholderText('Message to Agent').value).toBe('Live admin test audio'))
  expect(screen.getByText('Transcript ready — review and press Send.')).toBeTruthy()
})

it('waits for voiceschanged before calling speechSynthesis.speak when voices list starts empty', async () => {
  let listener = null
  let voices = []
  window.SpeechSynthesisUtterance = class MockUtterance {
    constructor(text) { this.text = text; this.lang = ''; this.voice = null }
  }
  window.speechSynthesis = {
    getVoices: () => voices,
    addEventListener: (name, fn) => { if (name === 'voiceschanged') listener = fn },
    removeEventListener: vi.fn(),
    speak: vi.fn(),
    cancel: vi.fn(),
  }

  const controller = createTtsController()
  const playPromise = controller.play({ id: 'm1', text: 'Xin chào Jobi', mode: 'BROWSER' })
  expect(window.speechSynthesis.speak).not.toHaveBeenCalled()

  voices = [{ name: 'An', lang: 'vi-VN' }]
  await act(async () => {
    listener?.()
  })
  const res = await playPromise
  expect(res.ok).toBe(true)
  expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1)
  expect(window.speechSynthesis.speak.mock.calls[0][0].voice).toEqual({ name: 'An', lang: 'vi-VN' })
})
