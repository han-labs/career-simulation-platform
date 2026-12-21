import { apiRequest } from '../../shared/api/httpClient.js'
import { sessionPath } from './studentAgentApi.js'

export const MAX_BYTES = 4 * 1024 * 1024
export const VOICE_RECORDING_MS = 45_000
export const VOICE_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
]

const extensions = {
  'audio/webm': 'webm',
  'audio/mp4': 'mp4',
  'audio/m4a': 'm4a',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/mpeg': 'mp3',
}

export const voiceProviders = { groq: 'Groq', openai: 'OpenAI' }

export function normalizeVoiceMimeType(rawFormat = '') {
  const base = String(rawFormat).split(';')[0].trim().toLowerCase()
  if (base === 'video/webm') return 'audio/webm'
  if (base === 'audio/x-m4a') return 'audio/m4a'
  if (base === 'audio/mp3') return 'audio/mpeg'
  return base
}

export function buildVoiceAudioBlob(parts, format) {
  const raw = String(format || parts?.[0]?.type || '').trim()
  const normalized = raw ? normalizeVoiceMimeType(raw) : 'audio/webm'
  if (!Object.hasOwn(extensions, normalized)) throw new Error('VOICE_FORMAT')
  const audio = new Blob(parts, { type: normalized })
  if (!audio.size || audio.size > MAX_BYTES) throw new Error('VOICE_SIZE')
  return { audio, filename: `recording.${extensions[normalized]}` }
}

export function mapVoiceErrorMessage(failure) {
  if (failure?.message === 'VOICE_SIZE') return 'The recording was empty or too large. Try a shorter clip.'
  if (failure?.message === 'VOICE_FORMAT') return 'This browser audio format is not supported. Try recording again or type your message.'
  if (failure?.status === 503) return 'Speech-to-text service is currently unavailable. Please try again later or type your message.'
  if (failure?.status === 422) {
    const serverMessage = typeof failure.message === 'string' ? failure.message.trim() : ''
    if (
      serverMessage
      && !/^Request failed with status 422/i.test(serverMessage)
      && !/No usable transcript was returned/i.test(serverMessage)
    ) {
      return serverMessage
    }
    return 'No transcript was available. Try recording again or type your message.'
  }
  if (failure?.status === 400) return failure.message || 'Audio clip could not be processed. Speak clearly for at least 1 second and try again.'
  return 'Could not transcribe the recording. You can still type.'
}

export function voiceStatus(id, signal) {
  return apiRequest(`${sessionPath(id)}/voice`, { signal, cache: 'no-store' })
}

export function adminVoiceAvailability(signal) {
  return apiRequest('/v2/admin/jobi-voice', { signal, cache: 'no-store' })
}

export function voiceUnavailableLabel(reason, supported = true) {
  if (!supported) return 'Voice input is unavailable in this browser'
  if (reason === 'REGION_DISABLED') return 'Voice input is currently disabled'
  return 'Voice input is not configured yet (Admin → Voice Settings)'
}

export async function transcribeVoice(id, parts, format, provider, signal) {
  const { audio, filename } = buildVoiceAudioBlob(parts, format)
  const body = new FormData()
  body.append('audio', audio, filename)
  body.append('confirmed', 'true')
  body.append('provider', provider)
  return apiRequest(`${sessionPath(id)}/voice`, { method: 'POST', body, signal, cache: 'no-store' })
}

export async function transcribeAdminVoice(parts, format, { provider, model, apiKey } = {}, signal) {
  const { audio, filename } = buildVoiceAudioBlob(parts, format)
  const body = new FormData()
  body.append('audio', audio, filename)
  if (provider) body.append('provider', provider)
  if (model) body.append('model', model)
  if (apiKey) body.append('apiKey', apiKey)
  return apiRequest('/v2/admin/jobi-voice/transcribe', { method: 'POST', body, signal, cache: 'no-store' })
}
