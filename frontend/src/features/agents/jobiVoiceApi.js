import { apiRequest } from '../../shared/api/httpClient.js'
import { sessionPath } from './studentAgentApi.js'

const MAX_BYTES = 4 * 1024 * 1024
export const VOICE_RECORDING_MS = 45_000
export const VOICE_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/ogg']
const extensions = { 'audio/webm': 'webm', 'audio/mp4': 'mp4', 'audio/ogg': 'ogg' }
export const voiceProviders = { groq: 'Groq', openai: 'OpenAI' }

export function voiceStatus(id, signal) {
  return apiRequest(`${sessionPath(id)}/voice`, { signal, cache: 'no-store' })
}

export async function transcribeVoice(id, parts, format, provider, signal) {
  const type = format.split(';')[0].toLowerCase()
  if (!Object.hasOwn(extensions, type)) throw new Error('VOICE_FORMAT')
  const audio = new Blob(parts, { type })
  if (!audio.size || audio.size > MAX_BYTES) throw new Error('VOICE_SIZE')

  const body = new FormData()
  body.append('audio', audio, `recording.${extensions[type]}`)
  body.append('confirmed', 'true')
  body.append('provider', provider)
  return apiRequest(`${sessionPath(id)}/voice`, { method: 'POST', body, signal, cache: 'no-store' })
}
