import { API_BASE_URL } from '../../shared/api/httpClient.js'

export const recruitmentPath = '/v2/enterprise/recruitment'
export const deliveryFailed = 'The recruitment invitation could not be delivered. Please try again later.'
export const authorizationUnavailable = 'Recruitment invitation cannot be sent because the required participant authorization is not available.'
export const responseLabels = { PENDING: 'Awaiting response', ACCEPTED: 'Invitation accepted', DECLINED: 'Invitation declined' }
export const deliveryLabels = { PENDING: 'Waiting for delivery', DELIVERED: 'Delivered to JobVibe', FAILED: 'Delivery failed' }

export function getCandidateCvHref(candidateRow) {
  if (!candidateRow) return null
  if (candidateRow.hasCv && candidateRow.reference) {
    return `${API_BASE_URL}/v2/enterprise/applications/${encodeURIComponent(candidateRow.reference)}/cv`
  }
  if (candidateRow.cvSubmissionId) {
    return `${API_BASE_URL}/v2/enterprise/submissions/${encodeURIComponent(candidateRow.cvSubmissionId)}/cv`
  }
  return null
}

export function parseUploadedTemplateFile(fileName, rawText) {
  const cleanText = String(rawText || '').trim()
  const baseName = fileName.replace(/\.(txt|html?)$/i, '').replace(/[_-]+/g, ' ').trim()
  let extractedSubject = ''
  let body = cleanText

  if (/\.html?$/i.test(fileName)) {
    const titleMatch = cleanText.match(/<title[^>]*>([^<]+)<\/title>/i)
    if (titleMatch) extractedSubject = titleMatch[1].trim()
    const parsed = new DOMParser().parseFromString(cleanText, 'text/html')
    const plain = parsed.body?.textContent?.replace(/\n{3,}/g, '\n\n').trim()
    if (plain) body = plain
  } else {
    const lines = cleanText.split(/\r?\n/)
    if (/^(?:subject|tiêu đề)\s*:/i.test(lines[0] || '')) {
      extractedSubject = lines[0].replace(/^(?:subject|tiêu đề)\s*:/i, '').trim()
      body = lines.slice(1).join('\n').trim()
    }
  }
  return { name: baseName.slice(0, 120), subject: extractedSubject.slice(0, 240), body }
}
