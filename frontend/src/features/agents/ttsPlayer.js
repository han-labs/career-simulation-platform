import * as httpClient from '../../shared/api/httpClient.js'

const MEMORY_FIELDS = new Set(['goal', 'preferredRole', 'preferredLocation'])

export const TTS_MODES = ['BROWSER', 'OPENAI', 'DISABLED']
export const TTS_VOICES = ['alloy', 'coral', 'nova', 'shimmer', 'echo', 'onyx']
export const TTS_MODEL_SUGGESTIONS = ['gpt-4o-mini-tts', 'tts-1', 'tts-1-hd']
export const STT_MODEL_SUGGESTIONS = ['whisper-large-v3-turbo', 'gpt-4o-mini-transcribe', 'whisper-1']

export function fetchStudentTtsConfig(sessionId) {
  if (!sessionId) return Promise.resolve({ mode: 'DISABLED', voice: '' })
  return httpClient.apiRequest(`/v2/agent-sessions/${encodeURIComponent(sessionId)}/tts/config`)
}

export function fetchAdminTtsConfig() {
  return httpClient.apiRequest('/v2/admin/jobi-voice/tts')
}

export function saveAdminTtsConfig(payload) {
  return httpClient.apiRequest('/v2/admin/jobi-voice/tts', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export async function saveAgentMemorySuggestion(agentId, suggestion) {
  if (!agentId || !suggestion || !MEMORY_FIELDS.has(suggestion.field)) {
    throw new Error('Invalid memory preference suggestion.')
  }
  const memoryPath = `/v2/agents/${encodeURIComponent(agentId)}/memory`
  const current = await httpClient.apiRequest(memoryPath)
  const revision = Number(current?.revision ?? 0)
  const payload = {
    revision,
    enabled: true,
    goal: current?.goal ?? '',
    preferredRole: current?.preferredRole ?? '',
    preferredLocation: current?.preferredLocation ?? '',
    [suggestion.field]: suggestion.value,
  }
  return httpClient.apiRequest(memoryPath, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'If-Match': String(revision),
    },
    body: JSON.stringify(payload),
  })
}

export function isBrowserTtsSupported() {
  return typeof window !== 'undefined'
    && typeof window.speechSynthesis !== 'undefined'
    && typeof window.SpeechSynthesisUtterance === 'function'
}

export function detectTtsLanguage(text) {
  if (typeof text !== 'string') return 'en-US'
  return /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text)
    ? 'vi-VN'
    : 'en-US'
}

export const MAX_TTS_CHARS = 1200

export function truncateSpeechText(text, maxLength = MAX_TTS_CHARS) {
  if (typeof text !== 'string') return ''
  const trimmed = text.trim()
  if (trimmed.length <= maxLength) return trimmed
  const slice = trimmed.slice(0, maxLength)
  const sentenceEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? '),
    slice.lastIndexOf('… '),
  )
  if (sentenceEnd >= Math.floor(maxLength * 0.5)) {
    return slice.slice(0, sentenceEnd + 1).trim()
  }
  const wordEnd = slice.lastIndexOf(' ')
  if (wordEnd >= Math.floor(maxLength * 0.6)) {
    return slice.slice(0, wordEnd).trim()
  }
  return slice.trim()
}

export function stripMarkdownForSpeech(text) {
  if (typeof text !== 'string') return ''
  const stripped = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~>#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return truncateSpeechText(stripped)
}

export function normalizeSpeechMode(mode) {
  if (mode === 'OPENAI' || mode === 'BROWSER' || mode === 'DISABLED') return mode
  return 'DISABLED'
}

async function fetchSpeechAudio(path, body, signal) {
  const baseUrl = httpClient.API_BASE_URL ?? '/api'
  const csrf = typeof httpClient.refreshCsrf === 'function' ? await httpClient.refreshCsrf() : ''
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    signal,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg, application/json',
      ...(csrf ? { 'X-CSRF-TOKEN': csrf } : {}),
    },
    body: JSON.stringify(body),
  })

  const contentType = response.headers.get('content-type') ?? ''
  if (!response.ok) {
    let payload = null
    if (contentType.includes('application/json')) {
      payload = await response.json().catch(() => null)
    }
    const ApiError = httpClient.ApiError ?? Error
    const fallbackMsg = response.status === 429
      ? 'Daily AI usage quota reached. Try again later.'
      : payload?.message ?? 'Speech synthesis failed.'
    throw new ApiError(fallbackMsg, { status: response.status, payload })
  }

  if (contentType.includes('application/json')) {
    const json = await response.json()
    return { kind: 'json', data: json?.data ?? json }
  }

  const blob = await response.blob()
  return { kind: 'audio', blob }
}

function pickVoice(lang) {
  const synth = window.speechSynthesis
  const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : []
  if (!voices.length) return null
  const prefix = lang.slice(0, 2).toLowerCase()
  return voices.find(v => v.lang?.toLowerCase() === lang.toLowerCase())
    || voices.find(v => v.lang?.toLowerCase().startsWith(prefix))
    || null
}

function waitForVoices(synth, timeoutMs = 600) {
  const initial = typeof synth.getVoices === 'function' ? synth.getVoices() : []
  if (initial.length > 0 || typeof synth.addEventListener !== 'function') {
    return Promise.resolve(initial)
  }
  return new Promise(resolve => {
    let settled = false
    let timer = null
    function finish() {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (typeof synth.removeEventListener === 'function') {
        synth.removeEventListener('voiceschanged', onVoicesChanged)
      }
      resolve(typeof synth.getVoices === 'function' ? synth.getVoices() : [])
    }
    function onVoicesChanged() {
      const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : []
      if (voices.length > 0) finish()
    }
    timer = setTimeout(finish, timeoutMs)
    synth.addEventListener('voiceschanged', onVoicesChanged)
  })
}

export function createTtsController({ onStateChange } = {}) {
  let activeToken = 0
  let currentAudio = null
  let currentUrl = ''
  let currentAbort = null

  function emit(state) {
    onStateChange?.(state)
  }

  function cleanup() {
    currentAbort?.abort()
    currentAbort = null
    if (currentAudio) {
      currentAudio.onended = null
      currentAudio.onerror = null
      try {
        currentAudio.pause()
      } catch {
        /* Ignore already-stopped audio element. */
      }
      currentAudio = null
    }
    if (currentUrl) {
      URL.revokeObjectURL(currentUrl)
      currentUrl = ''
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel()
      } catch {
        /* Ignore speech synthesis cancel errors in unsupported hosts. */
      }
    }
  }

  function stop() {
    activeToken += 1
    cleanup()
    emit({ id: null, status: 'idle', error: '' })
  }

  async function playBrowserSpeech(id, cleanText, token) {
    if (!isBrowserTtsSupported()) {
      const error = 'Browser speech playback is unavailable in this browser.'
      emit({ id, status: 'error', error })
      return { ok: false, error }
    }
    try {
      const synth = window.speechSynthesis
      const immediateVoices = typeof synth.getVoices === 'function' ? synth.getVoices() : []
      if (immediateVoices.length === 0 && typeof synth.addEventListener === 'function') {
        await waitForVoices(synth, 600)
        if (activeToken !== token) return { ok: false, aborted: true }
      }
      const lang = detectTtsLanguage(cleanText)
      const utterance = new window.SpeechSynthesisUtterance(cleanText)
      utterance.lang = lang
      const match = pickVoice(lang)
      if (match) utterance.voice = match
      utterance.onend = () => {
        if (activeToken !== token) return
        emit({ id: null, status: 'idle', error: '' })
      }
      utterance.onerror = () => {
        if (activeToken !== token) return
        emit({ id, status: 'error', error: 'Could not read this response aloud.' })
      }
      emit({ id, status: 'playing', error: '' })
      synth.speak(utterance)
      return { ok: true }
    } catch {
      const error = 'Could not read this response aloud.'
      emit({ id, status: 'error', error })
      return { ok: false, error }
    }
  }

  async function play({ id, text, mode, sessionId, testPath, testBody }) {
    const cleanText = stripMarkdownForSpeech(text)
    if (!cleanText) return { ok: false, error: 'Enter text to synthesize.' }

    activeToken += 1
    const token = activeToken
    cleanup()

    if (mode === 'OPENAI') {
      const targetPath = testPath || `/v2/agent-sessions/${encodeURIComponent(sessionId)}/tts`
      const targetBody = testBody ? { ...testBody, text: cleanText } : { text: cleanText }
      const controller = new AbortController()
      currentAbort = controller
      emit({ id, status: 'loading', error: '' })

      try {
        const result = await fetchSpeechAudio(targetPath, targetBody, controller.signal)
        if (activeToken !== token) return { ok: false, aborted: true }
        currentAbort = null

        if (result.kind === 'json') {
          if (result.data?.mode === 'BROWSER') {
            return playBrowserSpeech(id, cleanText, token)
          }
          emit({ id: null, status: 'idle', error: '' })
          return { ok: true }
        }

        const url = URL.createObjectURL(result.blob)
        currentUrl = url
        const audio = new Audio(url)
        currentAudio = audio
        audio.onended = () => {
          if (activeToken !== token) return
          cleanup()
          emit({ id: null, status: 'idle', error: '' })
        }
        audio.onerror = () => {
          if (activeToken !== token) return
          cleanup()
          if (isBrowserTtsSupported()) {
            void playBrowserSpeech(id, cleanText, token)
          } else {
            emit({ id, status: 'error', error: 'Could not play audio for this response.' })
          }
        }
        emit({ id, status: 'playing', error: '' })
        await audio.play()
        return { ok: true }
      } catch (failure) {
        if (activeToken !== token || failure?.name === 'AbortError') return { ok: false, aborted: true }
        currentAbort = null
        if (!testPath && isBrowserTtsSupported()) {
          return playBrowserSpeech(id, cleanText, token)
        }
        const error = failure?.message || 'Could not play audio for this response.'
        emit({ id, status: 'error', error })
        return { ok: false, error }
      }
    }

    if (mode === 'BROWSER') {
      if (testPath) {
        const controller = new AbortController()
        currentAbort = controller
        emit({ id, status: 'loading', error: '' })
        try {
          await fetchSpeechAudio(testPath, { ...testBody, text: cleanText }, controller.signal)
          if (activeToken !== token) return { ok: false, aborted: true }
          currentAbort = null
          return playBrowserSpeech(id, cleanText, token)
        } catch (failure) {
          if (activeToken !== token || failure?.name === 'AbortError') return { ok: false, aborted: true }
          currentAbort = null
          const error = failure?.message || 'Could not test browser speech.'
          emit({ id, status: 'error', error })
          return { ok: false, error }
        }
      }
      return playBrowserSpeech(id, cleanText, token)
    }

    return { ok: false, error: 'Text-to-speech is disabled.' }
  }

  return { play, stop }
}
